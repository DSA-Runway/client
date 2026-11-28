"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { awardDaily } from "@/lib/dsr";
import { codeFor, LANGUAGE_LABELS, LANGUAGES, type CodeLanguage, type SubtopicContent } from "@/content/types";
import Md from "./Md";
import { LESSON_DSR_EVENT, type LessonDsrDetail } from "./LessonHeader";

export type LessonRef = { id: string; title: string; linked: boolean };

type Msg = { who: string; text: string; href?: string };

const FRAME_MS = 1700;

// ─── Sample input → something drawable ───────────────────────────────────────
// sampleInput is free-form JSON per lesson. We only draw what is unambiguous:
// the first small list of primitives (or an "a -> b -> c" chain for linked lists).
type Sample = { kind: "cells" | "chain"; values: string[]; path: string };

const PREFERRED = ["array", "arr", "nums", "input", "a", "list", "values", "stack", "queue", "s", "str"];
const CHAIN = /^\s*[^\s>-]+(\s*->\s*[^\s>-]+)+\s*$/;

function isPrimList(v: unknown): v is (number | string)[] {
  return Array.isArray(v) && v.length >= 2 && v.length <= 14 &&
    v.every(x => typeof x === "number" || (typeof x === "string" && x.length <= 6));
}

function extractSample(json: string, preferChain: boolean): Sample | null {
  let root: unknown;
  try { root = JSON.parse(json); } catch { return null; }
  const queue: [unknown, string][] = [[root, ""]];
  let firstList: Sample | null = null;
  let firstChain: Sample | null = null;
  let seen = 0;
  while (queue.length && seen < 400) {
    const [node, path] = queue.shift()!;
    seen++;
    if (node && typeof node === "object" && !Array.isArray(node)) {
      const entries = Object.entries(node as Record<string, unknown>);
      entries.sort(([a], [b]) => {
        const ia = PREFERRED.indexOf(a), ib = PREFERRED.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      for (const [k, v] of entries) {
        const p = path ? `${path}.${k}` : k;
        if (!firstList && isPrimList(v)) firstList = { kind: "cells", values: v.map(String), path: p };
        if (!firstChain && typeof v === "string" && CHAIN.test(v)) {
          const values = v.split("->").map(x => x.trim()).filter(x => x && x !== "null");
          if (values.length >= 2 && values.length <= 12) firstChain = { kind: "chain", values, path: p };
        }
        if (v && typeof v === "object") queue.push([v, p]);
      }
    } else if (Array.isArray(node)) {
      if (!firstList && isPrimList(node)) firstList = { kind: "cells", values: node.map(String), path: path || "input" };
      node.slice(0, 6).forEach((v, i) => { if (v && typeof v === "object") queue.push([v, `${path}[${i}]`]); });
    }
    if (firstList && firstChain) break;
  }
  return preferChain ? firstChain ?? firstList : firstList ?? firstChain;
}

// ─── Doubt matching (authored commonDoubts only) ─────────────────────────────
const STOP = new Set("the a an and or of to in is it be why what how does do i if we you this that for on with not can when are was my me at by as from so then than there".split(" "));
const tokens = (s: string) => s.toLowerCase().replace(/[^a-z0-9+\-<>=\[\]\s]/g, " ").split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));

