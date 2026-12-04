"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { nextOnPath, parseDone, PASS_SCORE, readDoneRaw, subscribeSheet, type PathStep } from "@/lib/sheet";
import SampleTag from "./SampleTag";
import { LOCKED, RECOMMENDED } from "./data";

const VERDICT: Record<PathStep["verdict"], string> = { new: "New topic", minor: "Minor revision", again: "Revise again" };

const problems = (n: number) => `${n} ${n === 1 ? "problem" : "problems"}`;

/** What the sheet score means for this topic, in a sentence. */
function about(step: PathStep) {
  const toPass = `${problems(step.toPass)} more to reach ${PASS_SCORE}% and move on`;
  if (step.verdict === "new") {
    return step.passed
      ? `You scored ${step.passed.score}% on ${step.passed.topic}, so the path moves to a new topic. ${problems(step.total)} on the core sheet.`
      : `Start here: ${problems(step.total)} on the core sheet.`;
  }
  return step.verdict === "minor"
    ? `${step.score}% on the core sheet: nearly there. A minor revision, then ${toPass}.`
    : `${step.score}% on the core sheet: go through the topic again, then ${toPass}.`;
}

/**
 * "Next on your path": the stage card. The topic and what to do with it come
 * from how much of the core sheet is covered (lib/sheet: PASS_SCORE or more on a
 * topic moves the path to a new one, less asks for a revision).
 */
export default function NextUp() {
  // null on the server and while hydrating: the ticks live in this browser.
  const raw = useSyncExternalStore<string | null>(subscribeSheet, readDoneRaw, () => null);
  const next = useMemo(() => (raw === null ? undefined : nextOnPath(parseDone(raw))), [raw]);
  const loading = next === undefined;

  return (
    <section className="tar db-next" aria-labelledby="db-next-h" aria-busy={loading}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 32px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ minWidth: 0 }}>
          <div className="lab" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, color: "var(--ambk)" }}>
            Next on your path {next && <span className="sign">{VERDICT[next.verdict]}</span>}
          </div>
          <h2 id="db-next-h" className="d db-next-h">{loading ? "…" : next ? next.topic : "Path complete"}</h2>
          <p className="mut" style={{ margin: "8px 0 0" }}>
            {loading ? " " : next ? about(next) : `Every topic on the core sheet is at ${PASS_SCORE}% or above. Revisit any of them from Topics.`}
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {next
            ? <Link className="go" href="/sheets">{next.verdict === "new" ? "Start" : "Revise"}</Link>
            : <Link className="go" href="/topics">Review topics</Link>}
          <Link className="alt" href={next ? `/lesson/visual?topic=${encodeURIComponent(next.topic)}` : "/lesson/visual"}>Watch a lesson</Link>
        </div>
      </div>

      {next && (
        <div>
          <div className="lab" style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
            <span>Core sheet score · {next.score}%</span>
            <span>{next.solved} of {problems(next.total)}</span>
          </div>
          <div className="dash" aria-hidden="true"><i style={{ width: `${next.score}%` }} /></div>
        </div>
      )}

      <div className="db-recs-wrap">
        <div className="lab" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 6 }}>
          AI recommends <SampleTag what="AI recommendations" />
        </div>
        <ul className="db-recs">
          {RECOMMENDED.map(r => (
            <li key={r.topic}>
              <Link href={`/lesson/visual?topic=${encodeURIComponent(r.topic)}`}>
                <b>{r.topic}</b><span className="m mut">{r.meta}</span>
              </Link>
            </li>
          ))}
          {LOCKED.map(r => (
            <li key={r.topic}>
              <div className="mut"><span>{r.topic}</span><span className="m">{r.meta}</span></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
