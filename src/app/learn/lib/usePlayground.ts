"use client";

// The compiler's state: playground files (auto-saved to localStorage), the open tabs, real runs on
// Wandbox, and the terminal with its command set and themes.
import { useEffect, useState, type KeyboardEvent } from "react";
import { useTheme } from "@/context/ThemeContext";
import { awardDaily } from "@/lib/dsr";
import {
  DEFAULT_FILES, LANGS, TERM_THEMES, TERM_THEME_KEY,
  langById, langForFilename, loadPlayground, savePlayground,
  type LastRun, type PlayFile, type TermLine,
} from "./data";
import { applyKeyEdit, computeEditorKey } from "./editorKeys";
import { RunTimeoutError, runOnWandbox } from "./wandbox";

export type PanelTab = "problems" | "output" | "terminal";
export type Playground = ReturnType<typeof usePlayground>;

const EXTS = LANGS.flatMap(l => l.exts).join(" / ");
/** Scrollback kept in the terminal; older lines fall off. */
const MAX_LINES = 500;
const WELCOME: TermLine = { type: "sys", text: "DSARunway Terminal — type 'help' for commands · Ctrl+Enter runs the open file" };

const HELP = [
  "run [file]        compile & run (defaults to the open file)",
  "g++ / gcc <file>  compile & run a C++ file",
  "python3 <file>    run a Python file        node <file>   run JavaScript",
  "javac <file>      compile & run Java       ./main        re-run open file",
  "ls · dir          list playground files    cat <file>    print a file",
  "touch <file>      create a new file        rm <file>     delete a file",
  "open <file>       open a file in the editor",
  "stdin [text]      set program input (\\n = newline) · stdin clear",
  `theme [name]      terminal theme (${TERM_THEMES.map(t => t.id).join(", ")})`,
  "clear · cls       clear the terminal       echo · pwd · whoami · date",
].join("\n");

