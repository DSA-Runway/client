"use client";

import Counter from "@/components/Counter";
import { TOPIC_COUNT } from "@/lib/curriculum";
import { useDashboard } from "./DashboardState";
import SampleTag from "./SampleTag";
import { AVG_SCORE, AVG_SCORE_GAIN, CURRENT_STREAK, TOPICS_DONE, TOPICS_PCT } from "./data";

/** The four headline numbers, drawn as a hairline grid rather than cards. */
export default function StatTiles() {
  const { dsr, visitAwarded, heat12 } = useDashboard();
  const points = dsr?.points ?? 0;
  const longest = heat12 ? Math.max(heat12.maxStreak, CURRENT_STREAK) : null;

  return (
    <section className="db-stats" aria-label="Your numbers">
      <div className="db-stat">
        <div className="lab">DSR points</div>
        {/* Five or more digits no longer fit the tile at full size */}
        <div className="d db-stat-n" data-long={points >= 10000 || undefined}>
          {dsr ? <Counter to={points} /> : <span className="mut" aria-label="Loading">—</span>}
        </div>
        <div className="m db-stat-f" style={{ color: "var(--grn)" }}>
          {dsr ? (visitAwarded ? "+1 daily visit" : "visit counted ✓") : " "}
        </div>
      </div>
      <div className="db-stat">
        <div className="lab db-stat-l">Day streak <SampleTag short what="Day streak" /></div>
        <div className="d db-stat-n"><Counter to={CURRENT_STREAK} /></div>
        <div className="m db-stat-f" style={{ color: "var(--grn)" }}>
          {longest === null ? " " : longest > CURRENT_STREAK ? `Best: ${longest} days` : "Personal best!"}
        </div>
      </div>
      <div className="db-stat">
        <div className="lab">Topics done</div>
        <div className="d db-stat-n"><Counter to={TOPICS_DONE} /><span className="mut" style={{ fontSize: 32 }}>/{TOPIC_COUNT}</span></div>
        <div className="m mut db-stat-f">{TOPICS_PCT}% complete</div>
      </div>
      <div className="db-stat">
        <div className="lab db-stat-l">Avg score <SampleTag short what="Average score" /></div>
        <div className="d db-stat-n"><Counter to={AVG_SCORE} />%</div>
        <div className="m db-stat-f" style={{ color: "var(--grn)" }}><span aria-hidden="true">↑</span><span className="sr-only">Up</span> {AVG_SCORE_GAIN}% this week</div>
      </div>
    </section>
  );
}
