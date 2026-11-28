"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { loadDsr, REWARD_TIERS } from "@/lib/dsr";
import type { SubtopicDifficulty } from "@/lib/subtopics";
import "./sheets.css";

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
      <main className="wrap" style={{ paddingTop: 32, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 24 }}>
        <div data-reveal="up" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="eyebrow">Practice sheets</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center", justifyContent: "space-between" }}>
            <h1 className="h tight" style={{ fontSize: "clamp(36px,4.6vw,60px)", fontWeight: 800, lineHeight: 1.02 }}>DSA <span className="grad">Sheets</span></h1>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className="badge count" style={{ background: "var(--well)", color: "var(--mut2)" }}>{cards.length} sheets</span>
              <span className="badge count" style={{ background: "var(--tgr)", color: "var(--gr)" }}>{solved} / {rows.length} solved</span>
              <span className="badge count" style={{ background: "var(--tgold)", color: "var(--gt)" }}>{points} DSR</span>
            </div>
          </div>
          <p className="mut" style={{ maxWidth: "64ch" }}>Curated problem lists you tick off as you go. The core sheet is open to everyone; the rest unlock with DSR points.</p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
          <aside style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="grid-cards stagger" style={{ gridTemplateColumns: "1fr", gap: 12 }}>
              {cards.map((h, i) => (
                <button
                  key={h.key}
                  className="card card-col lift sheet-card"
                  data-reveal="up"
                  aria-pressed={sheet === h.key}
                  onClick={() => setSheet(h.key)}
                  style={{ padding: 16, textAlign: "left", borderColor: sheet === h.key ? "#f59e0b" : "var(--bd)", boxShadow: sheet === h.key ? "0 0 0 1px #f59e0b inset" : undefined }}
                >
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", height: 24 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <span className="num">{String(i + 1).padStart(2, "0")}</span>
                      <span className="h tight" style={{ fontSize: 17, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.n}</span>
                    </span>
                    <span className="badge" style={{ background: h.tbg, color: h.tc }}>{h.tag}</span>
                  </span>
                  <span className="mut" style={{ display: "block", fontSize: 13, marginTop: 6, paddingLeft: "calc(2ch + 10px)" }}>{h.p}</span>
                  <span className="push" style={{ display: "block", paddingTop: 14 }}>
                    <span style={{ display: "block", height: 4, borderRadius: 2, background: "var(--line)", overflow: "hidden" }}>
                      <span data-reveal="wipe" style={{ "--d": `${.2 + i * .08}s`, display: "block", height: "100%", width: `${h.w}%`, borderRadius: 2, background: h.c } as React.CSSProperties} />
                    </span>
                    <span className="mono mut count" style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 8 }}>
                      <span>{h.meta}</span><span>{h.w}%</span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <div className="card" data-reveal="up" style={{ "--d": ".32s", padding: 16, background: "var(--tgold)", borderColor: "var(--bgold)" } as React.CSSProperties}>
              <div className="lbl" style={{ color: "var(--gt)" }}>Your balance</div>
              <div className="h mono count" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1, marginTop: 4 }}>{points} <span style={{ fontSize: 14, fontWeight: 600, color: "var(--mut)" }}>DSR</span></div>
              <div className="mut" style={{ fontSize: 13, marginTop: 6 }}>Daily visit +1 · Solve a problem +10 · Watch a lesson +10</div>
            </div>
          </aside>

          <section className="card" data-reveal="up" style={{ "--d": ".12s", flex: "999 1 620px", padding: 0, overflow: "hidden" } as React.CSSProperties}>
            {sheet === "core" ? (
              <>
                <div style={{ padding: "16px 20px", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--bd)" }}>
                  <div style={{ minWidth: 0 }}>
                    <h2 className="h tight" style={{ fontSize: 22, fontWeight: 700 }}>DSARunway Core Sheet</h2>
                    <div className="mono mut count" style={{ fontSize: 12, marginTop: 2 }}>{solved} / {rows.length} solved · {visible.length} shown · sample rows from the curriculum</div>
                  </div>
                  <div role="group" aria-label="Filter by level" style={{ display: "flex", gap: 4, flexWrap: "nowrap", flex: "none" }}>
                    {(["All", "Easy", "Medium", "Hard"] as Filter[]).map(n => {
                      const on = n === filter;
                      const c = n === "All" ? rows.length : rows.filter(r => r.difficulty === n).length;
                      return (
                        <button key={n} className={`ctl${on ? " on" : ""}`} aria-pressed={on} onClick={() => setFilter(n)}>
                          {n} <span className="count" style={{ opacity: .65, fontSize: 11 }}>{c}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div role="progressbar" aria-label="Sheet progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ height: 4, background: "var(--line)", overflow: "hidden" }}>
                  <div className="sm" data-reveal="wipe" style={{ "--d": ".4s", height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#f59e0b,#34c98a)" } as React.CSSProperties} />
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table className="table sheet-table" style={{ minWidth: 680, fontSize: 14 }}>
                    <thead>
                      <tr>
                        <th style={{ width: 48 }}>#</th>
                        <th>Problem</th>
                        <th>Topic</th>
                        <th>Level</th>
                        <th style={{ width: 72, textAlign: "center" }}>Done</th>
                        <th style={{ textAlign: "right" }}>Open</th>
                      </tr>
                    </thead>
                    <tbody key={filter} className="stagger">
                      {visible.map((r, i) => {
                        const on = done.has(r.id);
                        const [dc, dbg] = DC[r.difficulty];
                        return (
                          <tr key={r.id} data-reveal="fade" className="row-hover" style={{ background: on ? "var(--tgr)" : undefined }}>
                            <td className="num">{String(i + 1).padStart(2, "0")}</td>
                            <td style={{ fontWeight: 600, textDecoration: on ? "line-through" : "none", color: on ? "var(--mut)" : "var(--tx)", transition: "color .25s" }}>
                              {r.hasLesson ? <Link href={`/lesson/${r.id}`} style={{ color: "inherit" }}>{r.title}</Link> : r.title}
                            </td>
                            <td className="mut" style={{ whiteSpace: "nowrap" }}>{r.topic}</td>
                            <td><span className="badge" style={{ background: dbg, color: dc }}>{r.difficulty}</span></td>
                            <td style={{ textAlign: "center" }}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={on}
                                aria-label={`Mark ${r.title} as done`}
                                onClick={() => tick(r.id)}
                                className="chk"
                                data-on={on || undefined}
                              >
                                <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                  {on && <path className="check-draw" d="M4 12.5l5 5L20 7" />}
                                </svg>
                              </button>
                            </td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                              {r.hasLesson ? (
                                <Link href={`/lesson/${r.id}`} className="ctl sm" style={{ color: "var(--gt)", marginRight: 6 }}>Lesson</Link>
                              ) : (
                                <span className="ctl sm" aria-disabled="true" title="Lesson not authored yet" style={{ color: "var(--faint)", borderStyle: "dashed", marginRight: 6 }}>Lesson</span>
                              )}
                              <Link href="/learn" className="ctl sm" style={{ color: "var(--tx)" }}>Solve</Link>
                            </td>
                          </tr>
                        );
                      })}
                      {visible.length === 0 && (
                        <tr><td colSpan={6} className="mut" style={{ textAlign: "center", padding: 32 }}>No {filter} problems in this sheet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : tier && (
              <div key={String(sheet)} className="rise" style={{ padding: "56px 28px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                <div style={{ width: 72, height: 72, borderRadius: 14, background: unlocked ? "var(--tgr)" : "var(--tgold)", border: `1px solid ${unlocked ? "var(--bgr)" : "var(--bgold)"}`, display: "flex", alignItems: "center", justifyContent: "center", animation: unlocked ? "none" : "pulse 2.6s infinite" }}>
                  <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={unlocked ? "#34c98a" : "#f59e0b"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path className="draw" pathLength="1" d={unlocked ? "M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.5-2" : "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"} />
                  </svg>
                </div>
                <span className="badge" style={{ background: unlocked ? "var(--tgr)" : "var(--tgold)", color: unlocked ? "var(--gr)" : "var(--gt)" }}>{unlocked ? "Unlocked" : `Unlocks at ${tier.at} DSR`}</span>
                <h2 className="h tight" style={{ fontSize: 28, fontWeight: 700 }}>{tier.title}</h2>
                <p className="mut" style={{ margin: 0, maxWidth: "46ch" }}>{tier.desc}</p>
                {unlocked ? (
                  <p className="mono" style={{ margin: 0, fontSize: 13, color: "var(--gr)" }}>Unlocked with {points} DSR. This sheet&apos;s problems aren&apos;t published yet.</p>
                ) : (
                  <>
                    <div style={{ width: "100%", maxWidth: 420 }}>
                      <div style={{ height: 6, borderRadius: 3, background: "var(--line)", overflow: "hidden" }}>
                        <div data-reveal="wipe" style={{ height: "100%", width: `${Math.max(2, Math.round((points / tier.at) * 100))}%`, borderRadius: 3, background: "#f59e0b" }} />
                      </div>
                      <div className="mono mut count" style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 8 }}>
                        <span>{points} / {tier.at} DSR</span><span>{tier.at - points} to go</span>
                      </div>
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
