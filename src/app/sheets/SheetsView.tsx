"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { loadDsr, REWARD_TIERS } from "@/lib/dsr";
import type { SubtopicDifficulty } from "@/lib/subtopics";

export type SheetRow = { id: string; title: string; topic: string; difficulty: SubtopicDifficulty; hasLesson: boolean };

const DONE_KEY = "sheet-core-done-v1";
const DONE_EVENT = "sheet-core-change";

const DC: Record<SubtopicDifficulty, [string, string]> = {
  Easy: ["var(--gr)", "var(--tgr)"],
  Medium: ["var(--gt)", "var(--tgold)"],
  Hard: ["var(--rd)", "var(--tpk)"],
};

// ─── localStorage-backed stores (server snapshot = empty) ────────────────────
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(DONE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(DONE_EVENT, cb);
  };
}
const readDone = () => { try { return localStorage.getItem(DONE_KEY) ?? ""; } catch { return ""; } };
const readPoints = () => loadDsr().points;

function writeDone(ids: string[]) {
  try { localStorage.setItem(DONE_KEY, JSON.stringify(ids)); } catch {}
  window.dispatchEvent(new Event(DONE_EVENT));
}

// Sheets that unlock with DSR (the badge tier is not a sheet).
const LOCKED = REWARD_TIERS.filter(t => t.icon !== "medal");

type Filter = "All" | SubtopicDifficulty;

