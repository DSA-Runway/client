"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useTheme } from "@/context/ThemeContext";
import { awardDaily } from "@/lib/dsr";
import {
  AGENTS, DEFAULT_FILES, TERM_THEMES, TERM_THEME_KEY, TOPICS_SIDEBAR,
  langById, langForFilename, loadPlayground, savePlayground, toSlug,
  type AgentId, type LastRun, type PlayFile, type TermLine,
} from "./lib/data";
import { applyKeyEdit, computeEditorKey } from "./lib/editorKeys";
import { RunTimeoutError, runOnWandbox } from "./lib/wandbox";
import { useTutor } from "./lib/useTutor";
import { Icon, ICONS, LangBadge } from "./components/Icons";
import { ChatMain, OutlinePanel } from "./components/ChatPane";
import { Editor, TerminalPanel, type PanelTab } from "./components/CodePane";
import { AgentsSidebar, CompilerSidebar, SearchSidebar } from "./components/Sidebars";
import "./learn.css";

type View = "code" | "agents" | "search";

export default function LearnPage() {
  const { isDark, toggleTheme } = useTheme();

  // ── Workspace / chat state ──
  const [activeView, setActiveView] = useState<View>("agents");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [input, setInput] = useState("");
  const [selectedAgent, setSelectedAgent] = useState<AgentId>("teacher");
  const [activeTopic, setActiveTopic] = useState("Linked Lists");
  const [expandedCategory, setExpandedCategory] = useState<string | null>("Linear Structures");
  const [searchQuery, setSearchQuery] = useState("");
  const tutor = useTutor(activeTopic);

  // ── Compiler state — files persist to localStorage (S3-backed API later) ──
  const [files, setFiles] = useState<PlayFile[]>(DEFAULT_FILES);
  const [openIds, setOpenIds] = useState<string[]>(DEFAULT_FILES.map(f => f.id));
  const [activeId, setActiveId] = useState(DEFAULT_FILES[0].id);
  const [hydrated, setHydrated] = useState(false);
  const [newFileDraft, setNewFileDraft] = useState<string | null>(null);
  const [newFileError, setNewFileError] = useState(false);
  const [stdinValue, setStdinValue] = useState("");
  const [termLines, setTermLines] = useState<TermLine[]>([
    { type: "sys", text: "DSARunway Terminal — type 'help' for commands · Ctrl+⏎ runs the open file" },
  ]);
  const [running, setRunning] = useState(false);
  const [termThemeId, setTermThemeId] = useState("midnight");
  const [termTab, setTermTab] = useState<PanelTab>("terminal");
  const [lastRun, setLastRun] = useState<LastRun | null>(null);

  const mode: "code" | "chat" = activeView === "code" ? "code" : "chat";
  const currentAgent = AGENTS.find(a => a.id === selectedAgent) ?? AGENTS[0];
  const activeFile = files.find(f => f.id === activeId) ?? null;
  const currentLang = langById(activeFile?.lang ?? "cpp");
  const termTheme = TERM_THEMES.find(t => t.id === termThemeId) ?? TERM_THEMES[0];
  const activeCategory = TOPICS_SIDEBAR.find(c => c.items.includes(activeTopic))?.category ?? "Topics";

  // hydrate playground + terminal theme from localStorage (after mount, so SSR markup matches)
  useEffect(() => {
    const t = setTimeout(() => {
      const saved = loadPlayground();
      if (saved) {
        setFiles(saved.files);
        setOpenIds(saved.openIds?.filter(id => saved.files.some(f => f.id === id)) ?? []);
        setActiveId(saved.files.some(f => f.id === saved.activeId) ? saved.activeId : (saved.files[0]?.id ?? ""));
      }
      try {
        const th = localStorage.getItem(TERM_THEME_KEY);
        if (th && TERM_THEMES.some(x => x.id === th)) setTermThemeId(th);
      } catch {}
      setHydrated(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { if (hydrated) savePlayground({ files, openIds, activeId }); }, [files, openIds, activeId, hydrated]);
  useEffect(() => { if (hydrated) try { localStorage.setItem(TERM_THEME_KEY, termThemeId); } catch {} }, [termThemeId, hydrated]);

  // ── View switching (clicking the active view collapses the sidebar, like VS Code) ──
  const pickView = (v: View) => {
    if (activeView === v && sidebarOpen) setSidebarOpen(false);
    else { setActiveView(v); setSidebarOpen(true); }
  };

  // ── File ops ──
  const openFile = (id: string) => { setOpenIds(prev => (prev.includes(id) ? prev : [...prev, id])); setActiveId(id); };
  const closeTab = (id: string) => {
    const idx = openIds.indexOf(id);
    const next = openIds.filter(x => x !== id);
    setOpenIds(next);
    if (activeId === id) setActiveId(next[Math.min(idx, next.length - 1)] ?? "");
  };
  const deleteFile = (id: string) => { setFiles(prev => prev.filter(f => f.id !== id)); closeTab(id); };
  const createFile = (rawName: string) => {
    const name = rawName.trim();
    const lang = name ? langForFilename(name) : undefined;
    if (!lang || files.some(f => f.name.toLowerCase() === name.toLowerCase())) { setNewFileError(true); return; }
    const comment = lang.id === "python" ? "#" : "//";
    const file: PlayFile = { id: `f-${Date.now()}`, name, lang: lang.id, content: `${comment} ${name} — DSARunway playground\n` };
    setFiles(prev => [...prev, file]);
    setNewFileDraft(null);
    setNewFileError(false);
    openFile(file.id);
  };
  const startNewFile = () => { setActiveView("code"); setSidebarOpen(true); setNewFileDraft(""); setNewFileError(false); };
  const resetActiveFile = () => {
    if (activeFile) setFiles(prev => prev.map(f => (f.id === activeFile.id ? { ...f, content: langById(f.lang).code } : f)));
  };
  const setFileContent = (id: string, content: string) => setFiles(prev => prev.map(f => (f.id === id ? { ...f, content } : f)));

  const cycleTermTheme = () => {
    const i = TERM_THEMES.findIndex(t => t.id === termThemeId);
    setTermThemeId(TERM_THEMES[(i + 1) % TERM_THEMES.length].id);
  };

  // ── Wandbox execution ──
  const runCode = async (fileOverride?: PlayFile) => {
    const file = fileOverride ?? activeFile;
    if (running || !file) return;
    const lang = langById(file.lang);
    setRunning(true);
    setTermLines(prev => [...prev, { type: "cmd", text: `$ ${lang.runCmd(file.name)}` }]);
    try {
      const { lines, lastRun: lr, success } = await runOnWandbox(file, stdinValue);
      setLastRun(lr);
      if (success) {
        const { awarded } = awardDaily("run", 10, "Daily coding — ran a program");
        if (awarded) lines.push({ type: "sys", text: "+10 DSR earned — daily coding complete" });
      }
      setTermLines(prev => [...prev, ...lines]);
    } catch (err) {
      if (err instanceof RunTimeoutError) {
        setTermLines(prev => [...prev, { type: "err", text: `✗ ${file.name}: timed out after 60s — the runner didn't respond; try again` }]);
        return;
      }
      setTermLines(prev => [...prev, { type: "err", text: `network error: ${err instanceof Error ? err.message : "could not reach the runner"} — check your connection and retry` }]);
    } finally {
      setRunning(false);
    }
  };

  // ── Interactive shell ──
  const runTermCommand = (raw: string) => {
    const line = raw.trim();
    setTermLines(prev => [...prev, { type: "cmd", text: `dsr@runway:~/playground$ ${raw}` }]);
    if (!line) return;
    const cmd = line.split(/\s+/)[0];
    const arg = line.slice(cmd.length).trim();
    const say = (type: TermLine["type"], text: string) => setTermLines(prev => [...prev, { type, text }]);
    switch (cmd) {
      case "help":
        say("out", [
          "run [file]        compile & run (defaults to the open file)",
          "g++ / gcc <file>  compile & run a C++ file",
          "python3 <file>    run a Python file        node <file>   run JavaScript",
          "javac <file>      compile & run Java       ./main        re-run open file",
          "ls · dir          list playground files    cat <file>    print a file",
          "touch <file>      create a new file        rm <file>     delete a file",
          "open <file>       open a file in the editor",
          "stdin [text]      set program input (\\n = newline) · stdin clear",
          "theme [name]      terminal theme (midnight, dracula, paper, matrix)",
          "clear · cls       clear the terminal       echo · pwd · whoami · date",
        ].join("\n"));
        break;
      case "clear":
      case "cls":
        setTermLines([]);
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
        const f = fname ? files.find(x => x.name.toLowerCase() === fname.toLowerCase()) : (activeFile ?? undefined);
        if (!f) { say("err", `${cmd}: no input file — try '${cmd} ${files[0]?.name ?? "main.cpp"}'`); break; }
        openFile(f.id);
        runCode(f);
        break;
      }
      case "./main":
      case "./a.out":
        if (activeFile) runCode(); else say("err", `bash: ${cmd}: no file open to run`);
        break;
      case "touch": {
        if (!arg) { say("err", "touch: missing file name — e.g. touch two-sum.py"); break; }
        if (files.some(f => f.name.toLowerCase() === arg.toLowerCase())) { say("sys", `${arg} already exists`); break; }
        if (!langForFilename(arg)) { say("err", `touch: ${arg}: use a .cpp / .py / .java / .js extension`); break; }
        createFile(arg);
        say("sys", `created ${arg} and opened it in the editor`);
        break;
      }
      case "rm": {
        const f = files.find(x => x.name === arg);
        if (f) { deleteFile(f.id); say("sys", `removed ${f.name}`); }
        else say("err", `rm: ${arg || "<file>"}: No such file`);
        break;
      }
      case "cat": {
        const f = files.find(x => x.name === arg);
        if (f) say("out", f.content); else say("err", `cat: ${arg || "<file>"}: No such file`);
        break;
      }
      case "open": {
        const f = files.find(x => x.name === arg);
        if (f) { openFile(f.id); say("sys", `opened ${f.name} in the editor`); }
        else say("err", `open: ${arg || "<file>"}: No such file`);
        break;
      }
      case "run": {
        if (!arg) { runCode(); break; }
        const f = files.find(x => x.name === arg);
        if (f) { openFile(f.id); runCode(f); } else say("err", `run: ${arg}: No such file`);
        break;
      }
      case "stdin": {
        if (!arg) say("sys", stdinValue ? `stdin = ${JSON.stringify(stdinValue)}` : "stdin is empty — usage: stdin <text>  (\\n for newline)");
        else if (arg === "clear") { setStdinValue(""); say("sys", "stdin cleared"); }
        else { const v = arg.replace(/\\n/g, "\n"); setStdinValue(v); say("sys", `stdin set — ${v.split("\n").length} line(s) will be piped to your program on run`); }
        break;
      }
      case "theme": {
        if (!arg) { cycleTermTheme(); break; }
        const t = TERM_THEMES.find(x => x.id === arg.toLowerCase() || x.label.toLowerCase() === arg.toLowerCase());
        if (t) { setTermThemeId(t.id); say("sys", `theme → ${t.label}`); }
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
  const handleEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!activeFile) return;
    const t = e.currentTarget;
    const res = computeEditorKey(e, t.value, t.selectionStart, t.selectionEnd);
    if (res === null) return;
    e.preventDefault();
    if (res === "noop") return;
    if (res === "run") { runCode(); return; }
    // goes through the browser's editing pipeline (keeps native undo); onChange syncs state
    applyKeyEdit(t, res);
  };

  // ── Chat (backend tutor, grounded in the session's visual lesson) ──
  const sendMessage = () => {
    if (!input.trim() || tutor.isTyping) return;
    const text = input;
    setInput("");
    tutor.send(text, selectedAgent);
  };

  // ── Derived chrome values ──
  const accent = mode === "chat" ? currentAgent.color : "var(--gt)";
  const fileName = mode === "chat" ? `${toSlug(activeTopic)}.dsa` : (activeFile?.name ?? "playground");
  const modeTitle = mode === "chat" ? `${currentAgent.label} Agent` : "Compiler";
  const chip = mode === "chat" ? `${currentAgent.label} Agent` : (activeFile ? `${currentLang.label} Playground` : "Playground");
  const statusMid = mode === "chat"
    ? (tutor.lesson ? `${tutor.lesson.topic} · frame ${tutor.lesson.current + 1}/${tutor.lesson.total}` : activeTopic)
    : (running ? "Running..." : "Ready");
  const { health } = tutor;

  const views: { id: View; label: string; icon: string }[] = [
    { id: "code", label: "Compiler", icon: ICONS.compiler },
    { id: "agents", label: "Agents", icon: ICONS.agents },
    { id: "search", label: "Search", icon: ICONS.search },
  ];

  return (
    <div className="pg-learn">
      <div style={{ minWidth: "1080px", display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>

        {/* ── Title bar ── */}
        <header style={{ height: "36px", flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "0 12px", background: "var(--pan2)", borderBottom: "1px solid var(--line)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <Link href="/" className="serif" style={{ fontWeight: 700, fontSize: "15px", color: "var(--tx)" }}>
              DSA<span style={{ color: "#f59e0b" }}>Runway</span>
            </Link>
          </div>
          <div style={{ fontSize: "12px", color: "var(--mut)" }}>
            <span style={{ color: accent }}>{fileName}</span> — {modeTitle} — DSARunway
          </div>
          <div style={{ display: "flex", gap: "16px", fontSize: "12px", alignItems: "center" }}>
            <button className="theme-btn" onClick={toggleTheme} aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"} title="Switch theme">
              <Icon d={isDark ? ICONS.sun : ICONS.moon} size={18} stroke={2} />
            </button>
            <Link href="/dashboard" style={{ padding: "8px 0" }}>Dashboard</Link>
            <Link href="/" style={{ padding: "8px 0" }}>Home</Link>
          </div>
        </header>

        <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
          {/* ── Activity bar ── */}
          <nav aria-label="Workspace" style={{ width: "48px", flex: "none", background: "var(--pan2)", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              {views.map(v => {
                const on = activeView === v.id;
                return (
                  <button key={v.id} className="ab" aria-label={v.label} title={v.label} aria-pressed={on} onClick={() => pickView(v.id)}
                    style={{ borderLeftColor: on && sidebarOpen ? "#f59e0b" : "transparent", color: on ? "var(--tx)" : undefined }}>
                    <Icon d={v.icon} />
                  </button>
                );
              })}
            </div>
            <div>
              <Link className="ab" href="/dashboard" aria-label="Dashboard" title="Dashboard"><Icon d={ICONS.dashboard} /></Link>
              <button className="ab" aria-label="Settings" title="Settings"><Icon d={ICONS.settings} /></button>
            </div>
          </nav>

          {/* ── Sidebar (collapsible) ── */}
          <aside className="side" aria-label={activeView === "code" ? "Compiler" : activeView === "agents" ? "Agents" : "Search"} aria-hidden={!sidebarOpen}
            style={{ width: sidebarOpen ? "250px" : "0px", borderRight: `1px solid ${sidebarOpen ? "var(--line)" : "transparent"}` }}>
            {sidebarOpen && (
              <div className="side-inner">
                {activeView === "code" && (
                  <CompilerSidebar
                    files={files} activeId={activeId} openIds={openIds} activeFile={activeFile} lastRun={lastRun}
                    onOpen={openFile} onDelete={deleteFile}
                    newFileDraft={newFileDraft} setNewFileDraft={setNewFileDraft}
                    newFileError={newFileError} setNewFileError={setNewFileError}
                    onCreate={createFile}
                  />
                )}
                {activeView === "agents" && (
                  <AgentsSidebar
                    selectedAgent={selectedAgent} setSelectedAgent={setSelectedAgent}
                    activeTopic={activeTopic} setActiveTopic={setActiveTopic}
                    expandedCategory={expandedCategory} setExpandedCategory={setExpandedCategory}
                  />
                )}
                {activeView === "search" && (
                  <SearchSidebar
                    query={searchQuery} setQuery={setSearchQuery} files={files}
                    onTopic={(cat, item) => { setActiveTopic(item); setExpandedCategory(cat); setActiveView("agents"); }}
                    onFile={id => { openFile(id); setActiveView("code"); }}
                  />
                )}
              </div>
            )}
          </aside>

          {mode === "chat" ? (
            <>
              <ChatMain
                messages={tutor.messages} isTyping={tutor.isTyping} input={input} setInput={setInput} onSend={sendMessage}
                selectedAgent={selectedAgent} setSelectedAgent={setSelectedAgent}
                activeTopic={activeTopic} activeCategory={activeCategory}
              />
              <OutlinePanel
                lesson={tutor.lesson} lessonStatus={tutor.lessonStatus} activeTopic={activeTopic}
                busy={tutor.isTyping} onExplain={tutor.explainCurrent}
              />
            </>
          ) : (
            <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", background: "var(--pan)" }}>
              {/* file tabs */}
              <div role="tablist" aria-label="Open files" style={{ display: "flex", background: "var(--pan2)", borderBottom: "1px solid var(--line)", flex: "none", overflowX: "auto" }}>
                {openIds.map(id => {
                  const f = files.find(x => x.id === id);
                  if (!f) return null;
                  const on = activeId === id;
                  return (
                    <div key={id} role="presentation" className="tab tab-wrap"
                      style={{ borderTopColor: on ? langById(f.lang).color : "transparent", color: on ? "var(--tx)" : undefined, background: on ? "var(--pan)" : "transparent" }}>
                      <button role="tab" aria-selected={on} className="tab-main" onClick={() => setActiveId(id)}>
                        <LangBadge langId={f.lang} />
                        {f.name}
                      </button>
                      <button className="tab-x" aria-label={`Close ${f.name}`} title="Close" onClick={() => closeTab(id)}>×</button>
                    </div>
                  );
                })}
                <button className="tab" aria-label="New file" title="New file" onClick={startNewFile}>+</button>
              </div>

              {/* breadcrumb + actions */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "0 16px", height: "44px", borderBottom: "1px solid var(--line)", flex: "none" }}>
                <span style={{ fontSize: "12px", color: "var(--mut)" }}>Playground › <span style={{ color: "var(--gt)" }}>{activeFile?.name ?? "—"}</span></span>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button className="ghost-btn" title="Reset to starter code" disabled={!activeFile} onClick={resetActiveFile}>Reset</button>
                  <button className="run-btn" onClick={() => runCode()} disabled={running || !activeFile} title="Run (Ctrl+⏎)">
                    {running ? <><i className="spin" /> Running...</> : "▶ Run"}
                  </button>
                </div>
              </div>

              <Editor
                file={activeFile}
                isDark={isDark}
                onChange={v => activeFile && setFileContent(activeFile.id, v)}
                onKeyDown={handleEditorKey}
              />

              <TerminalPanel
                theme={termTheme} tab={termTab} setTab={setTermTab}
                lastRun={lastRun} lines={termLines} running={running}
                onCommand={runTermCommand} onCycleTheme={cycleTermTheme} onClear={() => setTermLines([])}
              />
            </main>
          )}
        </div>

        {/* ── Status bar ── */}
        <footer style={{ height: "24px", flex: "none", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "0 12px", background: "var(--pan2)", borderTop: "1px solid var(--line)", fontSize: "11px", color: "var(--mut)" }}>
          <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
            <span style={{ height: "18px", display: "inline-flex", alignItems: "center", padding: "0 8px", borderRadius: "4px", background: accent, color: "var(--bg)", fontWeight: 600 }}>{chip}</span>
            <span>{statusMid}</span>
            {health.state === "checking" && <span style={{ color: "var(--mut)" }}>○ Connecting…</span>}
            {health.state === "online" && <span style={{ color: "var(--gr)" }} title="DSA Runway backend reachable">● Online</span>}
            {health.state === "offline" && (
              <span style={{ color: "var(--rd)", maxWidth: "420px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={health.error}>
                ● Offline — {health.error}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: "16px" }}>
            <span>{activeFile ? currentLang.label : "Plain Text"}</span>
            <span>UTF-8</span>
            <span style={{ color: "var(--gt)" }}>DSARunway</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