export function usePlayground() {
  const [files, setFiles] = useState<PlayFile[]>(DEFAULT_FILES);
  const [openIds, setOpenIds] = useState<string[]>(DEFAULT_FILES.map(f => f.id));
  const [activeId, setActiveId] = useState(DEFAULT_FILES[0].id);
  const [hydrated, setHydrated] = useState(false);
  const [newFileDraft, setNewFileDraft] = useState<string | null>(null);
  const [newFileError, setNewFileError] = useState(false);
  const [stdin, setStdin] = useState("");
  const [lines, setLines] = useState<TermLine[]>([WELCOME]);
  const [running, setRunning] = useState(false);
  // null until the learner picks one: until then the terminal follows the page (Midnight by night, Paper by day).
  const { isDark } = useTheme();
  const [pickedTheme, setThemeId] = useState<string | null>(null);
  const themeId = pickedTheme ?? (isDark ? "midnight" : "paper");
  const [tab, setTab] = useState<PanelTab>("terminal");
  const [lastRun, setLastRun] = useState<LastRun | null>(null);

  const activeFile = files.find(f => f.id === activeId) ?? null;
  const lang = activeFile ? langById(activeFile.lang) : null;
  const theme = TERM_THEMES.find(t => t.id === themeId) ?? TERM_THEMES[0];

  // Saved files and the terminal theme are read after mount, so the server markup matches.
  useEffect(() => {
    const t = setTimeout(() => {
      const saved = loadPlayground();
      if (saved) {
        setFiles(saved.files);
        setOpenIds(saved.openIds);
        setActiveId(saved.activeId);
      }
      try {
        const th = localStorage.getItem(TERM_THEME_KEY);
        if (th && TERM_THEMES.some(x => x.id === th)) setThemeId(th);
      } catch {}
      setHydrated(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { if (hydrated) savePlayground({ files, openIds, activeId }); }, [files, openIds, activeId, hydrated]);
  useEffect(() => { if (hydrated && pickedTheme) try { localStorage.setItem(TERM_THEME_KEY, pickedTheme); } catch {} }, [pickedTheme, hydrated]);

  const print = (...rows: TermLine[]) => setLines(prev => [...prev, ...rows].slice(-MAX_LINES));
  const say = (type: TermLine["type"], text: string) => print({ type, text });
  const findFile = (name: string) => files.find(f => f.name.toLowerCase() === name.toLowerCase());

  // ── File ops ──
  const openFile = (id: string) => { setOpenIds(prev => (prev.includes(id) ? prev : [...prev, id])); setActiveId(id); };
  const closeTab = (id: string) => {
    const idx = openIds.indexOf(id);
    const next = openIds.filter(x => x !== id);
    setOpenIds(next);
    if (activeId === id) setActiveId(next[Math.min(idx, next.length - 1)] ?? "");
  };
  const deleteFile = (id: string) => { setFiles(prev => prev.filter(f => f.id !== id)); closeTab(id); };
  /** Returns false (and flags the draft) when the name is taken or has no known extension. */
  const createFile = (rawName: string): boolean => {
    const name = rawName.trim();
    const l = name ? langForFilename(name) : undefined;
    if (!l || findFile(name)) { setNewFileError(true); return false; }
    const comment = l.id === "python" ? "#" : "//";
    const file: PlayFile = { id: `f-${Date.now()}`, name, lang: l.id, content: `${comment} ${name} — DSARunway playground\n` };
    setFiles(prev => [...prev, file]);
    setNewFileDraft(null);
    setNewFileError(false);
    openFile(file.id);
    return true;
  };
  const startNewFile = () => { setNewFileDraft(""); setNewFileError(false); };
  const cancelNewFile = () => { setNewFileDraft(null); setNewFileError(false); };
  const editNewFile = (v: string) => { setNewFileDraft(v); setNewFileError(false); };
  const resetActiveFile = () => {
    if (activeFile) setFiles(prev => prev.map(f => (f.id === activeFile.id ? { ...f, content: langById(f.lang).code } : f)));
  };
  const setContent = (content: string) => {
    if (activeFile) setFiles(prev => prev.map(f => (f.id === activeFile.id ? { ...f, content } : f)));
  };

  const cycleTheme = () => {
    const i = TERM_THEMES.findIndex(t => t.id === themeId);
    setThemeId(TERM_THEMES[(i + 1) % TERM_THEMES.length].id);
  };

  // ── Wandbox execution ──
  const run = async (fileOverride?: PlayFile) => {
    const file = fileOverride ?? activeFile;
    if (running || !file) return;
    setRunning(true);
    setTab("terminal");
    say("cmd", `$ ${langById(file.lang).runCmd(file.name)}`);
    try {
      const { lines: out, lastRun: lr, success } = await runOnWandbox(file, stdin);
      setLastRun(lr);
      if (success) {
        const { awarded } = awardDaily("run", 10, "Daily coding — ran a program");
        if (awarded) out.push({ type: "sys", text: "+10 DSR earned — daily coding complete" });
      }
      print(...out);
    } catch (err) {
      if (err instanceof RunTimeoutError) say("err", `✗ ${file.name}: timed out after 60s — the runner didn't respond; try again`);
      else say("err", `network error: ${err instanceof Error ? err.message : "could not reach the runner"} — check your connection and retry`);
    } finally {
      setRunning(false);
    }
  };

  // ── Interactive shell ──
  const command = (raw: string) => {
    const line = raw.trim();
    say("cmd", `dsr@runway:~/playground$ ${raw}`);
    if (!line) return;
    const cmd = line.split(/\s+/)[0];
    const arg = line.slice(cmd.length).trim();
    const missing = () => say("err", `${cmd}: ${arg || "<file>"}: No such file`);
    switch (cmd) {
      case "help":
        say("out", HELP);
        break;
      case "clear":
      case "cls":
        setLines([]);
        break;
      case "ls":
      case "dir":
        say("out", files.map(f => f.name).join("   ") || "(empty)");
        break;
      case "g++":
      case "gcc":
      case "python":
      case "python3":
      case "py":
      case "java":
      case "javac":
      case "node": {
        const fname = arg.split(/\s+/).find(a => langForFilename(a));
        const f = fname ? findFile(fname) : (activeFile ?? undefined);
        if (!f) { say("err", `${cmd}: no input file — try '${cmd} ${files[0]?.name ?? "main.cpp"}'`); break; }
        openFile(f.id);
        void run(f);
        break;
      }
      case "./main":
      case "./a.out":
        if (activeFile) void run(); else say("err", `bash: ${cmd}: no file open to run`);
        break;
      case "touch":
        if (!arg) say("err", "touch: missing file name — e.g. touch two-sum.py");
        else if (findFile(arg)) say("sys", `${arg} already exists`);
        else if (!langForFilename(arg)) say("err", `touch: ${arg}: use a ${EXTS} extension`);
        else if (createFile(arg)) say("sys", `created ${arg} and opened it in the editor`);
        break;
      case "rm": {
        const f = findFile(arg);
        if (f) { deleteFile(f.id); say("sys", `removed ${f.name}`); } else missing();
        break;
      }
      case "cat": {
        const f = findFile(arg);
        if (f) say("out", f.content); else missing();
        break;
      }
      case "open": {
        const f = findFile(arg);
        if (f) { openFile(f.id); say("sys", `opened ${f.name} in the editor`); } else missing();
        break;
      }
      case "run": {
        if (!arg) { if (activeFile) void run(); else say("err", "run: no file open — try 'run main.py'"); break; }
        const f = findFile(arg);
        if (f) { openFile(f.id); void run(f); } else missing();
        break;
      }
      case "stdin":
        if (!arg) say("sys", stdin ? `stdin = ${JSON.stringify(stdin)}` : "stdin is empty — usage: stdin <text>  (\\n for newline)");
        else if (arg === "clear") { setStdin(""); say("sys", "stdin cleared"); }
        else { const v = arg.replace(/\\n/g, "\n"); setStdin(v); say("sys", `stdin set — ${v.split("\n").length} line(s) will be piped to your program on run`); }
        break;
      case "theme": {
        if (!arg) { cycleTheme(); break; }
        const t = TERM_THEMES.find(x => x.id === arg.toLowerCase());
        if (t) { setThemeId(t.id); say("sys", `theme → ${t.label}`); }
        else say("err", `theme: ${arg}: not found — try ${TERM_THEMES.map(x => x.id).join(", ")}`);
        break;
      }
      case "echo":
        say("out", arg);
        break;
      case "pwd":
        say("out", "/home/dsr/playground");
        break;
      case "whoami":
        say("out", "dsr-learner");
        break;
      case "date":
        say("out", new Date().toString());
        break;
      default:
        say("err", `${cmd}: command not found — type 'help'`);
    }
  };

  // ── Editor keys ──
  const onEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!activeFile) return;
    const t = e.currentTarget;
    const res = computeEditorKey(e, t.value, t.selectionStart, t.selectionEnd);
    if (res === null) return;
    e.preventDefault();
    if (res === "noop") return;
    if (res === "run") { void run(); return; }
    // goes through the browser's editing pipeline (keeps native undo); onChange syncs state
    applyKeyEdit(t, res);
  };

  return {
    files, openIds, activeId, activeFile, lang,
    openFile, selectTab: setActiveId, closeTab, deleteFile, setContent, resetActiveFile, onEditorKey,
    newFileDraft, newFileError, startNewFile, cancelNewFile, editNewFile, createFile,
    stdin, setStdin,
    lines, clearLines: () => setLines([]), running, run, command,
    theme, cycleTheme, tab, setTab, lastRun,
  };
}