export default function LessonBody({
  content, prereqs, related, theory, intuition, studioHref,
}: {
  content: SubtopicContent;
  prereqs: LessonRef[];
  related: LessonRef[];
  studioHref: string;
  theory: ReactNode;
  intuition: ReactNode;
}) {
  const { approaches, examples, visualization: viz } = content;
  const doubts = useMemo(() => content.commonDoubts ?? [], [content.commonDoubts]);

  // Default to the optimal approach: the last one named "Optimal…", else the last one.
  const optimalIdx = useMemo(() => {
    for (let i = approaches.length - 1; i >= 0; i--) if (/^optimal/i.test(approaches[i].name)) return i;
    return approaches.length - 1;
  }, [approaches]);

  const [ai, setAi] = useState(Math.max(0, optimalIdx));
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lang, setLang] = useState<CodeLanguage>("python");
  const [ex, setEx] = useState(0);
  const [doubt, setDoubt] = useState("");
  const [chat, setChat] = useState<Msg[]>([
    { who: "TEACHER", text: "Step through the frames, then ask anything. Answers come from this lesson's authored notes and common doubts." },
  ]);
  const tm = useRef<ReturnType<typeof setInterval> | null>(null);
  const rewarded = useRef(false);
  const chatEnd = useRef<HTMLDivElement>(null);

  const approach = approaches[ai];
  const steps = approach?.steps ?? [];
  const count = steps.length;
  const f = Math.min(frame, Math.max(0, count - 1));
  const alignedHighlight = viz.highlights && viz.highlights.length === count ? viz.highlights[f] : null;
  const sample = useMemo(() => extractSample(viz.sampleInput, viz.kind === "linked-list"), [viz.sampleInput, viz.kind]);
  const complexity = approach?.complexity ? `${approach.complexity.time} · ${approach.complexity.space}` : null;

  const stop = () => {
    if (tm.current) clearInterval(tm.current);
    tm.current = null;
    setPlaying(false);
  };
  useEffect(() => () => { if (tm.current) clearInterval(tm.current); }, []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "nearest" }); }, [chat]);

  /** Reaching the last frame counts as watching the lesson (+10 DSR once a day). */
  const reached = (k: number) => {
    if (k < count - 1 || rewarded.current) return;
    rewarded.current = true;
    const { awarded } = awardDaily("lesson", 10, `Watched a lesson: ${content.title}`);
    window.dispatchEvent(new CustomEvent<LessonDsrDetail>(LESSON_DSR_EVENT, { detail: { awarded } }));
  };

  const go = (k: number) => {
    stop();
    const n = Math.max(0, Math.min(count - 1, k));
    setFrame(n);
    reached(n);
  };

  const toggle = () => {
    if (playing) { stop(); return; }
    let cur = f >= count - 1 ? 0 : f;
    setFrame(cur);
    setPlaying(true);
    tm.current = setInterval(() => {
      cur += 1;
      if (cur >= count - 1) { stop(); setFrame(count - 1); reached(count - 1); }
      else setFrame(cur);
    }, FRAME_MS);
  };

  const pickApproach = (i: number) => { stop(); setAi(i); setFrame(0); };

  const say = (...m: Msg[]) => setChat(c => [...c, ...m]);

  const explain = () => {
    if (!count) return;
    const extra = alignedHighlight ? ` On screen: ${alignedHighlight}` : "";
    say({ who: `EXPLAINER · FRAME ${f + 1}`, text: `${approach.name}, step ${f + 1} of ${count}: ${steps[f]}${extra}` });
  };

  const answer = (q: string): Msg => {
    const exact = doubts.find(d => d.question.trim().toLowerCase() === q.trim().toLowerCase());
    if (exact) return { who: "COMMON DOUBT", text: exact.answer };
    const qt = new Set(tokens(q));
    let best = -1, score = 0;
    doubts.forEach((d, i) => {
      const inQ = tokens(d.question).filter(t => qt.has(t)).length;
      const inA = new Set(tokens(d.answer).filter(t => qt.has(t))).size;
      const s = inQ * 2 + inA;
      if (inQ > 0 && s > score) { score = s; best = i; }
    });
    if (best >= 0 && score >= 2) return { who: `COMMON DOUBT · “${doubts[best].question}”`, text: doubts[best].answer };
    return {
      who: "NOT COVERED",
      text: `This lesson's notes don't answer that directly. Right now you're on frame ${f + 1}: ${steps[f] ?? content.summary}`,
      href: studioHref,
    };
  };

  const ask = (txt?: string) => {
    const t = (txt ?? doubt).trim();
    if (!t) return;
    setDoubt("");
    say({ who: "YOU", text: t }, answer(t));
  };

  const sampleCode = approach ? codeFor(approach, lang) : null;
  const annotations = sampleCode?.annotations ? Object.entries(sampleCode.annotations).sort((a, b) => +a[0] - +b[0]) : [];
  const example = examples[Math.min(ex, examples.length - 1)];

  const pill = (on: boolean) => ({
    background: on ? "#f59e0b" : "transparent", color: on ? "#060913" : "var(--tx)", borderColor: on ? "#f59e0b" : "var(--bd2)",
  });

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        {count > 0 && (
          <section className="card rise" aria-label="Step-through player" style={{ flex: "999 1 620px", padding: 0, overflow: "hidden", animationDelay: ".16s" }}>
            <div data-theme="dark" style={{ position: "relative", background: "radial-gradient(90% 110% at 50% 100%,#17214a,#05070f 70%)", padding: "22px 22px 26px", overflowX: "auto" }}>
              <div className="mono" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, fontSize: 12, color: "var(--mut)" }}>
                <span>● FRAME {f + 1} / {count} · {approach.name}</span>
                {complexity && <span>{complexity}</span>}
              </div>

              {sample ? (
                <div style={{ margin: "36px auto 6px", width: "fit-content", maxWidth: "100%" }}>
                  <div className="mono" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: sample.kind === "chain" ? 10 : 8 }}>
                    {sample.kind === "chain" && <span style={{ color: "var(--gt)", fontSize: 12 }}>HEAD →</span>}
                    {sample.values.map((v, k) => (
                      <div key={k} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                          <div
                            className="sm"
                            style={{
                              minWidth: 54, height: 54, padding: "0 8px", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
                              fontSize: 18, fontWeight: 600, border: "2px solid var(--cy)", background: "var(--well)", color: "var(--tx)",
                            }}
                          >
                            {v}
                          </div>
                          <span style={{ fontSize: 11, color: "var(--faint)" }}>{k}</span>
                        </div>
                        {sample.kind === "chain" && <span style={{ color: "var(--faint)", marginBottom: 18 }}>→</span>}
                      </div>
                    ))}
                    {sample.kind === "chain" && <span className="mut" style={{ marginBottom: 18 }}>null</span>}
                  </div>
                  <div className="mono" style={{ textAlign: "center", fontSize: 11, color: "var(--faint)", marginTop: 6 }}>sample input · {sample.path}</div>
                </div>
              ) : (
                <div className="mono" style={{ display: "flex", justifyContent: "center", gap: 8, margin: "36px auto 6px", flexWrap: "wrap" }}>
                  {steps.map((_, k) => (
                    <span
                      key={k}
                      className="sm"
                      style={{
                        width: 40, height: 40, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600,
                        border: `2px solid ${k === f ? "#f59e0b" : k < f ? "#34c98a" : "var(--bd2)"}`,
                        background: k === f ? "#f59e0b" : "var(--well)", color: k === f ? "#060913" : "var(--tx)",
                        transform: k === f ? "translateY(-8px) scale(1.1)" : "none",
                        boxShadow: k === f ? "0 0 30px rgba(245,158,11,.7)" : "none",
                      }}
                    >
                      {k + 1}
                    </span>
                  ))}
                </div>
              )}

              <div key={`${ai}-${f}`} className="frame-fade" aria-live="polite" style={{ maxWidth: "60ch", margin: "18px auto 0", textAlign: "center", fontSize: 16, minHeight: 50 }}>
                <Md inline>{steps[f]}</Md>
                {alignedHighlight && <div className="mut" style={{ fontSize: 13, marginTop: 8 }}><Md inline>{alignedHighlight}</Md></div>}
              </div>
            </div>

            <div style={{ padding: "14px 18px", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", borderTop: "1px solid var(--bd)" }}>
              <button className="pill" onClick={() => go(f - 1)} disabled={f === 0}>◀ Prev</button>
              <button className="btn" onClick={toggle} style={{ minHeight: 40 }}>{playing ? "❚❚ Pause" : "▶ Play"}</button>
              <button className="pill" onClick={() => go(f + 1)} disabled={f >= count - 1}>Next ▶</button>
              <div style={{ flex: "1 1 160px", display: "flex", gap: 6, alignItems: "center" }}>
                {steps.map((_, k) => (
                  <button key={k} onClick={() => go(k)} aria-label={`Go to frame ${k + 1}`} aria-current={k === f ? "step" : undefined} style={{ flex: 1, height: 24, padding: "9px 0", background: "none", border: 0 }}>
                    <span style={{ display: "block", height: 6, borderRadius: 99, background: k === f ? "#f59e0b" : k < f ? "var(--gr)" : "var(--bd2)" }} />
                  </button>
                ))}
              </div>
              <button className="pill" onClick={explain}>Explain this frame</button>
            </div>

            {approaches.length > 1 && (
              <div style={{ padding: "0 18px 16px", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <span className="mono mut" style={{ fontSize: 12 }}>JUMP TO APPROACH</span>
                {approaches.map((a, i) => (
                  <button key={i} className="pill" aria-pressed={i === ai} onClick={() => pickApproach(i)} style={{ minHeight: 36, fontSize: 13, ...pill(i === ai) }}>
                    {i + 1} · {a.name}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <aside className="card rise" style={{ flex: "1 1 340px", padding: 18, display: "flex", flexDirection: "column", gap: 12, animationDelay: ".24s" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <h2 className="h" style={{ fontSize: 20, fontWeight: 700 }}>Ask a doubt</h2>
            <span className="mono" style={{ fontSize: 11, color: "var(--gr)" }}>● grounded in {count ? `frame ${f + 1}` : "this lesson"}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 330, overflowY: "auto" }}>
            {chat.map((m, i) => {
              const u = m.who === "YOU";
              return (
                <div key={i} className="rise" style={{ alignSelf: u ? "flex-end" : "flex-start", maxWidth: "92%", padding: "10px 14px", borderRadius: 14, background: u ? "var(--tgold)" : "var(--well)", border: `1px solid ${u ? "var(--bgold)" : "var(--bd)"}`, fontSize: 14 }}>
                  <div className="mono" style={{ fontSize: 10, letterSpacing: ".1em", color: u ? "var(--gt)" : "var(--cy)" }}>{m.who}</div>
                  {u ? m.text : <Md>{m.text}</Md>}
                  {m.href && <Link href={m.href} style={{ display: "inline-block", marginTop: 6, fontWeight: 600 }}>Ask the AI teacher in the visual studio →</Link>}
                </div>
              );
            })}
            <div ref={chatEnd} />
          </div>
          {doubts.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {doubts.slice(0, 3).map(d => (
                <button key={d.question} onClick={() => ask(d.question)} style={{ minHeight: 36, padding: "6px 12px", borderRadius: 99, border: "1px solid var(--bd2)", background: "transparent", fontSize: 12, textAlign: "left" }}>
                  {d.question}
                </button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label htmlFor="doubt" className="sr-only">Your doubt</label>
            <input id="doubt" className="inp" value={doubt} onChange={e => setDoubt(e.target.value)} onKeyDown={e => { if (e.key === "Enter") ask(); }} placeholder={doubts[0]?.question ?? "Ask about this lesson"} />
            <button className="btn" onClick={() => ask()} style={{ padding: "0 16px" }}>Ask</button>
          </div>
          <p className="mut mono" style={{ fontSize: 11, margin: 0 }}>
            Answers come from {doubts.length} authored doubt{doubts.length === 1 ? "" : "s"} for this lesson.
          </p>
        </aside>
      </div>

      <section className="card" style={{ padding: 22, display: "flex", flexWrap: "wrap", gap: "20px 32px" }}>
        <article style={{ flex: "999 1 560px", minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Theory</div>
          {theory}
        </article>
        {(prereqs.length > 0 || related.length > 0) && (
          <div style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 18, alignSelf: "flex-start", position: "sticky", top: 96 }}>
            {prereqs.length > 0 && <RefList label="Before this" refs={prereqs} />}
            {related.length > 0 && <RefList label="Up next" refs={related} />}
          </div>
        )}
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 20 }}>
        <section className="card" style={{ padding: 22 }}>
          {intuition && (
            <>
              <div className="eyebrow">Intuition</div>
              <div style={{ margin: "8px 0 16px" }}>{intuition}</div>
            </>
          )}
          {approaches.length > 0 && (
            <>
              <div className="eyebrow">Approaches</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "8px 0 16px" }}>
                {approaches.map((a, i) => {
                  const on = i === ai;
                  return (
                    <button
                      key={i}
                      onClick={() => pickApproach(i)}
                      aria-pressed={on}
                      style={{ textAlign: "left", padding: "12px 14px", borderRadius: 12, background: on ? "var(--tgold)" : "var(--well)", border: `1px solid ${on ? "var(--bgold)" : "transparent"}` }}
                    >
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
                        <b>{i + 1} · {a.name}</b>
                        {a.complexity && <span className="mono" style={{ fontSize: 12, color: "var(--gt)" }}>{a.complexity.time} · {a.complexity.space}</span>}
                      </div>
                      <div className="mut" style={{ fontSize: 14 }}><Md inline>{a.idea}</Md></div>
                      {on && a.complexity?.note && <div className="mono mut" style={{ fontSize: 12, marginTop: 6 }}>{a.complexity.note}</div>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {example && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div className="eyebrow">Worked example</div>
                {examples.length > 1 && (
                  <div style={{ display: "flex", gap: 4 }}>
                    {examples.map((_, i) => (
                      <button key={i} className="pill" aria-pressed={i === ex} aria-label={`Example ${i + 1}`} onClick={() => setEx(i)} style={{ minHeight: 30, padding: "0 10px", fontSize: 12, ...pill(i === ex) }}>{i + 1}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mono" style={{ fontSize: 13, marginTop: 8, padding: "12px 14px", borderRadius: 12, background: "var(--well)", overflowWrap: "anywhere" }}>
                <div>Input: {example.input}</div>
                <div>Output: {example.output}</div>
                {example.walkthrough.length > 0 && (
                  <ol className="mut" style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                    {example.walkthrough.map((w, i) => <li key={i}><Md inline>{w}</Md></li>)}
                  </ol>
                )}
                {example.why && <div style={{ marginTop: 8, color: "var(--gt)" }}>Why this one: <Md inline>{example.why}</Md></div>}
              </div>
            </>
          )}
        </section>

        {approach && (
          <section className="card" style={{ padding: 22, minWidth: 0 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div className="eyebrow">Code</div>
              <div style={{ display: "flex", gap: 6 }}>
                {LANGUAGES.map(l => (
                  <button key={l} className="pill" aria-pressed={l === lang} onClick={() => setLang(l)} style={{ minHeight: 36, fontSize: 13, ...pill(l === lang) }}>{LANGUAGE_LABELS[l]}</button>
                ))}
              </div>
            </div>
            <div className="mono mut" style={{ fontSize: 12, marginTop: 8 }}>
              {approach.name}
              {sampleCode && sampleCode.language !== lang && ` · no ${LANGUAGE_LABELS[lang]} sample, showing ${LANGUAGE_LABELS[sampleCode.language]}`}
            </div>
            {sampleCode ? (
              <pre data-theme="dark" className="mono" style={{ margin: "12px 0 0", padding: 16, borderRadius: 12, background: "#0a0e1d", color: "#d4d4d4", fontSize: 13, lineHeight: 1.7, whiteSpace: "pre", overflowX: "auto", border: "1px solid #27335f" }}>
                {sampleCode.code}
              </pre>
            ) : (
              <p className="mut" style={{ marginTop: 12 }}>No code authored for this approach.</p>
            )}
            {annotations.length > 0 && (
              <ul className="mut" style={{ margin: "12px 0 0", paddingLeft: 0, listStyle: "none", fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                {annotations.map(([line, note]) => (
                  <li key={line}><span className="mono" style={{ color: "var(--gt)", marginRight: 8 }}>L{line}</span><Md inline>{note}</Md></li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="card" style={{ padding: 22 }}>
          {content.edgeCases && content.edgeCases.length > 0 && (
            <>
              <div className="eyebrow">Edge cases</div>
              <ul className="mut" style={{ margin: "8px 0 16px", paddingLeft: 18 }}>
                {content.edgeCases.map((e, i) => <li key={i}><Md inline>{e}</Md></li>)}
              </ul>
            </>
          )}
          {content.pitfalls && content.pitfalls.length > 0 && (
            <>
              <div className="eyebrow">Pitfalls</div>
              <ul className="mut" style={{ margin: "8px 0 16px", paddingLeft: 18 }}>
                {content.pitfalls.map((p, i) => <li key={i}><Md inline>{p}</Md></li>)}
              </ul>
            </>
          )}
          {doubts.length > 0 && (
            <>
              <div className="eyebrow">Common doubts</div>
              <div style={{ marginTop: 8 }}>
                {doubts.map((d, i) => (
                  <details key={d.question} className="doubt" open={i < 2}>
                    <summary>{d.question}</summary>
                    <Md>{d.answer}</Md>
                  </details>
                ))}
              </div>
            </>
          )}
          <Link className="btn" href="/learn" style={{ marginTop: 18 }}>Practice in the compiler</Link>
        </section>
      </div>
    </>
  );
}

function RefList({ label, refs }: { label: string; refs: LessonRef[] }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {refs.map(r =>
          r.linked ? (
            <Link key={r.id} href={`/lesson/${r.id}`} className="lesson-chip">{r.title}</Link>
          ) : (
            <span key={r.id} className="lesson-chip off" title="Lesson not authored yet">{r.title}</span>
          ),
        )}
      </div>
    </div>
  );
}
