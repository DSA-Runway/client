"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { SubtopicDifficulty } from "@/lib/subtopics";

export type SubtopicRow = { n: number; id: string; title: string; lesson: boolean };
export type TopicRow = {
  /** "<category>/<topic>": unique even if a name ever recurs across gates. */
  key: string;
  /** DOM id of the row, so /topics#arrays lands on (and opens) a topic. */
  slug: string;
  name: string;
  difficulty: SubtopicDifficulty;
  score: number;
  problems: string[];
  subtopics: number;
  lessons: number;
  groups: { difficulty: SubtopicDifficulty; items: SubtopicRow[] }[];
};
export type Gate = { gate: string; category: string; total: number; done: number; lessons: number; topics: TopicRow[] };

const FILTERS = ["All", "Done", "To do", "Easy", "Medium", "Hard"] as const;
type Filter = (typeof FILTERS)[number];

const PIP: Record<SubtopicDifficulty, string> = { Easy: "pE", Medium: "pM", Hard: "pH" };
const pad = (n: number) => String(n).padStart(2, "0");
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function onHashChange(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const readHash = () => window.location.hash.slice(1);

export default function TopicsView({ gates, total, initialOpen }: { gates: Gate[]; total: number; initialOpen: string | null }) {
  const [filter, setFilter] = useState<Filter>("All");
  const [q, setQ] = useState("");
  // Only what the learner toggled; everything else follows the default below. Rows open
  // independently, so opening one never collapses another and moves the page under the pointer.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const hash = useSyncExternalStore(onHashChange, readHash, () => "");

  const isOpen = (t: TopicRow) => toggled[t.key] ?? (t.key === initialOpen || t.slug === hash);

  const query = q.trim().toLowerCase();
  const shownGates = gates
    .map(g => ({
      ...g,
      shown: g.topics.filter(t => {
        if (query && !t.name.toLowerCase().includes(query)) return false;
        if (filter === "Done") return t.score > 0;
        if (filter === "To do") return !t.score;
        return filter === "All" || t.difficulty === filter;
      }),
    }))
    .filter(g => g.shown.length);
  const shown = shownGates.reduce((n, g) => n + g.shown.length, 0);

  return (
    <main id="main" className="wrap tp-main" style={{ paddingTop: 36, paddingBottom: 80 }}>
      <div className="in tp-bar" style={{ animationDelay: ".08s" }}>
        <label htmlFor="tq" className="sr-only">Search topics</label>
        <input id="tq" type="search" className="inp tp-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search topics..." autoComplete="off" />
        <div className="tp-filters" role="group" aria-label="Filter topics">
          {FILTERS.map(n => (
            <button key={n} type="button" className="seg" aria-pressed={n === filter} onClick={() => setFilter(n)}>{n}</button>
          ))}
        </div>
        <p className="lab tp-count" role="status" aria-live="polite">
          {shown === total ? `${total} topics` : `${shown} of ${total} topics`}
        </p>
      </div>

      {shown === 0 && (
        <div className="box in tp-empty">
          <p className="mut">{query ? `No topics found matching "${q.trim()}"` : "No topics match this filter"}</p>
          <button type="button" className="alt sm" onClick={() => { setQ(""); setFilter("All"); }}>Clear filters</button>
        </div>
      )}

      {shownGates.map(g => (
        <GateSection key={g.category} g={g}>
          {g.shown.map(t => {
            const open = isOpen(t);
            return <Topic key={t.key} t={t} open={open} onToggle={() => setToggled(s => ({ ...s, [t.key]: !open }))} />;
          })}
        </GateSection>
      ))}

      <div className="tp-cta" data-reveal>
        <div>
          <div className="d">Ready to level up?</div>
          <p>Your AI tutor is waiting. Pick a topic and start learning.</p>
        </div>
        <div className="tp-cta-go">
          <Link className="alt" href="/visualizer">Visualize</Link>
          <Link className="go" href="/learn">Start learning <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </main>
  );
}

function GateSection({ g, children }: { g: Gate; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  // One reveal per gate, not per row. The shared observer waits until 8% of a block is on
  // screen, and a gate with a topic open runs to several phone screens, so on a phone it
  // would load hidden. Show the gate as soon as any of it is in view.
  useEffect(() => {
    const el = ref.current;
    if (!el || el.hasAttribute("data-in")) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { el.setAttribute("data-in", ""); io.disconnect(); }
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} data-reveal aria-labelledby={`gate-${g.gate}`}>
      <div className="rule tp-gate">
        <span className="sign">Gate {g.gate}</span>
        <h2 className="d" id={`gate-${g.gate}`}>{g.category}</h2>
        <div className="tp-gate-meta">
          <div className="dash" aria-hidden="true"><i style={{ width: `${(g.done / g.total) * 100}%` }} /></div>
          <span className="lab">
            {g.done} / {g.total} done · {g.lessons ? count(g.lessons, "lesson") : <span className="tp-wip">in progress</span>}
          </span>
        </div>
      </div>
      {children}
    </section>
  );
}

function Topic({ t, open, onToggle }: { t: TopicRow; open: boolean; onToggle: () => void }) {
  const done = t.score > 0;
  const cta = done ? "Revise" : "Start";
  const panelId = `${t.slug}-panel`;

  return (
    <div id={t.slug} className="tp-item" data-open={open || undefined}>
      <div className="tp-row">
        <h3 className="tp-h">
          <button type="button" className="tp-toggle" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
            <span className="m mut tp-car" aria-hidden="true">{open ? "−" : "+"}</span>
            <span className="tp-name">{t.name}</span>
            {done && <span className="m tp-done">✓ done</span>}
          </button>
        </h3>
        {/* The facts are columns of the row on a desktop and one wrapping line under the name on a phone */}
        <div className="tp-info">
          <span className="lab tp-diff"><i className={`pip ${PIP[t.difficulty]}`} />{t.difficulty}</span>
          <span className="m mut tp-meta">
            {t.subtopics
              ? `${count(t.subtopics, "subtopic")} · ${count(t.lessons, "lesson")}`
              : <><span className="tp-wip">in progress</span> · {count(t.problems.length, "problem")}</>}
          </span>
          <span className="tp-score">
            {done && (
              <>
                <span className="dash" role="img" aria-label={`Score ${t.score}%`}><i style={{ width: `${t.score}%` }} /></span>
                <span className="m" aria-hidden="true">{t.score}%</span>
              </>
            )}
          </span>
        </div>
        <Link className="alt sm tp-go" href="/learn" aria-label={`${cta} ${t.name}`}>{cta} <span aria-hidden="true">→</span></Link>
      </div>

      {open && <Panel id={panelId} t={t} />}
    </div>
  );
}

function Panel({ id, t }: { id: string; t: TopicRow }) {
  return (
    <div id={id} className="in tp-panel">
      <div className="tp-groups">
        {t.groups.map(g => (
          <div key={g.difficulty}>
            <h4 className="lab tp-ghead"><i className={`pip ${PIP[g.difficulty]}`} />{g.difficulty} · {count(g.items.length, "subtopic")}</h4>
            <ul className="tp-list">
              {g.items.map(s => (
                <li key={s.id}>
                  {s.lesson ? (
                    <Link href={`/lesson/${s.id}`} className="tp-sub">
                      <span className="m mut tp-n">{pad(s.n)}</span>
                      <span className="tp-t">{s.title}</span>
                      <span className="m tp-has" title="Lesson content authored"><span aria-hidden="true">● </span>lesson</span>
                    </Link>
                  ) : (
                    <span className="tp-sub tp-off">
                      <span className="m tp-n">{pad(s.n)}</span>
                      <span className="tp-t">{s.title}</span>
                      <span className="m tp-no">not yet written</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}

        {/* No subtopics yet: the topic's practice problems, which the tutor can take from here */}
        {t.subtopics === 0 && (
          <div>
            <h4 className="lab tp-ghead">Problems · subtopics <span className="tp-wip">in progress</span></h4>
            <ul className="tp-list">
              {t.problems.map((p, i) => (
                <li key={p}>
                  <Link href="/learn" className="tp-sub">
                    <span className="m mut tp-n">{pad(i + 1)}</span>
                    <span className="tp-t">{p}</span>
                    <span className="m mut tp-no">ask the tutor <span aria-hidden="true">→</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p className="mut tp-note">
        {t.subtopics === 0
          ? `The subtopics and lessons for ${t.name} are still being written. `
          : `${t.lessons} of ${count(t.subtopics, "subtopic")} ${t.lessons === 1 ? "has" : "have"} an authored lesson; “● lesson” opens it.${t.lessons < t.subtopics ? " The rest are not written yet." : ""} `}
        <Link href={`/lesson/visual?topic=${encodeURIComponent(t.name)}`}>
          Generate a visual lesson on {t.name} in the Visual Lesson Studio <span aria-hidden="true">→</span>
        </Link>
      </p>
    </div>
  );
}
