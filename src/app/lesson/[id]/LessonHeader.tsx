"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";

/** Fired by the player when the student reaches the last frame. */
export const LESSON_DSR_EVENT = "lesson-dsr";
export type LessonDsrDetail = { awarded: boolean };

/** "Watch a lesson +10 DSR" — flips once the player reports the daily award. */
export function DsrPill() {
  const [state, setState] = useState<"idle" | "earned" | "already">("idle");

  useEffect(() => {
    const on = (e: Event) => setState((e as CustomEvent<LessonDsrDetail>).detail.awarded ? "earned" : "already");
    window.addEventListener(LESSON_DSR_EVENT, on);
    return () => window.removeEventListener(LESSON_DSR_EVENT, on);
  }, []);

  const text = state === "earned" ? "+10 DSR earned" : state === "already" ? "Lesson DSR already earned today" : "Watch a lesson +10 DSR";
  return (
    <span
      className="mono"
      aria-live="polite"
      style={{ fontSize: 12, padding: "4px 12px", borderRadius: 99, background: state === "earned" ? "var(--tgr)" : "var(--tgold)", color: state === "earned" ? "var(--gr)" : "var(--gt)" }}
    >
      {text}
    </span>
  );
}

/** Jump to another authored lesson by title (replaces the design's mock "generate" box). */
export function LessonFinder({ options, currentId }: { options: { id: string; title: string }[]; currentId: string }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [miss, setMiss] = useState(false);

  const open = () => {
    const t = q.trim().toLowerCase();
    if (!t) return;
    const hit =
      options.find(o => o.title.toLowerCase() === t) ??
      options.find(o => o.title.toLowerCase().startsWith(t)) ??
      options.find(o => o.title.toLowerCase().includes(t));
    if (!hit) { setMiss(true); return; }
    setMiss(false);
    if (hit.id !== currentId) router.push(`/lesson/${hit.id}`);
  };

  return (
    <div className="card rise" style={{ padding: 16, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", animationDelay: ".08s" }}>
      <label htmlFor="lesson-find" className="mono mut" style={{ fontSize: 12 }}>OPEN ANOTHER LESSON</label>
      <input
        id="lesson-find"
        className="inp"
        list={listId}
        value={q}
        onChange={e => { setQ(e.target.value); setMiss(false); }}
        onKeyDown={e => { if (e.key === "Enter") open(); }}
        placeholder={`Search ${options.length} authored lessons`}
        style={{ flex: "1 1 280px" }}
      />
      <datalist id={listId}>
        {options.map(o => <option key={o.id} value={o.title} />)}
      </datalist>
      <button className="btn" onClick={open}>Open lesson</button>
      {miss && <div className="mono" role="status" style={{ flex: "1 1 100%", fontSize: 12, color: "var(--rd)" }}>No authored lesson matches “{q.trim()}”.</div>}
    </div>
  );
}
