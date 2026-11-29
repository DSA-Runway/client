"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import { loadDsr, REWARD_TIERS } from "@/lib/dsr";
import type { SubtopicDifficulty } from "@/lib/subtopics";

export type SheetRow = { id: string; title: string; topic: string; difficulty: SubtopicDifficulty; hasLesson: boolean };

const DONE_KEY = "sheet-core-done-v1";
const DONE_EVENT = "sheet-core-change";

const PIP: Record<SubtopicDifficulty, string> = { Easy: "pE", Medium: "pM", Hard: "pH" };

// ─── localStorage-backed stores (server snapshot = empty) ────────────────────
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(DONE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(DONE_EVENT, cb);
  };
}

// The last list storage refused to take (private mode, quota): ticks still work for the visit.
let unsaved: string | null = null;
const readDone = () => {
  if (unsaved !== null) return unsaved;
  try { return localStorage.getItem(DONE_KEY) ?? ""; } catch { return ""; }
};
const readPoints = () => loadDsr().points;

function writeDone(ids: string[]) {
  const raw = JSON.stringify(ids);
  try { localStorage.setItem(DONE_KEY, raw); unsaved = null; } catch { unsaved = raw; }
  window.dispatchEvent(new Event(DONE_EVENT));
}

// Sheets that unlock with DSR (the badge tier is not a sheet).
const LOCKED = REWARD_TIERS.filter(t => t.icon !== "medal");

const FILTERS = ["All", "Easy", "Medium", "Hard"] as const;
type Filter = (typeof FILTERS)[number];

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
    { key: "core" as const, n: "DSARunway Core Sheet", p: "Must-do problems across the curriculum", tag: "Free", open: true, w: pct, meta: `${solved} / ${rows.length} solved` },
    ...LOCKED.map((t, i) => {
      const open = points >= t.at;
      return {
        key: i, n: t.title, p: t.desc, tag: open ? "Unlocked" : "Locked", open,
        w: Math.min(100, Math.round((points / t.at) * 100)), meta: `${Math.min(points, t.at)} / ${t.at} DSR`,
      };
    }),
  ];

  const tier = sheet === "core" ? null : LOCKED[sheet];
  const unlocked = tier ? points >= tier.at : false;
  const visible = rows.filter(r => filter === "All" || r.difficulty === filter);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Sheets" }]}
        title="DSA sheets"
        sub="Problem lists you tick off as you go. The core sheet is open to everyone; the rest unlock with DSR points."
        actions={
          <div className="sh-bal">
            <div className="lab">Your balance</div>
            <div className="d"><span className="count">{points}</span> DSR</div>
          </div>
        }
      />

      <main id="main" className="wrap" style={{ paddingTop: 36, paddingBottom: 80 }}>
        <div className="sh-cols">
          <aside className="in sh-side" aria-label="Sheets" style={{ animationDelay: ".08s" }}>
            {cards.map(h => (
              <button key={h.key} type="button" className="sh-pick" aria-pressed={sheet === h.key} aria-controls="sheet-panel" onClick={() => setSheet(h.key)}>
                <span className="sh-pick-top">
                  <span className="sh-pick-n">{h.n}</span>
                  <span className={`lab${h.open ? " sh-open-tag" : ""}`}>{h.tag}</span>
                </span>
                <span className="mut sh-pick-p">{h.p}</span>
                <span className="dash"><i style={{ width: `${h.w}%` }} /></span>
                <span className="m mut count sh-pick-meta"><span>{h.meta}</span><span>{h.w}%</span></span>
              </button>
            ))}
            <p className="mut sh-rules">Daily visit +1 · Solve a problem +10 · Watch a lesson +10</p>
          </aside>

          <section id="sheet-panel" className="in sh-main" aria-labelledby="sheet-title" style={{ animationDelay: ".16s" }}>
            {sheet === "core" ? (
              <>
                <div className="rule sh-head">
                  <div style={{ minWidth: 0 }}>
                    <h2 className="d" id="sheet-title">DSARunway core sheet</h2>
                    <p className="m mut count" role="status" aria-live="polite">{solved} / {rows.length} solved · {visible.length} shown · sample rows from the curriculum</p>
                  </div>
                  <div className="sh-filters" role="group" aria-label="Filter by level">
                    {FILTERS.map(n => (
                      <button key={n} type="button" className="seg" aria-pressed={n === filter} onClick={() => setFilter(n)}>
                        {n} <span className="m sh-cnt">{n === "All" ? rows.length : rows.filter(r => r.difficulty === n).length}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="dash sh-bar" role="progressbar" aria-label="Sheet progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                {/* Focusable so the keyboard can scroll the table sideways on a phone */}
                <div className="tb-scroll sh-scroll" role="region" aria-label="Core sheet problems" tabIndex={0}>
                  <table className="tb sh-table">
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: 60 }}>Done</th>
                        <th scope="col">Problem</th>
                        <th scope="col">Topic</th>
                        <th scope="col">Level</th>
                        <th scope="col" style={{ textAlign: "right" }}>Open</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map(r => {
                        const on = done.has(r.id);
                        return (
                          <tr key={r.id} data-done={on || undefined}>
                            <td className="sh-td-chk">
                              <label className="sh-chk">
                                <input type="checkbox" checked={on} onChange={() => tick(r.id)} />
                                <span className="sr-only">Mark {r.title} as done</span>
                              </label>
                            </td>
                            <th scope="row" className="sh-title">
                              {r.hasLesson ? <Link href={`/lesson/${r.id}`}>{r.title}</Link> : r.title}
                            </th>
                            <td className="mut">{r.topic}</td>
                            <td className="lab" style={{ whiteSpace: "nowrap" }}><i className={`pip ${PIP[r.difficulty]}`} />{r.difficulty}</td>
                            <td className="sh-open">
                              {r.hasLesson ? (
                                <Link href={`/lesson/${r.id}`} className="sh-lnk" aria-label={`Lesson: ${r.title}`}>Lesson</Link>
                              ) : (
                                <span className="sh-lnk sh-off" title="Lesson not written yet">Lesson<span className="sr-only"> not written yet</span></span>
                              )}
                              <Link href="/learn" className="sh-lnk" aria-label={`Solve ${r.title}`}>Solve</Link>
                            </td>
                          </tr>
                        );
                      })}
                      {visible.length === 0 && (
                        <tr><td colSpan={5} className="mut" style={{ textAlign: "center", padding: 32 }}>No {filter} problems in this sheet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : tier && (
              <div key={tier.title} className="tar in sh-lock" data-theme="dark">
                <span className={`sign${unlocked ? " sh-ok" : ""}`}>{unlocked ? "Unlocked" : `Locked · unlocks at ${tier.at} DSR`}</span>
                <h2 className="d" id="sheet-title">{tier.title}</h2>
                <p className="mut">{tier.desc}</p>
                {unlocked ? (
                  <p className="m sh-ok-note">Unlocked with {points} DSR. This sheet&apos;s problems aren&apos;t published yet.</p>
                ) : (
                  <>
                    <div className="sh-lock-prog">
                      <div className="dash" role="progressbar" aria-label={`DSR towards ${tier.title}`} aria-valuemin={0} aria-valuemax={tier.at} aria-valuenow={points}>
                        <i style={{ width: `${Math.max(3, Math.round((points / tier.at) * 100))}%` }} />
                      </div>
                      <div className="m mut count">{points} / {tier.at} DSR · {tier.at - points} DSR to go</div>
                    </div>
                    <Link className="go" href="/learn">Earn DSR: solve today&apos;s problem <span aria-hidden="true">→</span></Link>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
