"use client";

import { Fragment } from "react";
import { REWARD_TIERS } from "@/lib/dsr";
import { useDashboard } from "./DashboardState";

const TOP = Math.max(...REWARD_TIERS.map(t => t.at));
const EARN = [["Daily visit", 1], ["Solve a problem", 10], ["Watch a lesson", 10]] as const;

/** DSR rewards: the learner's real points on a runway of reward tiers. A night stage in both themes. */
export default function Rewards() {
  const { dsr } = useDashboard();
  const points = dsr?.points ?? null;
  const at = points === null ? 0 : Math.min(100, (points / TOP) * 100);
  // The "You" flag is centred on its stem, except near either end where it would be cut off.
  const flagShift = at < 8 ? "0" : at > 92 ? "-100%" : "-50%";
  const summary = points === null
    ? "Loading your DSR points."
    : `You have ${points.toLocaleString()} DSR. Rewards unlock at ${REWARD_TIERS.map(t => t.at.toLocaleString()).join(", ")} DSR.`;

  return (
    <section className="tar db-rewards" data-theme="dark" data-reveal aria-busy={points === null}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px 24px" }}>
        <div>
          <h2 className="d db-h2">DSR rewards</h2>
          <p className="mut" style={{ margin: "6px 0 0" }}>Earn DSR by showing up and practicing — spend streaks, unlock sheets.</p>
        </div>
        <div className="m db-earn">
          {EARN.map(([what, n]) => <span key={what}>{what} <b>+{n}</b></span>)}
        </div>
      </div>

      <div className="tb-scroll db-scroll" style={{ marginTop: 26 }}>
        <div className="db-track" role="img" aria-label={summary}>
          <div className="db-track-line" />
          {points !== null && (
            <>
              <div className="db-track-fill" style={{ width: `${at}%` }} />
              <div className="m db-track-you" style={{ left: `${at}%`, transform: `translateX(${flagShift})` }}>You · {points.toLocaleString()}</div>
              <div className="db-track-stem" style={{ left: `${at}%` }} />
            </>
          )}
          {REWARD_TIERS.map(t => {
            const x = (t.at / TOP) * 100;
            return (
              <Fragment key={t.at}>
                <div className="db-track-tick" style={{ left: `${x}%` }} />
                <div className="m db-track-at" style={{ left: `${x}%`, transform: `translateX(${x >= 100 ? "-100%" : "-50%"})` }}>{t.at}</div>
              </Fragment>
            );
          })}
        </div>
      </div>

      <ul className="db-tiers">
        {REWARD_TIERS.map(t => {
          const unlocked = points !== null && points >= t.at;
          return (
            <li key={t.at}>
              <div className="lab" style={unlocked ? { color: "#45d18f" } : undefined}>{unlocked ? "✓ Unlocked" : "Locked"} · {t.at} DSR</div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{t.title}</div>
              <div className="mut" style={{ fontSize: 14 }}>{t.desc}</div>
              <div className="m" style={{ fontSize: 13, marginTop: 6, color: unlocked ? "#45d18f" : "#f59e0b" }}>
                {points === null ? " " : unlocked ? "Unlocked" : `${(t.at - points).toLocaleString()} DSR to go`}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
