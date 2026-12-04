"use client";

import { useDashboard } from "./DashboardState";
import SampleTag from "./SampleTag";
import { achievements } from "./data";

/** The achievement cards. "Streak Keeper" follows the real streak; the rest is sample data. */
export default function Achievements() {
  const { streak } = useDashboard();
  const list = achievements(streak ?? 0);
  const earned = list.filter(a => a.earned).length;

  return (
    <section data-reveal>
      <div className="rule db-head" style={{ marginBottom: 16 }}>
        <div className="db-title"><h2 className="d db-h2">Achievements</h2><SampleTag what="Achievements" /></div>
        <span className="sign">{earned} / {list.length} earned</span>
      </div>
      <ul className="db-ach">
        {list.map(a => (
          <li key={a.title} data-earned={a.earned || undefined}>
            <div className="lab">{a.earned ? "✓ Earned" : "Not yet"}</div>
            <div className="d">{a.title}</div>
            <div className="mut" style={{ fontSize: 14, marginTop: 4 }}>{a.how}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
