"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";

/** Fired by the player when the student reaches the last frame. */
export const LESSON_DSR_EVENT = "lesson-dsr";
export type LessonDsrDetail = { awarded: boolean };

/** "Watch a lesson +10 DSR": flips once the player reports the daily award. Green = done. */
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
      className="sign"
      aria-live="polite"
      style={state === "earned" ? { background: "var(--grns)", color: "var(--grn)", borderColor: "transparent" } : undefined}
    >
      {text}
    </span>
  );
}

/** Jump to another authored lesson by title. */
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
    <form className="box lp-gen" data-reveal onSubmit={e => { e.preventDefault(); open(); }}>
      <label htmlFor="lesson-find" className="lab">Open another lesson</label>
      <input
        id="lesson-find"
        className="inp"
        list={listId}
        value={q}
        onChange={e => { setQ(e.target.value); setMiss(false); }}
        placeholder={`Search ${options.length} authored lessons`}
        aria-invalid={miss || undefined}
        autoComplete="off"
      />
      <datalist id={listId}>
        {options.map(o => <option key={o.id} value={o.title} />)}
      </datalist>
      <button type="submit" className="alt">Open lesson</button>
      {miss && <div className="lab lp-gen-wide" role="alert" style={{ color: "var(--red)" }}>No authored lesson matches “{q.trim()}”.</div>}
    </form>
  );
}