export default function SheetsView({ rows }: { rows: SheetRow[] }) {
  const [sheet, setSheet] = useState<"core" | number>("core");
  const [filter, setFilter] = useState<Filter>("All");
  const rawDone = useSyncExternalStore(subscribe, readDone, () => "");
  const points = useSyncExternalStore(subscribe, readPoints, () => 0);

  const done = useMemo(() => {
    try {
      const v: unknown = JSON.parse(rawDone || "[]");
      return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    } catch { return new Set<string>(); }
  }, [rawDone]);

  const solved = rows.filter(r => done.has(r.id)).length;
  const pct = rows.length ? Math.round((solved / rows.length) * 100) : 0;

  const tick = (id: string) => {
    const next = new Set(done);
    if (next.has(id)) next.delete(id); else next.add(id);
    writeDone([...next]);
  };

  const cards = [
    { key: "core" as const, n: "DSARunway Core Sheet", p: "Must-do problems across the curriculum", tag: "FREE", w: pct, meta: `${solved} / ${rows.length} solved`, tc: "var(--gr)", tbg: "var(--tgr)", c: "#34c98a" },
    ...LOCKED.map((t, i) => {
      const open = points >= t.at;
      return {
        key: i, n: t.title, p: t.desc, tag: open ? "UNLOCKED" : "LOCKED",
        w: Math.min(100, Math.round((points / t.at) * 100)), meta: `${Math.min(points, t.at)} / ${t.at} DSR`,
        tc: open ? "var(--gr)" : "var(--gt)", tbg: open ? "var(--tgr)" : "var(--tgold)", c: open ? "#34c98a" : "#f59e0b",
      };
    }),
  ];

  const tier = sheet === "core" ? null : LOCKED[sheet];
  const unlocked = tier ? points >= tier.at : false;
  const visible = rows.filter(r => filter === "All" || r.difficulty === filter);

  return (
    <PageShell className="pg-sheets">
      <main className="wrap" style={{ paddingTop: 44, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 22 }}>
        <div className="rise">
          <div className="eyebrow">Practice sheets</div>
          <h1 className="h" style={{ fontSize: "clamp(40px,5vw,68px)", fontWeight: 800 }}>DSA <span className="grad">Sheets</span></h1>
          <p className="mut" style={{ margin: "4px 0 0", maxWidth: "64ch" }}>Curated problem lists you tick off as you go. The core sheet is open to everyone; the rest unlock with DSR points.</p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
          <aside className="rise" style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 12, animationDelay: ".1s" }}>
            {cards.map(h => (
              <button
                key={h.key}
                className="card lift"
                aria-pressed={sheet === h.key}
                onClick={() => setSheet(h.key)}
                style={{ padding: "16px 18px", textAlign: "left", borderColor: sheet === h.key ? "#f59e0b" : "var(--bd)" }}
              >
                <span style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                  <span className="h" style={{ fontSize: 18, fontWeight: 600 }}>{h.n}</span>
                  <span className="mono" style={{ fontSize: 11, padding: "3px 10px", borderRadius: 99, background: h.tbg, color: h.tc }}>{h.tag}</span>
                </span>
                <span className="mut" style={{ display: "block", fontSize: 13, marginTop: 4 }}>{h.p}</span>
                <span style={{ display: "block", height: 6, borderRadius: 99, background: "var(--line)", marginTop: 12 }}>
                  <span style={{ display: "block", height: "100%", width: `${h.w}%`, borderRadius: 99, background: h.c }} />
                </span>
                <span className="mono mut" style={{ display: "block", fontSize: 12, marginTop: 6 }}>{h.meta}</span>
              </button>
            ))}
            <div className="card" style={{ padding: "16px 18px", background: "var(--tgold)", borderColor: "var(--bgold)" }}>
              <div className="mono" style={{ fontSize: 12, color: "var(--gt)" }}>YOUR BALANCE</div>
              <div className="h mono" style={{ fontSize: 34, fontWeight: 800 }}>{points} DSR</div>
              <div className="mut" style={{ fontSize: 13 }}>Daily visit +1 · Solve a problem +10 · Watch a lesson +10</div>
            </div>
          </aside>

          <section className="card rise" style={{ flex: "999 1 620px", padding: 0, overflow: "hidden", animationDelay: ".2s" }}>
            {sheet === "core" ? (
              <>
                <div style={{ padding: "18px 22px", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--bd)" }}>
                  <div>
                    <h2 className="h" style={{ fontSize: 24, fontWeight: 700 }}>DSARunway Core Sheet</h2>
                    <div className="mono mut" style={{ fontSize: 13 }}>{solved} / {rows.length} solved · sample rows from the curriculum</div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {(["All", "Easy", "Medium", "Hard"] as Filter[]).map(n => {
                      const on = n === filter;
                      return (
                        <button key={n} className="pill" aria-pressed={on} onClick={() => setFilter(n)} style={{ minHeight: 36, fontSize: 13, background: on ? "#f59e0b" : "transparent", color: on ? "#060913" : "var(--tx)", borderColor: on ? "#f59e0b" : "var(--bd2)" }}>{n}</button>
                      );
                    })}
                  </div>
                </div>
                <div style={{ height: 6, background: "var(--line)" }}>
                  <div className="sm" style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#f59e0b,#34c98a)" }} />
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", minWidth: 640, borderCollapse: "collapse", fontSize: 14 }}>
                    <thead>
                      <tr className="mono mut" style={{ textAlign: "left", fontSize: 11, letterSpacing: ".1em" }}>
                        <th style={{ padding: "12px 22px", fontWeight: 500, width: 56 }}>DONE</th>
                        <th style={{ padding: "12px 8px", fontWeight: 500 }}>PROBLEM</th>
                        <th style={{ padding: "12px 8px", fontWeight: 500 }}>TOPIC</th>
                        <th style={{ padding: "12px 8px", fontWeight: 500 }}>LEVEL</th>
                        <th style={{ padding: "12px 22px", fontWeight: 500, textAlign: "right" }}>OPEN</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map(r => {
                        const on = done.has(r.id);
                        const [dc, dbg] = DC[r.difficulty];
                        return (
                          <tr key={r.id} style={{ borderTop: "1px solid var(--line)", background: on ? "var(--tgr)" : "transparent" }}>
                            <td style={{ padding: "6px 22px" }}>
                              <input type="checkbox" id={`row-${r.id}`} checked={on} onChange={() => tick(r.id)} aria-label={`Mark ${r.title} as done`} style={{ width: 20, height: 20, accentColor: "#f59e0b" }} />
                            </td>
                            <td style={{ padding: "12px 8px", fontWeight: 600, textDecoration: on ? "line-through" : "none", color: on ? "var(--mut)" : "var(--tx)" }}>
                              <label htmlFor={`row-${r.id}`}>{r.title}</label>
                            </td>
                            <td className="mut" style={{ padding: "12px 8px" }}>{r.topic}</td>
                            <td style={{ padding: "12px 8px" }}>
                              <span className="mono" style={{ fontSize: 11, padding: "3px 10px", borderRadius: 99, background: dbg, color: dc }}>{r.difficulty}</span>
                            </td>
                            <td style={{ padding: "12px 22px", textAlign: "right", whiteSpace: "nowrap" }}>
                              {r.hasLesson ? (
                                <Link href={`/lesson/${r.id}`} style={{ padding: "10px 6px", fontWeight: 600 }}>Lesson</Link>
                              ) : (
                                <span title="Lesson not authored yet" style={{ padding: "10px 6px", fontWeight: 600, color: "var(--faint)" }}>Lesson</span>
                              )}
                              <Link href="/learn" style={{ padding: "10px 6px", fontWeight: 600 }}>Solve</Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : tier && (
              <div style={{ padding: "64px 28px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                <div style={{ width: 76, height: 76, borderRadius: "50%", background: unlocked ? "var(--tgr)" : "var(--tgold)", border: `1px solid ${unlocked ? "var(--bgr)" : "var(--bgold)"}`, display: "flex", alignItems: "center", justifyContent: "center", animation: unlocked ? "none" : "pulse 2.6s infinite" }}>
                  <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={unlocked ? "#34c98a" : "#f59e0b"} strokeWidth="2">
                    <path d={unlocked ? "M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.5-2" : "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"} />
                  </svg>
                </div>
                <h2 className="h" style={{ fontSize: 30, fontWeight: 700 }}>{tier.title}</h2>
                <p className="mut" style={{ margin: 0, maxWidth: "46ch" }}>{tier.desc}</p>
                {unlocked ? (
                  <p className="mono" style={{ margin: 0, fontSize: 13, color: "var(--gr)" }}>Unlocked with {points} DSR. This sheet&apos;s problems aren&apos;t published yet.</p>
                ) : (
                  <>
                    <div style={{ width: "100%", maxWidth: 420 }}>
                      <div style={{ height: 10, borderRadius: 99, background: "var(--line)" }}>
                        <div style={{ height: "100%", width: `${Math.max(3, Math.round((points / tier.at) * 100))}%`, borderRadius: 99, background: "#f59e0b", boxShadow: "0 0 16px #f59e0b" }} />
                      </div>
                      <div className="mono mut" style={{ fontSize: 13, marginTop: 8 }}>{points} / {tier.at} DSR · {tier.at - points} DSR to go</div>
                    </div>
                    <Link className="btn" href="/learn">Earn DSR: solve today&apos;s problem</Link>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </PageShell>
  );
}
