"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTheme } from "@/context/ThemeContext";
import type { LessonInfo, LessonStatus } from "../lib/useTutor";
import { useSpeech } from "../lib/useSpeech";
import { AGENTS, QUICK_PROMPTS, toSlug, type AgentId, type Msg } from "../lib/data";
import { Icon, ICONS } from "./Icons";

// ─── Mini markdown renderer (bold lines, bullets, numbered, **inline**, `code`) ──
function inline(line: string): ReactNode[] {
  return line.split(/(\*\*.*?\*\*|`.*?`)/g).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`") && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>;
    return p;
  });
}

export function renderContent(content: string) {
  return content.split("\n").map((line, li) => {
    if (line.startsWith("**") && line.endsWith("**") && !line.slice(2, -2).includes("**"))
      return <p key={li} className="md-h">{line.slice(2, -2)}</p>;
    if (line.startsWith("- ")) return <p key={li} className="md-li">• {inline(line.slice(2))}</p>;
    if (/^\d+\./.test(line)) return <p key={li} className="md-li">{inline(line)}</p>;
    return line ? <p key={li}>{inline(line)}</p> : <br key={li} />;
  });
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div data-theme="dark" className="code-in" style={{ marginTop: "12px", borderRadius: "10px", overflow: "hidden", border: "1px solid var(--line)", background: "var(--bg)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px", height: "32px", borderBottom: "1px solid var(--line)", fontFamily: "var(--font-mono), monospace" }}>
        <span style={{ fontSize: "11px", color: "var(--mut)" }}>python</span>
        <button
          className="copy-btn"
          onClick={() => {
            navigator.clipboard?.writeText(code).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          <Icon d={ICONS.copy} size={12} />
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <pre style={{ margin: 0, padding: "12px 14px", fontSize: "12px", lineHeight: 1.65, fontFamily: "var(--font-mono), monospace", color: "#d4d4d4", overflowX: "auto" }}>{code}</pre>
    </div>
  );
}

type ChatProps = {
  messages: Msg[];
  isTyping: boolean;
  input: string;
  setInput: (v: string) => void;
  onSend: () => void;
  selectedAgent: AgentId;
  setSelectedAgent: (id: AgentId) => void;
  activeTopic: string;
  activeCategory: string;
};

export function ChatMain({ messages, isTyping, input, setInput, onSend, selectedAgent, setSelectedAgent, activeTopic, activeCategory }: ChatProps) {
  const agent = AGENTS.find(a => a.id === selectedAgent) ?? AGENTS[0];
  const [dragOver, setDragOver] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, isTyping]);

  const speech = useSpeech(text => setInput(input ? `${input.replace(/\s+$/, "")} ${text}` : text));
  const micTitle = !speech.supported
    ? "Voice input isn't supported in this browser"
    : speech.error ?? (speech.listening ? "Listening… click to stop" : "Voice input");

  const send = () => {
    onSend();
    if (inputRef.current) inputRef.current.style.height = "";
  };

  return (
    <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", background: "var(--pan)" }}>
      {/* agent tabs */}
      <div role="tablist" aria-label="Agents" style={{ display: "flex", background: "var(--pan2)", borderBottom: "1px solid var(--line)", flex: "none", overflowX: "auto" }}>
        {AGENTS.map(a => {
          const on = a.id === selectedAgent;
          return (
            <button key={a.id} role="tab" aria-selected={on} className="tab" onClick={() => setSelectedAgent(a.id)}
              style={{ borderTopColor: on ? a.color : "transparent", color: on ? "var(--tx)" : undefined, background: on ? "var(--pan)" : "transparent" }}>
              <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: a.color }} />
              {a.file}
            </button>
          );
        })}
      </div>

      {/* breadcrumb */}
      <div style={{ padding: "0 16px", height: "32px", display: "flex", alignItems: "center", fontSize: "12px", color: "var(--mut)", borderBottom: "1px solid var(--line)", flex: "none" }}>
        DSA › {activeCategory} › <span style={{ color: "var(--cy)" }}>{toSlug(activeTopic)}.dsa</span>
      </div>

      {/* messages */}
      <div
        className="msgs"
        aria-live="polite"
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); }}
      >
        {dragOver && (
          <div className="drop">
            <div style={{ borderRadius: "14px", padding: "40px 48px", textAlign: "center", border: "2px dashed #f59e0b", background: "var(--pan)" }}>
              <Icon d={ICONS.pdf} size={44} style={{ color: "#f59e0b", margin: "0 auto 12px", display: "block" }} />
              <p style={{ fontSize: "15px", fontWeight: 600, color: "var(--tx)", fontFamily: "var(--font-sans), sans-serif" }}>Drop your file here</p>
              <p style={{ fontSize: "13px", color: "var(--mut)", marginTop: "6px", fontFamily: "var(--font-sans), sans-serif" }}>PDF, image, or document</p>
            </div>
          </div>
        )}

        {messages.map((m, i) => {
          const u = m.role === "user";
          // Stagger the opening messages; later ones arrive one at a time and animate immediately.
          const delay = i < 4 ? `${i * 0.07}s` : undefined;
          if (m.kind === "system") {
            return (
              <div key={m.id} className="in" role="status"
                style={{ animationDelay: delay, alignSelf: "stretch", padding: "8px 12px", borderRadius: "10px", border: "1px dashed var(--rd)", color: "var(--rd)", fontFamily: "var(--font-mono), monospace", fontSize: "12px" }}>
                ⚠ {m.content}
              </div>
            );
          }
          return (
            <div key={m.id} className="in"
              style={{ animationDelay: delay, alignSelf: u ? "flex-end" : "flex-start", maxWidth: "78%", padding: "12px 16px", borderRadius: "12px", background: u ? "var(--tgold)" : "var(--well)", border: `1px solid ${u ? "var(--bgold)" : "var(--bd)"}` }}>
              <div style={{ fontFamily: "var(--font-mono), monospace", fontSize: "11px", letterSpacing: ".1em", color: u ? "var(--gt)" : (m.agentColor ?? "var(--gt)"), marginBottom: "4px" }}>
                {u ? "YOU" : `${(m.agent ?? "Orchestrator").toUpperCase()} AGENT`}
              </div>
              {u ? (
                <div style={{ whiteSpace: "pre-line", color: "var(--tx)" }}>{m.content}</div>
              ) : (
                <div className="md">{renderContent(m.content)}</div>
              )}
              {m.codeBlock && <CodeBlock code={m.codeBlock} />}
              {m.note && <div style={{ marginTop: "6px", fontSize: "12px", fontStyle: "italic", color: "var(--mut)" }}>{m.note}</div>}
              {m.actions && m.actions.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" }}>
                  {m.actions.map(a => (
                    <Link key={a.href + a.label} href={a.href} className="quick chip">{a.label} →</Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {isTyping && (
          <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--mut)", fontFamily: "var(--font-mono), monospace", fontSize: "12px" }}>
            <i className="dot" />
            <i className="dot" style={{ animationDelay: ".2s" }} />
            <i className="dot" style={{ animationDelay: ".4s" }} /> thinking...
          </div>
        )}

        {messages.length === 1 && (
          <div className="in" style={{ animationDelay: ".3s" }}>
            <div style={{ fontFamily: "var(--font-mono), monospace", fontSize: "12px", color: "var(--mut)", marginBottom: "8px" }}>{"// Quick Start"}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {QUICK_PROMPTS.map(q => (
                <button key={q} className="quick" onClick={() => { setInput(q); inputRef.current?.focus(); }}>{q}</button>
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* input bar */}
      <div style={{ flex: "none", borderTop: "1px solid var(--line)", padding: "10px 16px 14px", background: "var(--pan2)" }}>
        <div style={{ fontSize: "11px", color: "var(--mut)", marginBottom: "8px" }}>
          <span style={{ color: agent.color }}>▶ {agent.label} Mode</span> · {activeTopic} · ⏎ send ⇧⏎ newline
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: "8px", padding: "6px", border: "1px solid var(--bd2)", borderRadius: "12px", background: "var(--pan)" }}>
          <button className="ico-btn" aria-label="Attach file" title="Attach file"><Icon d={ICONS.attach} size={18} /></button>
          <button className="ico-btn" aria-label="Upload image" title="Upload image"><Icon d={ICONS.image} size={18} /></button>
          <button className="ico-btn" aria-label="Upload PDF" title="Upload PDF"><Icon d={ICONS.pdf} size={18} /></button>
          <label htmlFor="chat-in" className="sr-only">Message</label>
          <textarea
            id="chat-in"
            ref={inputRef}
            className="chat-in"
            rows={1}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            onInput={e => { const t = e.currentTarget; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 120) + "px"; }}
            placeholder={`Ask ${agent.label} Agent about ${activeTopic}...`}
          />
          <button className="ico-btn" aria-label={speech.listening ? "Stop voice input" : "Voice input"} aria-pressed={speech.listening}
            title={micTitle} disabled={!speech.supported} onClick={speech.toggle}
            style={speech.listening ? { color: "var(--rd)", background: "var(--tpk)" } : !speech.supported ? { opacity: 0.4 } : undefined}>
            <Icon d={ICONS.mic} size={18} />
          </button>
          <button className="send" onClick={send} disabled={!input.trim() || isTyping}>Send</button>
        </div>
      </div>
    </main>
  );
}

export function OutlinePanel({ lesson, lessonStatus, activeTopic, busy, onExplain }: {
  lesson: LessonInfo | null;
  lessonStatus: LessonStatus;
  activeTopic: string;
  busy: boolean;
  onExplain: () => void;
}) {
  const { isDark } = useTheme();
  return (
    <aside aria-label="Outline" style={{ width: "250px", flex: "none", background: "var(--pan2)", borderLeft: "1px solid var(--line)", overflowY: "auto", fontSize: "12px" }}>
      <div className="lab" style={{ color: "var(--mut2)" }}>Outline</div>
      <div className={`side-card${lesson ? " ok" : ""}`}>
        <div className="lab">Grounding</div>
        {lessonStatus === "checking" ? (
          <span style={{ color: "var(--mut)" }}><i className="spin" style={{ width: "10px", height: "10px", marginRight: "6px" }} />Checking for a visual lesson…</span>
        ) : lesson ? (
          <>
            <div style={{ color: "var(--mut2)" }}>
              Grounded in: <b style={{ color: "var(--tx)" }}>{lesson.topic}</b> · frame {lesson.current + 1}/{lesson.total}
            </div>
            {lesson.frameTitle && <div style={{ color: "var(--mut)", marginTop: "2px" }}>{lesson.frameTitle}</div>}
            <div style={{ display: "flex", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
              <button className="ghost-btn" style={{ minHeight: "30px", padding: "0 10px", fontSize: "12px" }} onClick={onExplain} disabled={busy}>Explain this step</button>
              <Link href={`/lesson/visual?topic=${encodeURIComponent(lesson.topic)}`} style={{ alignSelf: "center", color: "var(--cy)" }}>Open studio →</Link>
            </div>
          </>
        ) : (
          <>
            <div style={{ color: "var(--mut2)" }}>No visual lesson in this session yet — the tutor needs one to ground its answers.</div>
            <Link href={`/lesson/visual?topic=${encodeURIComponent(activeTopic)}`} style={{ display: "inline-block", marginTop: "8px", color: "var(--gt)" }}>
              Generate a lesson on {activeTopic} →
            </Link>
          </>
        )}
      </div>
      <div className="lab">Concept summary <span style={{ marginLeft: "auto", color: "var(--faint)" }}>05</span></div>
      <div style={{ color: "var(--mut)" }}>
        {["Node structure", "Head pointer", "Traversal", "Insertion", "Deletion"].map((c, i) => (
          <div key={c} className="row" style={{ gap: "10px" }}><span className="num">{String(i + 1).padStart(2, "0")}</span>{c}</div>
        ))}
      </div>
      <div className="lab">Complexity</div>
      <table className="table" aria-label="Linked list complexity">
        <thead><tr><th>Op</th><th style={{ color: "var(--gt)" }}>time</th><th style={{ color: "var(--vi)" }}>space</th></tr></thead>
        <tbody>
          {[["Access", "O(n)", "O(1)"], ["Search", "O(n)", "O(1)"], ["Insert (head)", "O(1)", "O(1)"], ["Insert (tail)", "O(n)", "O(1)"], ["Delete", "O(n)", "O(1)"]].map(([op, t, s]) => (
            <tr key={op} className="row-hover"><td>{op}</td><td style={{ color: "var(--gt)" }}>{t}</td><td style={{ color: "var(--vi)" }}>{s}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="lab">Code skeleton</div>
      <div data-theme="dark" className="side-card code" style={{ marginTop: 0 }}>
        <span className="k">class</span> <span className="t">Node</span>:{"\n"}
        {"  "}<span className="k">def</span> <span className="f">__init__</span>(self, val):{"\n"}
        {"    "}self.val = val{"\n"}
        {"    "}self.next = <span className="k">None</span>
      </div>
      <div className="side-card gold" style={{ color: isDark ? "#f3dfb4" : "var(--mut2)", fontFamily: "var(--font-sans), sans-serif", fontSize: "13px" }}>
        <div className="lab" style={{ color: "var(--gt)" }}>Pro tip</div>
        Draw the linked list on paper while coding. Visualizing pointer changes prevents bugs.
      </div>
    </aside>
  );
}
