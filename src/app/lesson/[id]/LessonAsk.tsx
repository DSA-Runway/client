"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Doubt } from "@/content/types";
import Md from "./Md";

export type LessonMsg = { who: string; text: string; tone: "you" | "teacher"; href?: string };

/** "Ask a doubt" for an authored lesson: answers come from the lesson's own common doubts. */
export default function LessonAsk({
  chat, doubts, frame, hasFrames, onAsk,
}: {
  chat: LessonMsg[];
  doubts: Doubt[];
  frame: number;
  hasFrames: boolean;
  onAsk: (question: string) => void;
}) {
  const [doubt, setDoubt] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const seeded = useRef(false);

  // Keep the newest message in view: scroll the list only, never the window
  // (scrollIntoView would yank the page to the aside on first paint).
  useEffect(() => {
    if (!seeded.current) { seeded.current = true; return; }
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setDoubt("");
    onAsk(t);
  };

  return (
    <aside className="box lp-ask in" style={{ animationDelay: ".24s" }} aria-labelledby="ask-h">
      <div className="lp-ask-head">
        <h2 id="ask-h" className="d lp-h">Ask a doubt</h2>
        <span className="lab" style={{ color: "var(--grn)" }}>● grounded in {hasFrames ? `frame ${frame + 1}` : "this lesson"}</span>
      </div>
      <div ref={list} className="lp-chat" role="log" aria-label="Conversation" tabIndex={0}>
        {chat.map((m, i) => (
          <div key={i} className={`lp-msg in${m.tone === "you" ? " you" : ""}`}>
            <div className="lp-who">{m.who}</div>
            {m.tone === "you" ? m.text : <Md>{m.text}</Md>}
            {m.href && <Link href={m.href} style={{ display: "inline-block", marginTop: 6, fontWeight: 600 }}>Ask the AI teacher in the visual studio <span aria-hidden="true">→</span></Link>}
          </div>
        ))}
      </div>
      {doubts.length > 0 && (
        <div className="lp-sugs">
          {doubts.slice(0, 3).map(d => (
            <button key={d.question} type="button" className="lp-sug" onClick={() => send(d.question)}><Md inline>{d.question}</Md></button>
          ))}
        </div>
      )}
      <form className="lp-ask-row" onSubmit={e => { e.preventDefault(); send(doubt); }}>
        <label htmlFor="doubt" className="sr-only">Your doubt</label>
        <input id="doubt" className="inp" value={doubt} onChange={e => setDoubt(e.target.value)} placeholder={doubts[0]?.question.replace(/`/g, "") ?? "Ask about this lesson"} autoComplete="off" />
        <button type="submit" className="go">Ask</button>
      </form>
      <p className="lab lp-note">
        Answers come from {doubts.length} authored doubt{doubts.length === 1 ? "" : "s"} for this lesson.
      </p>
    </aside>
  );
}
