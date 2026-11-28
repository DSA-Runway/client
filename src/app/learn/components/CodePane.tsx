"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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
      <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
        <pre aria-hidden="true" style={{ margin: 0, padding: "14px 16px", whiteSpace: "pre", minHeight: "100%", minWidth: "max-content", color: P.def, pointerEvents: "none" }}>
          {highlightCode(file.content, file.lang, isDark)}
          {"\n\n"}
        </pre>
        <textarea
          value={file.content}
          onChange={e => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          wrap="off"
          aria-label={`Code editor — ${file.name}`}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", outline: "none", resize: "none", background: "transparent", color: "transparent", WebkitTextFillColor: "transparent", padding: "14px 16px", whiteSpace: "pre", overflow: "hidden", caretColor: "#f59e0b" }}
        />
      </div>
    </div>
  );
}

// ─── Terminal panel: PROBLEMS / OUTPUT / TERMINAL, resizable ─────────────────
export type PanelTab = "problems" | "output" | "terminal";
const DEFAULT_H = 230;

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
    const move = (ev: MouseEvent) => setHeight(Math.min(560, Math.max(120, startH + (startY - ev.clientY))));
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
    <div style={{ height: `${height}px`, flex: "none", borderTop: "2px solid var(--line)", background: theme.bg, display: "flex", flexDirection: "column", position: "relative", transition: "background .25s" }}>
      <div
        onMouseDown={startResize}
        onDoubleClick={() => setHeight(DEFAULT_H)}
        title="Drag to resize · double-click to reset"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize panel"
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
            <div key={i} className="in" style={{ color: lineColor(l), whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{l.text}</div>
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
                if (e.key === "Enter") submit();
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
