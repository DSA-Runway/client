"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { LastRun, PlayFile, TermLine, TermTheme } from "../lib/data";
import { highlightCode, HL_PALETTE } from "../lib/highlight";
import { Icon, ICONS } from "./Icons";

// ─── Editor: highlighted <pre> underlay + transparent textarea on top ────────
export function Editor({ file, isDark, onChange, onKeyDown }: {
  file: PlayFile | null;
  isDark: boolean;
  onChange: (content: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const content = file?.content ?? "";
  const lang = file?.lang ?? "";
  const highlighted = useMemo(() => highlightCode(content, lang, isDark), [content, lang, isDark]);
  if (!file) {
    return (
      <div className="editor" style={{ flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", color: "var(--mut)" }}>
        <Icon d={ICONS.compiler} size={36} style={{ opacity: 0.45 }} />
        <p style={{ fontSize: "13px", fontFamily: "var(--font-sans), sans-serif" }}>No file open</p>
        <p style={{ fontSize: "12px", fontFamily: "var(--font-sans), sans-serif" }}>
          Pick a file from the sidebar, or create your own with <span style={{ color: "var(--gt)" }}>+</span>
        </p>
      </div>
    );
  }
  const lineCount = file.content.split("\n").length;
  const P = isDark ? HL_PALETTE.dark : HL_PALETTE.light;
  return (
    <div className="editor">
      <div aria-hidden="true" style={{ width: "46px", flex: "none", textAlign: "right", padding: "14px 10px 14px 0", color: "var(--faint)", whiteSpace: "pre", userSelect: "none" }}>
        {Array.from({ length: lineCount }, (_, i) => i + 1).join("\n")}
      </div>
      {/* pre + textarea share one grid cell, both sized by content; the .editor wrapper scrolls */}
      <div style={{ display: "grid", flex: "1 0 auto" }}>
        <pre aria-hidden="true" style={{ gridArea: "1 / 1", margin: 0, padding: "14px 16px", whiteSpace: "pre", color: P.def, pointerEvents: "none" }}>
          {highlighted}
          {"\n\n"}
        </pre>
        <textarea
          value={file.content}
          onChange={e => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          wrap="off"
          aria-label={`Code editor — ${file.name}`}
          style={{ gridArea: "1 / 1", alignSelf: "stretch", justifySelf: "stretch", width: "100%", height: "auto", minWidth: 0, border: "none", outline: "none", resize: "none", background: "transparent", color: "transparent", WebkitTextFillColor: "transparent", padding: "14px 16px", whiteSpace: "pre", overflow: "hidden", caretColor: "#f59e0b" }}
        />
      </div>
    </div>
  );
}

// ─── Terminal panel: PROBLEMS / OUTPUT / TERMINAL, resizable ─────────────────
export type PanelTab = "problems" | "output" | "terminal";
const DEFAULT_H = 230;
const MIN_H = 120;
const MAX_H = 560;

export function TerminalPanel({ theme, tab, setTab, lastRun, lines, running, onCommand, onCycleTheme, onClear }: {
  theme: TermTheme;
  tab: PanelTab;
  setTab: (t: PanelTab) => void;
  lastRun: LastRun | null;
  lines: TermLine[];
  running: boolean;
  onCommand: (raw: string) => void;
  onCycleTheme: () => void;
  onClear: () => void;
}) {
  const [height, setHeight] = useState(DEFAULT_H);
  const [input, setInput] = useState("");
  const hist = useRef<string[]>([]);
  const histIdx = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [lines, running, tab]);

  // drag the panel's top edge to resize, like VS Code
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY, startH = height;
    const move = (ev: MouseEvent) => setHeight(Math.min(MAX_H, Math.max(MIN_H, startH + (startY - ev.clientY))));
    const up = () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    document.body.style.cursor = "ns-resize";
    document.body.style.userSelect = "none";
  };

  const submit = () => {
    if (input.trim()) { hist.current.push(input); histIdx.current = hist.current.length; }
    onCommand(input);
    setInput("");
  };

  const problemLines = lastRun?.errText ? lastRun.errText.split("\n").filter(Boolean) : [];
  const tabs: { id: PanelTab; label: string; badge: number }[] = [
    { id: "problems", label: "PROBLEMS", badge: problemLines.length },
    { id: "output", label: "OUTPUT", badge: 0 },
    { id: "terminal", label: "TERMINAL", badge: 0 },
  ];
  const lineColor = (l: TermLine) =>
    l.type === "cmd" ? theme.cmd
      : l.type === "err" ? theme.err
        : l.type === "sys" ? (l.text.startsWith("✓") || l.text.startsWith("+10") ? theme.ok : theme.sys)
          : theme.out;

  return (
    <div style={{ height: `${height}px`, flex: "none", borderTop: "1px solid var(--line)", background: theme.bg, display: "flex", flexDirection: "column", position: "relative", transition: "background .25s" }}>
      <div
        onMouseDown={startResize}
        onDoubleClick={() => setHeight(DEFAULT_H)}
        title="Drag to resize · double-click to reset"
        onKeyDown={e => {
          if (e.key === "ArrowUp") { e.preventDefault(); setHeight(h => Math.min(MAX_H, h + 24)); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setHeight(h => Math.max(MIN_H, h - 24)); }
          else if (e.key === "Home" || e.key === "Enter") { e.preventDefault(); setHeight(DEFAULT_H); }
        }}
        role="separator"
        tabIndex={0}
        className="resize-handle"
        aria-orientation="horizontal"
        aria-label="Resize panel (arrow keys)"
        aria-valuenow={height}
        aria-valuemin={MIN_H}
        aria-valuemax={MAX_H}
        style={{ position: "absolute", top: "-4px", left: 0, right: 0, height: "7px", cursor: "ns-resize", zIndex: 5 }}
      />
      <div role="tablist" aria-label="Panel" style={{ display: "flex", alignItems: "center", gap: "20px", padding: "0 16px", height: "34px", borderBottom: `1px solid ${theme.border}`, fontSize: "11px", color: theme.sys, flex: "none", userSelect: "none" }}>
        {tabs.map(t => {
          const on = tab === t.id;
          return (
            <button key={t.id} role="tab" aria-selected={on} className="ptab"
              onClick={() => { setTab(t.id); if (t.id === "terminal") setTimeout(() => inputRef.current?.focus(), 0); }}
              style={{ color: on ? theme.out : theme.sys, borderBottomColor: on ? theme.ok : "transparent" }}>
              {t.label}
              {t.badge > 0 && (
                <span style={{ minWidth: "16px", height: "16px", borderRadius: "99px", background: theme.err, color: theme.bg, fontSize: "10px", fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 4px", letterSpacing: 0 }}>{t.badge}</span>
              )}
            </button>
          );
        })}
        <span style={{ marginLeft: "auto", letterSpacing: 0, display: "flex", alignItems: "center", gap: "10px" }}>
          <span>wandbox cloud · type &apos;help&apos; · theme:</span>
          <button onClick={onCycleTheme} title={`Terminal theme: ${theme.label} — click to switch`}
            style={{ color: theme.out, display: "inline-flex", alignItems: "center", gap: "5px", padding: "2px 8px", borderRadius: "4px", border: `1px solid ${theme.border}` }}>
            <Icon d={ICONS.palette} size={12} />{theme.label}
          </button>
          <button onClick={onClear} title="Clear terminal" aria-label="Clear terminal" style={{ color: theme.sys, display: "inline-flex", padding: "3px" }}>
            <Icon d={ICONS.trash} size={13} />
          </button>
        </span>
      </div>

      {tab === "problems" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "10px 16px", fontSize: "13px" }}>
          {problemLines.length ? (
            <>
              <div style={{ color: theme.sys, marginBottom: "4px" }}>{lastRun?.fileName} — last run</div>
              {problemLines.map((l, i) => <div key={i} className="in" style={{ color: theme.err, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>⚠ {l}</div>)}
            </>
          ) : (
            <span style={{ color: theme.sys }}>No problems have been detected in the playground.</span>
          )}
        </div>
      )}

      {tab === "output" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "10px 16px", fontSize: "13px" }}>
          {lastRun ? (
            <>
              <div style={{ color: theme.sys, marginBottom: "4px" }}>{`> ${lastRun.fileName} · ${lastRun.ms}ms · exit ${lastRun.exitCode}`}</div>
              <div className="in" style={{ color: theme.out, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{lastRun.stdout || "(no output)"}</div>
            </>
          ) : (
            <span style={{ color: theme.sys }}>Run a file to see its program output here.</span>
          )}
        </div>
      )}

      {tab === "terminal" && (
        <div onClick={() => inputRef.current?.focus()} style={{ flex: 1, overflowY: "auto", padding: "10px 16px", fontSize: "13px", cursor: "text" }}>
          {lines.map((l, i) => (
            <div key={i} style={{ color: lineColor(l), whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{l.text}</div>
          ))}
          {running && (
            <div style={{ color: theme.sys, display: "flex", alignItems: "center", gap: "8px" }}>
              <i className="spin" style={{ borderColor: theme.ok, borderTopColor: "transparent" }} /> compiling &amp; running in the cloud...
            </div>
          )}
          <div style={{ display: "flex", alignItems: "baseline" }}>
            <span style={{ color: theme.ok, flex: "none" }}>dsr@runway</span>
            <span style={{ color: theme.out, flex: "none" }}>:</span>
            <span style={{ color: theme.cmd, flex: "none" }}>~/playground</span>
            <span style={{ color: theme.out, flex: "none" }}>$&nbsp;</span>
            <input
              ref={inputRef}
              className="term-in"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") { if (!e.nativeEvent.isComposing) submit(); }
                else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  if (!hist.current.length) return;
                  histIdx.current = Math.max(0, histIdx.current - 1);
                  setInput(hist.current[histIdx.current] ?? "");
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  histIdx.current = Math.min(hist.current.length, histIdx.current + 1);
                  setInput(hist.current[histIdx.current] ?? "");
                }
              }}
              aria-label="Terminal command input"
              autoComplete="off"
              spellCheck={false}
              style={{ color: theme.out, caretColor: theme.ok }}
            />
          </div>
          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
