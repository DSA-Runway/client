"use client";

import { useState } from "react";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { SUBTOPICS, groupSubtopics, type SubtopicDifficulty } from "@/lib/subtopics";
import { CURRICULUM, TOPIC_COUNT, doneCount } from "@/lib/curriculum";
import { hasContent } from "@/content/manifest";
import "./topics.css";

const DC: Record<SubtopicDifficulty, [string, string]> = {
  Easy: ["var(--gr)", "var(--tgr)"],
  Medium: ["var(--gt)", "var(--tgold)"],
  Hard: ["var(--rd)", "var(--tpk)"],
};

const FILTERS = ["All", "done", "todo", "Easy", "Medium", "Hard"] as const;
type Filter = (typeof FILTERS)[number];
const FC: Record<Filter, string> = { All: "#f59e0b", done: "#34c98a", todo: "#f59e0b", Easy: "#34c98a", Medium: "#f59e0b", Hard: "#f87171" };

const TOTAL = TOPIC_COUNT;
const DONE = doneCount();
const PCT = Math.round((DONE / TOTAL) * 100);

export default function TopicsPage() {
  const [filter, setFilter] = useState<Filter>("All");
  const [q, setQ] = useState("");
  // keyed by "<category>/<topic>" so a card is unique even if a name recurs across categories
  const [open, setOpen] = useState<string | null>("Fundamentals/Arrays");

  const query = q.trim().toLowerCase();
  const cats = CURRICULUM.map(c => ({
    ...c,
    shown: c.topics.filter(x => {
      if (query && !x.name.toLowerCase().includes(query)) return false;
      if (filter === "done") return x.score > 0;
      if (filter === "todo") return !x.score;
      return filter === "All" || x.difficulty === filter;
    }),
  })).filter(c => c.shown.length);
  const empty = cats.length === 0;

  const pad = (n: number) => (n < 10 ? "0" : "") + n;

  return (
    <PageShell className="pg-topics">
      <main className="wrap" style={{ paddingTop: 44, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 22 }}>
        <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 20, justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div className="eyebrow">DSA Curriculum</div>
            <h1 className="h tight" style={{ fontSize: "clamp(40px,5vw,68px)", fontWeight: 800, lineHeight: 1.02 }}>All <span className="grad">Topics</span></h1>
            <p className="mut" style={{ margin: "8px 0 0" }}><span className="count">{DONE}</span> of <span className="count">{TOTAL}</span> topics completed</p>
          </div>
          <div className="card" data-reveal="scale" style={{ padding: "14px 20px", display: "flex", alignItems: "center", gap: 14 }}>
            <svg role="img" aria-label={`Progress ring: ${PCT}% complete`} width="56" height="56" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r="23" fill="none" strokeWidth="6" style={{ stroke: "var(--line)" }} />
              <circle className="tp-ring" cx="28" cy="28" r="23" fill="none" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" pathLength="1"
                transform="rotate(-90 28 28)" style={{ "--p": String(PCT / 100) } as React.CSSProperties} />
              <text x="28" y="32" textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: "var(--tx)" }}>{PCT}%</text>
            </svg>
            <div>
              <div className="h mono count" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{DONE}/{TOTAL}</div>
              <div className="mono" style={{ fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--faint)", marginTop: 2 }}>Completed</div>
            </div>
          </div>
        </div>

        <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", "--d": ".08s" } as React.CSSProperties}>
          <label htmlFor="tq" className="sr-only">Search topics</label>
          <input id="tq" className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="Search topics..." style={{ flex: "1 1 260px", maxWidth: 360, minHeight: 40 }} />
          {FILTERS.map(n => {
            const on = n === filter;
            return (
              <button key={n} className="pill" aria-pressed={on} onClick={() => setFilter(n)}
                style={{ background: on ? FC[n] : "transparent", color: on ? "#060913" : "var(--tx)", borderColor: on ? FC[n] : "var(--bd2)" }}>
                {n}
              </button>
            );
          })}
        </div>

        {empty && (
          <div className="card" data-reveal="scale" style={{ padding: 48, textAlign: "center" }}>
            <p className="mut" style={{ margin: "0 0 12px" }}>
              {query ? `No topics found matching "${q}"` : "No topics match this filter"}
            </p>
            <button className="pill" onClick={() => { setQ(""); setFilter("All"); }}>Clear filters</button>
          </div>
        )}

        {cats.map((c, ci) => {
          const catDone = c.topics.filter(x => x.score > 0).length;
          return (
            <section key={c.category} data-reveal="fade">
              <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "8px 0 14px", minHeight: 32 }}>
                <span className="num" style={{ color: "var(--faint)" }}>{pad(ci + 1)}</span>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: c.color, flex: "none" }} />
                <h2 className="h tight" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1 }}>{c.category}</h2>
                <span className="badge count" style={{ background: "var(--well)", color: "var(--mut)", border: "1px solid var(--bd)" }}>{catDone}/{c.topics.length} done</span>
                <span className="hr" style={{ flex: 1 }} />
              </div>
              <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))" }}>
                {c.shown.map(topic => {
                  const key = `${c.category}/${topic.name}`;
                  const subs = SUBTOPICS[topic.name];
                  const isOpen = open === key;
                  const wide = isOpen && !!subs;
                  const done = topic.score > 0;
                  const [dc, dbg] = DC[topic.difficulty];
                  let n = 0;
                  return (
                    <div key={key} data-reveal className="card card-col lift tp-card" style={{ gridColumn: wide ? "1 / -1" : "auto", borderColor: isOpen ? "#f59e0b" : "var(--bd)" }}>
                      <button className="tp-head" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
                        <span className="h tp-title">{topic.name}</span>
                        <span className="badge" style={{ background: dbg, color: dc }}>{topic.difficulty}</span>
                      </button>

                      {done ? (
                        <div className="push tp-score">
                          <div className="mono count" style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                            <span style={{ color: "var(--gr)" }}>✓ Done · Score</span><span>{topic.score}%</span>
                          </div>
                          <div className="tp-bar"><i style={{ "--w": `${topic.score}%`, background: c.color } as React.CSSProperties} /></div>
                        </div>
                      ) : (
                        <div className="push tp-foot">
                          <span className="mut count">{subs ? `${subs.length} subtopics` : `${topic.problems.length} problems`}</span>
                          <Link href="/learn" style={{ fontWeight: 700, padding: "8px 0" }}>▶ Start</Link>
                        </div>
                      )}

                      {isOpen && subs && (
                        <>
                          <div className="tp-sub">
                            {groupSubtopics(subs).map(g => (
                              <div key={g.difficulty} className="tp-group">
                                <div className="mono tp-ghead" style={{ color: DC[g.difficulty][0] }}>
                                  <span>{g.difficulty}</span>
                                  <span className="count" style={{ color: "var(--faint)" }}>{g.items.length}</span>
                                </div>
                                <div className="tp-list">
                                  {g.items.map(sub => {
                                    n++;
                                    const idx = pad(n);
                                    const style = { "--i": n } as React.CSSProperties;
                                    return hasContent(sub.id) ? (
                                      <Link key={sub.id} data-reveal="fade" href={`/lesson/${sub.id}`} className="tp-row row-hover" style={style}>
                                        <span className="num">{idx}</span>
                                        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub.title}</span>
                                        <span className="tp-dot" title="Lesson content authored"><span className="sr-only">Lesson content authored</span></span>
                                      </Link>
                                    ) : (
                                      <div key={sub.id} data-reveal="fade" className="tp-row off" style={style}>
                                        <span className="num">{idx}</span>
                                        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub.title}</span>
                                        <span aria-hidden="true" />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                          <p className="mono" style={{ fontSize: 11, color: "var(--faint)", margin: "12px 0 0", letterSpacing: ".04em" }}>
                            {subs.length} subtopics · {subs.filter(s => hasContent(s.id)).length} with lessons · <span className="tp-dot" style={{ display: "inline-block", verticalAlign: "middle", marginRight: 4 }} /> lesson authored, click to open
                          </p>
                        </>
                      )}

                      {isOpen && !subs && (
                        <div className="tp-sub" style={{ gridTemplateColumns: "1fr" }}>
                          <div className="tp-group">
                            <div className="mono tp-ghead" style={{ color: "var(--mut)" }}>
                              <span>Problems</span><span style={{ color: "var(--faint)", letterSpacing: 0, textTransform: "none" }}>subtopics coming soon</span>
                            </div>
                            <div className="tp-list">
                              {topic.problems.map((p, i) => (
                                <Link key={p} data-reveal="fade" href="/learn" className="tp-prob row-hover" style={{ "--i": i + 1 } as React.CSSProperties}>
                                  <span className="num">{pad(i + 1)}</span>
                                  <span>{p}</span>
                                  <span className="mut" aria-hidden="true" style={{ justifySelf: "center" }}>↗</span>
                                </Link>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        <div className="card" data-reveal="scale" style={{ padding: 28, display: "flex", flexWrap: "wrap", gap: 18, justifyContent: "space-between", alignItems: "center", borderColor: "var(--bgold)", background: "var(--tgold)" }}>
          <div>
            <div className="h tight" style={{ fontSize: 24, fontWeight: 700 }}>Ready to level up?</div>
            <div className="mut">Your AI tutor is waiting. Pick a topic and start learning.</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link className="ghost" href="/visualizer">Visualize</Link>
            <Link className="btn" href="/learn">Start Learning ›</Link>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
