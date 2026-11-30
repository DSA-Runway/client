"use client";

import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import Link from "next/link";
import type { Tutor } from "../lib/useTutor";
import { useSpeak, useSpeech } from "../lib/useSpeech";
import { ACCEPT, attachmentText, readAttachments, type AttachKind, type Attachment } from "../lib/attachments";
import { highlightCode } from "../lib/highlight";
import { QUICK_PROMPTS, type Agent, type Msg } from "../lib/data";
import { Icon, ICONS } from "./Icons";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ─── Tutor replies: paragraphs, bullets, **bold**, `code` and fenced code blocks ──
function inline(line: string): ReactNode[] {
  return line.split(/(\*\*.*?\*\*|`.*?`)/g).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`") && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>;
    return p;
  });
}

function prose(text: string) {
  return text.split("\n").map((line, li) => {
    if (line.startsWith("**") && line.endsWith("**") && !line.slice(2, -2).includes("**"))
      return <p key={li} className="lw-md-h">{line.slice(2, -2)}</p>;
    if (line.startsWith("- ")) return <p key={li} className="lw-md-li">• {inline(line.slice(2))}</p>;
    if (/^\d+\./.test(line)) return <p key={li} className="lw-md-li">{inline(line)}</p>;
    return line ? <p key={li}>{inline(line)}</p> : <br key={li} />;
  });
}

const FENCE_LANG: Record<string, string> = { py: "python", python: "python", cpp: "cpp", "c++": "cpp", c: "cpp", java: "java", js: "javascript", javascript: "javascript" };

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const known = FENCE_LANG[lang.toLowerCase()];
  const copy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };
  return (
    <div data-theme="dark" className="tar lw-codeblock">
      <div className="m lw-codeblock-bar">
        <span>{lang || "code"}</span>
        <button type="button" onClick={copy}><Icon d={ICONS.copy} size={13} />{copied ? "Copied" : "Copy"}</button>
      </div>
      <pre className="m">{known ? highlightCode(code, known) : code}</pre>
    </div>
  );
}

function Reply({ content }: { content: string }) {
  // split() with two capture groups yields [text, lang, code, text, lang, code, …]
  const parts = content.split(/```([\w+#-]*)\n?([\s\S]*?)```/g);
  return (
    <div className="lw-md">
      {parts.map((part, i) => {
        if (i % 3 === 1) return null;
        if (i % 3 === 2) return <CodeBlock key={i} lang={parts[i - 1]} code={part.replace(/\n$/, "")} />;
        return part.trim() ? <Fragment key={i}>{prose(part.trim())}</Fragment> : null;
      })}
    </div>
  );
}

// ─── Message time ────────────────────────────────────────────────────────────
// The welcome message exists before the page loads, so it has no time of its own: on the client
// it shows when the session opened (nothing on the server, which keeps hydration exact).
let openedAt: number | null = null;
const subscribeNever = () => () => {};
const sessionOpened = () => (openedAt ??= Date.now());

function MsgTime({ at }: { at?: number }) {
  const opened = useSyncExternalStore<number | null>(subscribeNever, sessionOpened, () => null);
  const ms = at ?? opened;
  if (ms === null) return null;
  return <time dateTime={new Date(ms).toISOString()}>{new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>;
}

type ChatProps = {
  tutor: Tutor;
  agent: Agent;
  topic: string;
  input: string;
  setInput: (v: string) => void;
  attachments: Attachment[];
  setAttachments: (list: Attachment[]) => void;
};

export function ChatPane({ tutor, agent, topic, input, setInput, attachments, setAttachments }: ChatProps) {
  const { messages, isTyping } = tutor;
  const [dragOver, setDragOver] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const speak = useSpeak();
  const speech = useSpeech(text => setInput(input ? `${input.replace(/\s+$/, "")} ${text}` : text));
  const micTitle = !speech.supported
    ? "Voice input isn't supported in this browser"
    : speech.error ?? (speech.listening ? "Listening… click to stop" : "Voice input");

  // Keep the newest message in view by scrolling the list itself, never the page.
  // A fresh chat stays at its top (the welcome message); after that, follow the conversation.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || (messages.length === 1 && !isTyping)) return;
    box.scrollTo({ top: box.scrollHeight, behavior: calm() ? "auto" : "smooth" });
  }, [messages.length, isTyping]);

  const canSend = (input.trim() !== "" || attachments.length > 0) && !isTyping;
  const send = () => {
    if (!canSend) return;
    tutor.send(input, agent.id, attachments.length ? { names: attachments.map(a => a.name), text: attachmentText(attachments) } : undefined);
    setInput("");
    setAttachments([]);
    setNotice(null);
    if (inputRef.current) inputRef.current.style.height = "";
  };

  const addFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    const { added, rejected } = await readAttachments(Array.from(list));
    const fresh = added.filter(a => !attachments.some(x => x.id === a.id));
    if (fresh.length) setAttachments([...attachments, ...fresh]);
    setNotice(rejected.length ? rejected.join(" ") : null);
  };
  const pick = (kind: AttachKind) => {
    const el = fileRef.current;
    if (!el) return;
    el.accept = ACCEPT[kind];
    el.click();
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void addFiles(e.dataTransfer.files);
  };

  const lastId = messages[messages.length - 1]?.id;
  const asked = messages.some(m => m.ask);
  /** Only the newest reply can be asked again: its replacement lands at the end of the list. */
  const canRedo = (m: Msg) => m.id === lastId && asked && !isTyping;

  return (
    <div
      className="lw-chat"
      onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false); }}
      onDrop={onDrop}
    >
      {dragOver && (
        <div className="lw-drop" aria-hidden="true">
          <div>
            <Icon d={ICONS.attach} size={32} />
            <b>Drop a file here</b>
            <span>Text and code files are sent with your question</span>
          </div>
        </div>
      )}

      <div ref={boxRef} className="lw-msgs" role="log" aria-live="polite" aria-label="Conversation" tabIndex={0}>
        {messages.map((m, i) => {
          const u = m.role === "user";
          // Stagger the opening messages; later ones arrive one at a time and animate immediately.
          const delay = i < 4 ? `${i * 0.07}s` : undefined;
          if (m.kind === "system") {
            return (
              <div key={m.id} className="in lw-sys" style={{ animationDelay: delay }}>
                <span><b>Could not answer.</b> {m.content}</span>
                {canRedo(m) && <button type="button" className="alt sm" onClick={() => tutor.regenerate(m.id)}>Try again</button>}
              </div>
            );
          }
          return (
            <div key={m.id} className="in lw-msg" data-me={u || undefined} style={{ animationDelay: delay }}>
              <div className="lw-bubble">
                <div className="lab lw-who">{u ? "You" : `${m.agent ?? "Orchestrator"} agent`}</div>
                {u ? <div style={{ whiteSpace: "pre-line" }}>{m.content}</div> : <Reply content={m.content} />}
                {m.note && <div className="mut lw-note">{m.note}</div>}
                {m.actions && m.actions.length > 0 && (
                  <div className="lw-chips">
                    {m.actions.map(a => (
                      <Link key={a.href + a.label} href={a.href} className="sign">{a.label} <span aria-hidden="true">→</span></Link>
                    ))}
                  </div>
                )}
              </div>
              {!u && (
                <div className="m mut lw-acts">
                  <button type="button" className="ic" aria-label="Helpful" title="Helpful" aria-pressed={m.rating === "up"} onClick={() => tutor.rate(m.id, "up")}>
                    <Icon d={ICONS.helpful} size={15} stroke={2} />
                  </button>
                  <button type="button" className="ic" aria-label="Not helpful" title="Not helpful" aria-pressed={m.rating === "down"} onClick={() => tutor.rate(m.id, "down")}>
                    <Icon d={ICONS.unhelpful} size={15} stroke={2} />
                  </button>
                  <button type="button" className="ic" aria-label={speak.speakingId === m.id ? "Stop reading" : "Read aloud"} aria-pressed={speak.speakingId === m.id}
                    title={speak.supported ? (speak.speakingId === m.id ? "Stop reading" : "Read aloud") : "Reading aloud isn't supported in this browser"}
                    disabled={!speak.supported} onClick={() => speak.toggle(m.id, m.content)}>
                    <Icon d={ICONS.speak} size={15} stroke={2} />
                  </button>
                  <button type="button" className="ic" aria-label="Regenerate" title={canRedo(m) ? "Ask again" : "Only the newest reply can be regenerated"}
                    disabled={!canRedo(m)} onClick={() => tutor.regenerate(m.id)}>
                    <Icon d={ICONS.redo} size={15} stroke={2} />
                  </button>
                  <MsgTime at={m.at} />
                </div>
              )}
            </div>
          );
        })}

        {isTyping && (
          <div className="m mut lw-typing">
            <i className="dot3" /><i className="dot3" /><i className="dot3" /> {agent.label} agent is thinking...
          </div>
        )}

        {messages.length === 1 && (
          <div className="in" style={{ animationDelay: ".3s" }}>
            <div className="lab" style={{ marginBottom: 8 }}>Quick start</div>
            <div className="lw-quick">
              {QUICK_PROMPTS.map(q => (
                <button type="button" key={q} onClick={() => { setInput(q); inputRef.current?.focus(); }}>{q}</button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lw-composer">
        {attachments.length > 0 && (
          <ul className="lw-atts" aria-label="Attached files">
            {attachments.map(a => (
              <li key={a.id} className="m">
                {a.name}
                <button type="button" aria-label={`Remove ${a.name}`} title="Remove" onClick={() => setAttachments(attachments.filter(x => x.id !== a.id))}>
                  <Icon d={ICONS.close} size={12} stroke={2.4} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {notice && <p role="status" className="lw-notice">{notice}</p>}
        <div className="lw-inputbox">
          <button type="button" className="ic" aria-label="Attach file" title="Attach a text or code file" onClick={() => pick("file")}><Icon d={ICONS.attach} /></button>
          <button type="button" className="ic hide-m" aria-label="Upload image" title="Upload image" onClick={() => pick("image")}><Icon d={ICONS.image} /></button>
          <button type="button" className="ic hide-m" aria-label="Upload PDF" title="Upload PDF" onClick={() => pick("pdf")}><Icon d={ICONS.pdf} /></button>
          <label htmlFor="chat-in" className="sr-only">Message</label>
          <textarea
            id="chat-in"
            ref={inputRef}
            rows={1}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            onInput={e => { const t = e.currentTarget; t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 120)}px`; }}
            placeholder={`Ask ${agent.label} agent about ${topic}...`}
          />
          <button type="button" className="ic lw-mic" aria-label={speech.listening ? "Stop voice input" : "Voice input"} aria-pressed={speech.listening}
            title={micTitle} disabled={!speech.supported} onClick={speech.toggle}>
            <Icon d={ICONS.mic} />
          </button>
          <button type="button" className="go sm" onClick={send} disabled={!canSend}>Send</button>
        </div>
        <div className="m mut lw-hint">{agent.label} mode · {topic} · Enter sends, Shift+Enter adds a line</div>
        <input ref={fileRef} type="file" multiple hidden tabIndex={-1} aria-hidden="true"
          onChange={e => { void addFiles(e.target.files); e.target.value = ""; }} />
      </div>
    </div>
  );
}
