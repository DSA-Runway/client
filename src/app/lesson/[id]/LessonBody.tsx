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
const pad2 = (n: number) => String(n + 1).padStart(2, "0");
const dstyle = (d: number) => ({ "--d": `${d}s` } as React.CSSProperties);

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
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [playing, setPlaying] = useState(false);
  const [lang, setLang] = useState<CodeLanguage>("python");
  const [ex, setEx] = useState(0);
  const [doubt, setDoubt] = useState("");
  const [chat, setChat] = useState<Msg[]>([
    { who: "TEACHER", text: "Step through the frames, then ask anything. Answers come from this lesson's authored notes and common doubts." },
  ]);
  const tm = useRef<ReturnType<typeof setInterval> | null>(null);
  const rewarded = useRef(false);
  const chatList = useRef<HTMLDivElement>(null);
  const chatSeeded = useRef(false);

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
  // Keep the newest message in view — scroll the list only, never the window
  // (scrollIntoView would yank the page to the aside on first paint).
  useEffect(() => {
    if (!chatSeeded.current) { chatSeeded.current = true; return; }
    const el = chatList.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat]);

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
    setDir(n >= f ? "next" : "prev");
    setFrame(n);
    reached(n);
  };

  const toggle = () => {
    if (playing) { stop(); return; }
    let cur = f >= count - 1 ? 0 : f;
    setDir("next");
    setFrame(cur);
    setPlaying(true);
    tm.current = setInterval(() => {
      cur += 1;
      if (cur >= count - 1) { stop(); setFrame(count - 1); reached(count - 1); }
      else setFrame(cur);
    }, FRAME_MS);
  };

  const pickApproach = (i: number) => { stop(); setAi(i); setDir("next"); setFrame(0); };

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

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        {count > 0 && (
          <section className="card" data-reveal="up" aria-label="Step-through player" style={{ ...dstyle(.16), flex: "999 1 620px", padding: 0, overflow: "hidden" }}>
            <div data-theme="dark" style={{ position: "relative", background: "radial-gradient(90% 110% at 50% 100%,#17214a,#05070f 70%)", padding: 16, overflowX: "auto", color: "var(--tx)" }}>
              <div className="mono count" style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12, color: "var(--mut)", height: 24, alignItems: "center" }}>
                <span><span style={{ color: "var(--gr)" }}>●</span> FRAME {pad2(f)} / {String(count).padStart(2, "0")} · {approach.name}</span>
                {complexity && <span>{complexity}</span>}
              </div>

              {sample ? (
                <div style={{ margin: "32px auto 6px", width: "fit-content", maxWidth: "100%" }}>
                  <div className="mono" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: sample.kind === "chain" ? 10 : 8 }}>
                    {sample.kind === "chain" && <span style={{ color: "var(--gt)", fontSize: 12 }}>HEAD →</span>}
                    {sample.values.map((v, k) => (
                      <div key={k} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                          <div
                            className="sm"
                            style={{
                              minWidth: 54, height: 54, padding: "0 8px", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
                              fontSize: 18, fontWeight: 600, border: "2px solid var(--cy)", background: "var(--well)", color: "var(--tx)",
                            }}
                          >
                            {v}
                          </div>
                          <span className="num" style={{ minWidth: 0 }}>{k}</span>
                        </div>
                        {sample.kind === "chain" && <span style={{ color: "var(--faint)", marginBottom: 18 }}>→</span>}
                      </div>
                    ))}
                    {sample.kind === "chain" && <span className="mut" style={{ marginBottom: 18 }}>null</span>}
                  </div>
                  <div className="lbl" style={{ textAlign: "center", marginTop: 8 }}>sample input · {sample.path}</div>
                </div>
              ) : (
                <div className="mono" style={{ display: "flex", justifyContent: "center", gap: 8, margin: "32px auto 6px", flexWrap: "wrap" }}>
                  {steps.map((_, k) => (
                    <span
                      key={k}
                      className="sm count"
                      style={{
                        width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600, fontSize: 13,
                        border: `1px solid ${k === f ? "#f59e0b" : k < f ? "#34c98a" : "var(--bd2)"}`,
                        background: k === f ? "#f59e0b" : "var(--well)", color: k === f ? "#060913" : "var(--tx)",
                        transform: k === f ? "translateY(-6px)" : "none",
                        boxShadow: k === f ? "0 10px 24px -10px rgba(245,158,11,.7)" : "none",
                      }}
                    >
                      {pad2(k)}
                    </span>
                  ))}
                </div>
              )}

              {/* The live region stays mounted; only the keyed child remounts, so the new frame is announced. */}
              <div aria-live="polite" style={{ maxWidth: "60ch", margin: "16px auto 0", textAlign: "center", fontSize: 16, minHeight: 50 }}>
                <div key={`${ai}-${f}`} className={`frame-fade from-${dir}`}>
                  <Md inline>{steps[f]}</Md>
                  {alignedHighlight && <div className="mut" style={{ fontSize: 13, marginTop: 8 }}><Md inline>{alignedHighlight}</Md></div>}
                </div>
              </div>
            </div>

            {/* Control bar — one 44px line */}
            <div style={{ padding: "12px 16px", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", borderTop: "1px solid var(--bd)" }}>
              <button className="ctl" onClick={() => go(f - 1)} disabled={f === 0}>◀ Prev</button>
              <button className="btn" onClick={toggle} style={{ minWidth: 112 }}>{playing ? "❚❚ Pause" : "▶ Play"}</button>
              <button className="ctl" onClick={() => go(f + 1)} disabled={f >= count - 1}>Next ▶</button>
              <div style={{ flex: "1 1 160px", height: 44, display: "flex", gap: 4, alignItems: "center", padding: "0 4px" }}>
                {steps.map((_, k) => (
                  <button key={k} onClick={() => go(k)} aria-label={`Go to frame ${k + 1}`} aria-current={k === f ? "step" : undefined} style={{ flex: 1, height: 24, padding: "10px 0", background: "none", border: 0 }}>
                    <span style={{ display: "block", height: 4, borderRadius: 2, background: k === f ? "#f59e0b" : k < f ? "var(--gr)" : "var(--bd2)", transition: "background .25s" }} />
                  </button>
                ))}
              </div>
              <button className="ctl" onClick={explain}>Explain this frame</button>
            </div>

            {approaches.length > 1 && (
              <div className="stagger" style={{ padding: "0 16px 12px", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <span className="lbl" data-reveal="fade" style={{ marginRight: 6 }}>Jump to approach</span>
                {approaches.map((a, i) => (
                  <button key={i} className={`ctl sm${i === ai ? " on" : ""}`} data-reveal="fade" aria-pressed={i === ai} onClick={() => pickApproach(i)}>
                    <span className="count" style={{ opacity: .7 }}>{pad2(i)}</span> {a.name}
                  </button>
                ))}
              </div>
            )}

            {/* Steps of the active approach, numbered */}
            <div style={{ padding: "12px 16px 16px", borderTop: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24, marginBottom: 4 }}>
                <span className="lbl">Steps · {approach.name}</span>
                <span className="lbl count">{count} steps</span>
              </div>
              <ol key={ai} className="steps stagger">
                {steps.map((st, k) => (
                  <li key={k} data-reveal="fade" className="row-hover" style={{ color: k === f ? "var(--tx)" : "var(--mut)" }}>
                    <button type="button" className="pick" onClick={() => go(k)} aria-current={k === f ? "step" : undefined} style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
                      <span className="num" style={{ color: k === f ? "var(--gt)" : undefined }}>{pad2(k)}</span>
                      <span style={{ fontSize: 14, minWidth: 0 }}><Md inline>{st}</Md></span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        <aside className="card" data-reveal="up" style={{ ...dstyle(.22), flex: "1 1 340px", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, height: 24 }}>
            <h2 className="h tight" style={{ fontSize: 20, fontWeight: 700 }}>Ask a doubt</h2>
            <span className="lbl" style={{ color: "var(--gr)" }}>● {count ? `frame ${pad2(f)}` : "this lesson"}</span>
          </div>
          <div className="hr" />
          <div ref={chatList} className="stagger" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 330, overflowY: "auto", paddingRight: 2 }}>
            {chat.map((m, i) => {
              const u = m.who === "YOU";
              return (
                <div key={i} data-reveal="up" style={{ alignSelf: u ? "flex-end" : "flex-start", maxWidth: "92%", padding: "10px 14px", borderRadius: 10, background: u ? "var(--tgold)" : "var(--well)", border: `1px solid ${u ? "var(--bgold)" : "var(--bd)"}`, fontSize: 14 }}>
                  <div className="mono" style={{ fontSize: 10, letterSpacing: ".1em", color: u ? "var(--gt)" : "var(--cy)", marginBottom: 2 }}>{m.who}</div>
                  {u ? m.text : <Md>{m.text}</Md>}
                  {m.href && <Link href={m.href} style={{ display: "inline-block", marginTop: 6, fontWeight: 600 }}>Ask the AI teacher in the visual studio →</Link>}
                </div>
              );
            })}
          </div>
          {doubts.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {doubts.slice(0, 3).map(d => (
                <button key={d.question} className="ctl sm" onClick={() => ask(d.question)} style={{ fontWeight: 500, height: "auto", minHeight: 32, padding: "6px 12px", whiteSpace: "normal", textAlign: "left" }}>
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
          <p className="lbl" style={{ margin: 0, textTransform: "none", letterSpacing: 0 }}>
            Answers come from {doubts.length} authored doubt{doubts.length === 1 ? "" : "s"} for this lesson.
          </p>
        </aside>
      </div>

      <section className="card" data-reveal="up" style={{ padding: 24, display: "flex", flexWrap: "wrap", gap: "20px 32px" }}>
        <article style={{ flex: "999 1 560px", minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Theory</div>
          {theory}
        </article>
        {(prereqs.length > 0 || related.length > 0) && (
          <div style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 18, alignSelf: "flex-start", position: "sticky", top: 96 }}>
            {prereqs.length > 0 && <RefList label="Before this" refs={prereqs} />}
            {related.length > 0 && <RefList label="Up next" refs={related} />}
          </div>
        )}
      </section>

      <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 24 }}>
        <section className="card card-col" data-reveal="up" style={{ padding: 24 }}>
          {intuition && (
            <>
              <div className="eyebrow">Intuition</div>
              <div style={{ margin: "8px 0 20px" }}>{intuition}</div>
            </>
          )}
          {approaches.length > 0 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24 }}>
                <div className="eyebrow">Approaches</div>
                <span className="lbl"><span style={{ color: "var(--gt)" }}>time</span> · <span style={{ color: "var(--vi)" }}>space</span></span>
              </div>
              <div style={{ margin: "8px 0 20px", overflowX: "auto" }}>
                <table className="table" style={{ fontSize: 14 }}>
                  <thead>
                    <tr><th>#</th><th>Approach</th><th>Time</th><th>Space</th></tr>
                  </thead>
                  <tbody>
                    {approaches.map((a, i) => {
                      const on = i === ai;
                      return (
                        <tr key={i} className="row-hover" aria-current={on ? "true" : undefined}>
                          <td className="num" style={{ color: on ? "var(--gt)" : undefined }}>{pad2(i)}</td>
                          <td style={{ minWidth: 200 }}>
                            <button className="pick" onClick={() => pickApproach(i)} aria-pressed={on}>
                              <b style={{ display: "block", color: on ? "var(--tx)" : undefined }}>{a.name}</b>
                              <span className="mut" style={{ fontSize: 13, display: "block" }}><Md inline>{a.idea}</Md></span>
                              {on && a.complexity?.note && <span className="mono mut" style={{ fontSize: 12, display: "block", marginTop: 4 }}>{a.complexity.note}</span>}
                            </button>
                          </td>
                          <td className="mono count" style={{ fontSize: 12, color: "var(--gt)", whiteSpace: "nowrap", verticalAlign: "top", paddingTop: 14 }}>{a.complexity?.time ?? "—"}</td>
                          <td className="mono count" style={{ fontSize: 12, color: "var(--vi)", whiteSpace: "nowrap", verticalAlign: "top", paddingTop: 14 }}>{a.complexity?.space ?? "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {example && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, height: 24 }}>
                <div className="eyebrow">Worked example</div>
                {examples.length > 1 && (
                  <div style={{ display: "flex", gap: 4 }}>
                    {examples.map((_, i) => (
                      <button key={i} className={`ctl sm count${i === ex ? " on" : ""}`} aria-pressed={i === ex} aria-label={`Example ${i + 1}`} onClick={() => setEx(i)} style={{ height: 24, minHeight: 24, padding: "0 8px", fontSize: 11 }}>{pad2(i)}</button>
                    ))}
                  </div>
                )}
              </div>
              <div key={ex} className="mono code-swap" style={{ fontSize: 13, marginTop: 8, padding: "12px 14px", borderRadius: 10, background: "var(--well)", border: "1px solid var(--line)", overflowWrap: "anywhere" }}>
                <div><span className="lbl" style={{ marginRight: 8 }}>in</span>{example.input}</div>
                <div><span className="lbl" style={{ marginRight: 8 }}>out</span>{example.output}</div>
                {example.walkthrough.length > 0 && (
                  <ol className="steps mut" style={{ marginTop: 10, borderTop: "1px solid var(--line)" }}>
                    {example.walkthrough.map((w, i) => <li key={i}><span className="num">{pad2(i)}</span><span style={{ minWidth: 0 }}><Md inline>{w}</Md></span></li>)}
                  </ol>
                )}
                {example.why && <div style={{ marginTop: 10, color: "var(--gt)" }}>Why this one: <Md inline>{example.why}</Md></div>}
              </div>
            </>
          )}
        </section>

        {approach && (
          <section className="card card-col" data-reveal="up" style={{ padding: 24, minWidth: 0 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 24 }}>
              <div className="eyebrow">Code</div>
              <div style={{ display: "flex", gap: 4 }}>
                {LANGUAGES.map(l => (
                  <button key={l} className={`ctl sm${l === lang ? " on" : ""}`} aria-pressed={l === lang} onClick={() => setLang(l)} style={{ height: 28, minHeight: 28, padding: "0 10px" }}>{LANGUAGE_LABELS[l]}</button>
                ))}
              </div>
            </div>
            <div className="lbl" style={{ marginTop: 10 }}>
              {approach.name}
              {sampleCode && sampleCode.language !== lang && ` · no ${LANGUAGE_LABELS[lang]} sample, showing ${LANGUAGE_LABELS[sampleCode.language]}`}
            </div>
            {sampleCode ? (
              <pre key={`${ai}-${sampleCode.language}`} data-theme="dark" className="mono code-swap" style={{ margin: "10px 0 0", padding: 16, borderRadius: 10, background: "#0a0e1d", color: "#d4d4d4", fontSize: 13, lineHeight: 1.7, whiteSpace: "pre", overflowX: "auto", border: "1px solid #27335f" }}>
                {sampleCode.code}
              </pre>
            ) : (
              <p className="mut" style={{ marginTop: 12 }}>No code authored for this approach.</p>
            )}
            {annotations.length > 0 && (
              <ul key={`${ai}-${sampleCode?.language}-notes`} className="steps mut code-swap" style={{ marginTop: 12, fontSize: 13 }}>
                {annotations.map(([line, note]) => (
                  <li key={line}><span className="num" style={{ color: "var(--gt)", minWidth: "4ch" }}>L{line}</span><span style={{ minWidth: 0 }}><Md inline>{note}</Md></span></li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="card card-col" data-reveal="up" style={{ padding: 24 }}>
          {content.edgeCases && content.edgeCases.length > 0 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24 }}>
                <div className="eyebrow">Edge cases</div>
                <span className="lbl count">{content.edgeCases.length}</span>
              </div>
              <ol className="steps mut" style={{ margin: "8px 0 20px", fontSize: 14 }}>
                {content.edgeCases.map((e, i) => <li key={i}><span className="num">{pad2(i)}</span><span style={{ minWidth: 0 }}><Md inline>{e}</Md></span></li>)}
              </ol>
            </>
          )}
          {content.pitfalls && content.pitfalls.length > 0 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24 }}>
                <div className="eyebrow">Pitfalls</div>
                <span className="lbl count">{content.pitfalls.length}</span>
              </div>
              <ol className="steps mut" style={{ margin: "8px 0 20px", fontSize: 14 }}>
                {content.pitfalls.map((p, i) => <li key={i}><span className="num">{pad2(i)}</span><span style={{ minWidth: 0 }}><Md inline>{p}</Md></span></li>)}
              </ol>
            </>
          )}
          {doubts.length > 0 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24 }}>
                <div className="eyebrow">Common doubts</div>
                <span className="lbl count">{doubts.length}</span>
              </div>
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
          <Link className="btn push" href="/learn" style={{ marginTop: 20, alignSelf: "flex-start" }}>Practice in the compiler</Link>
        </section>
      </div>
    </>
  );
}

function RefList({ label, refs }: { label: string; refs: LessonRef[] }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{label}<span className="count" style={{ color: "var(--faint)", marginLeft: 8 }}>{refs.length}</span></div>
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
