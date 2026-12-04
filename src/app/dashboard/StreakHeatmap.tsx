"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useDashboard } from "./DashboardState";
import { buildHeatmap, dateFromIso } from "./heatmap";

/** Cell fills, least to most active. Amber here is a magnitude ramp over one hue. */
const LEVELS = ["var(--empty)", "rgba(245,158,11,.3)", "rgba(245,158,11,.55)", "rgba(245,158,11,.8)", "var(--amb)"];
const COL = 17; // 14px cell + 3px gap

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/**
 * "Learning streak": a year of core-sheet activity, with the current streak ringed.
 * A day is active when a problem on the core sheet was ticked on it.
 */
export default function StreakHeatmap() {
  const { heat12, todayIso, activity, streak } = useDashboard();
  const [mode, setMode] = useState("12m");

  const yearHeat = useMemo(
    () => (mode === "12m" || !todayIso || !activity ? null : buildHeatmap(dateFromIso(todayIso), activity, Number(mode))),
    [mode, todayIso, activity],
  );
  const heat = mode === "12m" ? heat12 : yearHeat;
  const thisYear = todayIso ? Number(todayIso.slice(0, 4)) : null;

  const now = streak ?? 0;
  const longest = heat12 ? Math.max(heat12.maxStreak, now) : now;
  const away = longest - now;
  const range = mode === "12m" ? "the last 12 months" : mode;

  return (
    <section data-reveal aria-busy={!heat}>
      <div className="rule db-head" style={{ alignItems: "center", gap: "10px 24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 14px" }}>
          <h2 className="d db-h2">Learning streak</h2>
          <span className="sign">{streak === null ? "—" : days(now)}</span>
        </div>
        <div className="m mut" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 18px", fontSize: 13 }}>
          <span>Total active days: <b style={{ color: "var(--ink)" }}>{heat ? heat.activeDays : "—"}</b></span>
          <span>Max streak: <b style={{ color: "var(--ink)" }}>{heat ? heat.maxStreak : "—"}</b></span>
          <label htmlFor="hm-range" className="sr-only">Heatmap date range</label>
          <select id="hm-range" className="db-select" value={mode} onChange={e => setMode(e.target.value)}>
            <option value="12m">Last 12 months</option>
            {thisYear !== null && [thisYear, thisYear - 1].map(y => <option key={y} value={String(y)}>{y}</option>)}
          </select>
        </div>
      </div>

      <div className="tb-scroll db-scroll" style={{ marginTop: 18 }}>
        {heat ? (
          <div
            role="img"
            aria-label={`Core sheet activity for ${range}: ${days(heat.activeDays)} active, longest run ${days(heat.maxStreak)}, current streak ${days(now)}.`}
            style={{ minWidth: Math.max(900, heat.weeks.length * COL) }}
          >
            <div className="m db-hm-months" aria-hidden="true">
              {heat.months.map(m => <span key={`${m.col}-${m.label}`} style={{ left: m.col * COL }}>{m.label}</span>)}
            </div>
            <div className="db-hm">
              {heat.weeks.map((week, w) => (
                <div key={w}>
                  {week.map((day, d) => day
                    ? <i key={d} title={day.tip} className={day.inStreak ? "db-hm-on" : undefined} style={{ background: LEVELS[day.level] }} />
                    : <i key={d} style={{ visibility: "hidden" }} />)}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div role="status" style={{ minWidth: 900 }}>
            <span className="sr-only">Loading activity</span>
            <div className="skel" aria-hidden="true" style={{ height: 132, maxWidth: 900 }} />
          </div>
        )}
      </div>

      <div className="mut db-hm-foot">
        <span>
          {streak === null ? " "
            : now === 0 ? <>No streak yet. Tick a problem on the <Link href="/sheets">core sheet</Link> today to start one.</>
            : away > 0 ? <>Keep going! You&apos;re {days(away)} away from your longest streak. A day counts when you tick a <Link href="/sheets">core sheet</Link> problem.</>
            : <>Keep going! This is your longest streak. A day counts when you tick a <Link href="/sheets">core sheet</Link> problem.</>}
        </span>
        <span className="m db-hm-key" aria-hidden="true">
          Less
          {LEVELS.map(c => <i key={c} style={{ background: c }} />)}
          More
          <i className="db-hm-on" style={{ background: "var(--empty)", marginLeft: 10 }} />
          current streak
        </span>
      </div>
    </section>
  );
}
