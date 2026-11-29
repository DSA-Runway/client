"use client";

import { useEffect, useRef, useState } from "react";
import type { Studio } from "./useStudio";

const SUGGESTIONS = ["Why is this step needed?", "What changed from the last frame?", "Go back to the start"];

type Props = Pick<Studio, "chat" | "asking" | "ask" | "hasLesson" | "idx" | "sid" | "heard" | "speech" | "voice">;

/**
 * "Ask a doubt": typed doubts go to POST /ask and come back labelled
 * clarification, navigation or what-if; the mic opens the voice teacher
 * (WS /voice/session with the browser's speech recognition and synthesis).
 */
export default function AskPanel({ chat, asking, ask, hasLesson, idx, sid, heard, speech, voice }: Props) {
  const [doubt, setDoubt] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const seeded = useRef(false);
  const voiceReady = hasLesson && !!sid;
  const thinking = asking || voice.busy;

  // Keep the newest message in view by scrolling the list itself. scrollIntoView
  // also scrolls the page, which yanked it down to this box on first paint.
  useEffect(() => {
    if (!seeded.current) { seeded.current = true; return; }
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat, thinking]);

  const send = (text: string) => {
    if (!text.trim() || asking) return;
    setDoubt("");
    void ask(text);
  };

  const voiceNote = heard ? `Heard: ${heard}`
    : voice.speaking ? "Teacher is speaking…"
    : voice.micOn ? "Voice session live. Speak your doubt, the teacher replies aloud."
    : !speech.recognition ? (speech.synthesis ? "Voice questions need Chrome or Edge; replies are still read aloud." : "Voice isn't supported in this browser.")
    : voice.status === "Voice teacher idle" ? "The mic starts a real-time voice doubt session."
    : voice.status;

  return (
    <aside className="box lp-ask in" style={{ animationDelay: ".24s" }} aria-labelledby="ask-h">
      <div className="lp-ask-head">
        <h2 id="ask-h" className="d lp-h">Ask a doubt</h2>
        <span className="lab" style={hasLesson ? { color: "var(--grn)" } : undefined}>● {hasLesson ? `grounded in frame ${idx + 1}` : "no lesson yet"}</span>
      </div>

      <div ref={list} className="lp-chat" role="log" aria-label="Conversation" tabIndex={0}>
        {chat.map(m => (
          <div key={m.id} className={`lp-msg in${m.tone === "you" ? " you" : m.tone === "error" ? " err" : m.tone === "system" ? " sys" : ""}`} style={{ whiteSpace: "pre-wrap" }}>
            <div className="lp-who">{m.who}</div>
            {m.text}
          </div>
        ))}
        {thinking && (
          <div className="lp-thinking" role="status">
            <i className="dot3" /><i className="dot3" /><i className="dot3" />
            <span className="sr-only">Teacher is thinking</span>
          </div>
        )}
      </div>

      {hasLesson && (
        <div className="lp-sugs">
          {SUGGESTIONS.map(t => <button key={t} type="button" className="lp-sug" onClick={() => send(t)} disabled={asking}>{t}</button>)}
        </div>
      )}

      <form className="lp-ask-row" onSubmit={e => { e.preventDefault(); send(doubt); }}>
        <label htmlFor="doubt" className="sr-only">Your doubt</label>
        <input
          id="doubt"
          className="inp"
          value={doubt}
          onChange={e => setDoubt(e.target.value)}
          placeholder={hasLesson ? "Ask about this frame, or “use [5, 2, 8] and rebuild”" : "Generate a lesson first"}
          autoComplete="off"
        />
        {speech.recognition && (
          <button
            type="button"
            className="lp-mic"
            onClick={() => (voice.micOn ? voice.stopMic() : void voice.startMic())}
            disabled={!voiceReady}
            aria-pressed={voice.micOn}
            aria-label="Voice doubt session"
            title={voice.micOn ? "Stop the voice session" : "Start a voice doubt session"}
          >
            {voice.micOn
              ? <><i className="lp-eq" /><i className="lp-eq" /><i className="lp-eq" /></>
              : <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
          </button>
        )}
        <button type="submit" className="go" disabled={asking}>Ask</button>
      </form>

      <div className="st-voice">
        <p className="lab lp-note" role="status">{voiceNote}</p>
        <button type="button" className="alt sm" onClick={() => void voice.send({ type: "sync_frame" })} disabled={!voiceReady || voice.busy}>Read this frame</button>
      </div>
    </aside>
  );
}
