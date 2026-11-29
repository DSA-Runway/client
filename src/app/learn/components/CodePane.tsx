"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { PlayFile, TermLine } from "../lib/data";
import type { PanelTab, Playground } from "../lib/usePlayground";
import { highlightCode } from "../lib/highlight";
import { Icon, ICONS } from "./Icons";

// ─── Editor: highlighted <pre> underlay + transparent textarea on top ────────
export function Editor({ file, onChange, onKeyDown }: {
  file: PlayFile | null;
  onChange: (content: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const content = file?.content ?? "";
  const lang = file?.lang ?? "";
  const highlighted = useMemo(() => highlightCode(content, lang), [content, lang]);
  if (!file) {
    return (
      <div className="lw-editor lw-editor-empty">
        <Icon d={ICONS.code} size={36} />
        <p>No file open</p>
        <p>Pick a file from the playground list, or create one with the + button.</p>
      </div>
    );
  }
  const lineCount = content.split("\n").length;
  return (
    <div className="m lw-editor">
      <div className="lw-gutter" aria-hidden="true">{Array.from({ length: lineCount }, (_, i) => i + 1).join("\n")}</div>
      {/* pre + textarea share one grid cell, both sized by content; the .lw-editor wrapper scrolls */}
      <div className="lw-code">
        <pre aria-hidden="true">{highlighted}{"\n\n"}</pre>
        <textarea
          value={content}
          onChange={e => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-label={`Code editor, ${file.name}`}
        />
      </div>
    </div>
  );
}

// ─── Terminal panel: Problems / Output / Terminal, resizable ─────────────────
const DEFAULT_H = 250;
const MIN_H = 120;
const MAX_H = 440;
const clampH = (h: number) => Math.min(MAX_H, Math.max(MIN_H, h));
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function TerminalPanel({ pg }: { pg: Playground }) {
  const { theme, tab, lastRun, lines, running } = pg;
  const [height, setHeight] = useState(DEFAULT_H);
  const [input, setInput] = useState("");
  const hist = useRef<string[]>([]);
  const histIdx = useRef(0);
  const drag = useRef<{ y: number; h: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Follow new output by scrolling the terminal itself, never the page; Problems and Output open at their top.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    if (tab === "terminal") body.scrollTo({ top: body.scrollHeight, behavior: calm() ? "auto" : "smooth" });
    else body.scrollTop = 0;
  }, [lines, running, tab]);

  // Drag the panel's top edge to resize. Pointer capture keeps the drag on the handle, so mouse
  // and touch both work and nothing is left listening on the document.
  const startResize = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, h: height };
  };
  const resize = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) setHeight(clampH(drag.current.h + (drag.current.y - e.clientY)));
  };
  const endResize = () => { drag.current = null; };

  const submit = () => {
    if (input.trim()) { hist.current.push(input); histIdx.current = hist.current.length; }
    pg.command(input);
    setInput("");
  };

  const problemLines = lastRun?.errText ? lastRun.errText.split("\n").filter(Boolean) : [];
  const tabs: { id: PanelTab; label: string; badge: number }[] = [
    { id: "problems", label: "Problems", badge: problemLines.length },
    { id: "output", label: "Output", badge: 0 },
    { id: "terminal", label: "Terminal", badge: 0 },
  ];
  const lineColor = (l: TermLine) =>
    l.type === "cmd" ? theme.cmd
      : l.type === "err" ? theme.err
        : l.type === "sys" ? (l.text.startsWith("✓") || l.text.startsWith("+10") ? theme.ok : theme.sys)
          : theme.out;
  const chrome = { color: theme.out, borderColor: theme.border };

  return (
    <div className="m lw-term" style={{ height, background: theme.bg, borderTopColor: theme.border, color: theme.out }}>
      <div
        className="lw-grip"
        role="separator"
        tabIndex={0}
        aria-orientation="horizontal"
        aria-label="Resize the terminal (arrow keys)"
        aria-valuenow={height}
        aria-valuemin={MIN_H}
        aria-valuemax={MAX_H}
        title="Drag to resize · double-click to reset"
        onPointerDown={startResize}
        onPointerMove={resize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onDoubleClick={() => setHeight(DEFAULT_H)}
        onKeyDown={e => {
          if (e.key === "ArrowUp") { e.preventDefault(); setHeight(h => clampH(h + 24)); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setHeight(h => clampH(h - 24)); }
          else if (e.key === "Home" || e.key === "Enter") { e.preventDefault(); setHeight(DEFAULT_H); }
        }}
      />
      <div className="lw-term-bar" style={{ borderBottomColor: theme.border }}>
        <div role="tablist" aria-label="Terminal panel">
          {tabs.map(t => {
            const on = tab === t.id;
            return (
              <button type="button" key={t.id} role="tab" id={`lw-tab-${t.id}`} aria-selected={on} aria-controls="lw-term-body"
                onClick={() => { pg.setTab(t.id); if (t.id === "terminal") setTimeout(() => inputRef.current?.focus(), 0); }}
                style={{ color: on ? theme.out : theme.sys, borderBottomColor: on ? theme.ok : "transparent" }}>
                {t.label}
                {t.badge > 0 && <span className="lw-badge" style={{ background: theme.err, color: theme.bg }}>{t.badge}</span>}
              </button>
            );
          })}
        </div>
        <span className="lw-term-note" style={{ color: theme.sys }}>wandbox cloud · type &apos;help&apos;</span>
        <button type="button" className="lw-term-btn" style={chrome} onClick={pg.cycleTheme} title="Switch the terminal theme">Theme: {theme.label}</button>
        <button type="button" className="lw-term-btn" style={chrome} onClick={pg.clearLines}>Clear</button>
      </div>

      <div
        ref={bodyRef}
        id="lw-term-body"
        role="tabpanel"
        aria-labelledby={`lw-tab-${tab}`}
        className="lw-term-body"
        onClick={() => { if (tab === "terminal" && !window.getSelection()?.toString()) inputRef.current?.focus(); }}
      >
        {tab === "problems" && (problemLines.length ? (
          <>
            <div style={{ color: theme.sys }}>{lastRun?.fileName} — last run</div>
            {problemLines.map((l, i) => <div key={i} className="in lw-line" style={{ color: theme.err }}>{l}</div>)}
          </>
        ) : <div style={{ color: theme.sys }}>No problems have been detected in the playground.</div>)}

        {tab === "output" && (lastRun ? (
          <>
            <div style={{ color: theme.sys }}>{`> ${lastRun.fileName} · ${lastRun.ms}ms · exit ${lastRun.exitCode}`}</div>
            <div className="in lw-line">{lastRun.stdout || "(no output)"}</div>
          </>
        ) : <div style={{ color: theme.sys }}>Run a file to see its program output here.</div>)}

        {tab === "terminal" && (
          <>
            <div aria-live="polite">
              {lines.map((l, i) => <div key={i} className="lw-line" style={{ color: lineColor(l) }}>{l.text}</div>)}
              {running && <div style={{ color: theme.sys }}><i className="spin" style={{ marginRight: 8 }} />compiling &amp; running in the cloud...</div>}
            </div>
            <label className="lw-prompt">
              <span><span style={{ color: theme.ok }}>dsr@runway</span>:<span style={{ color: theme.cmd }}>~/playground</span>$</span>
              <input
                ref={inputRef}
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
                aria-label="Terminal command"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                style={{ color: theme.out }}
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
}
