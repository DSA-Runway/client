"use client";

import type { Studio } from "./useStudio";

const EXAMPLES = ["Binary search", "Dijkstra's algorithm", "BFS traversal on a graph", "Reversing a linked list", "Bubble sort", "Kadane's algorithm"];

export const fmtElapsed = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Props = Pick<Studio, "topic" | "setTopic" | "hasLesson" | "job" | "generating" | "elapsed" | "waking" | "loading" | "genError" | "lastTopic" | "regen" | "generate" | "cancel">;

/**
 * The "Generate a visual lesson" bar: the topic field, the job's 0 to 100%
 * progress (POST /generate, then GET /job/{id}), and the waiting, error and
 * expired-frames states around it.
 */
export default function GenerateBar({ topic, setTopic, hasLesson, job, generating, elapsed, waking, loading, genError, lastTopic, regen, generate, cancel }: Props) {
  const busy = generating || waking || !!loading;
  const regenTopic = regen?.topic;

  return (
    <>
      <form className="box lp-gen in" style={{ animationDelay: ".08s" }} onSubmit={e => { e.preventDefault(); if (!generating) void generate(topic); }}>
        <label htmlFor="gen" className="lab">Generate a visual lesson</label>
        <input
          id="gen"
          className="inp"
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="Any DSA topic or problem"
          disabled={generating}
          autoComplete="off"
        />
        {generating
          ? <button type="button" className="alt" onClick={cancel}>Cancel</button>
          : <button type="submit" className="go">{hasLesson ? "Generate new lesson" : "Generate lesson"}</button>}

        <div className="lp-gen-wide st-try">
          <span className="lab" id="try-h">Try</span>
          <div className="lp-segs" role="group" aria-labelledby="try-h">
            {EXAMPLES.map(x => (
              <button
                key={x}
                type="button"
                className="seg"
                disabled={generating}
                onClick={() => { const t = `Explain ${x} with a visual example`; setTopic(t); void generate(t); }}
              >
                {x}
              </button>
            ))}
          </div>
        </div>

        {/* One live region for every waiting state, mounted from the start so changes are announced. */}
        <div className="lp-gen-wide" role="status" aria-live="polite" hidden={!busy}>
          {busy && (
            <>
              <div className="lab st-job">
                <span style={{ color: "var(--ambt)" }}>
                  {!job && <span className="spin" aria-hidden="true" style={{ marginRight: 8 }} />}
                  {waking ? "Waking up the teacher. The free server sleeps when idle, so this can take about 30 seconds." : job ? job.message : `${loading}…`}
                </span>
                {job && <span>{fmtElapsed(elapsed)} · {job.pct}%</span>}
              </div>
              {job && (
                <>
                  <div className="dash" role="progressbar" aria-label="Generation progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={job.pct}>
                    <span className="st-bar" style={{ width: `${Math.max(2, job.pct)}%` }} />
                  </div>
                  <div className="lab" style={{ marginTop: 8 }}>Storyboard, then render the frames (with self-repair), then index the concepts. Usually 30 to 90 seconds.</div>
                </>
              )}
            </>
          )}
        </div>

        {genError && !generating && (
          <div role="alert" className="lp-gen-wide st-alert">
            <span style={{ flex: "1 1 240px" }}>{genError}</span>
            {lastTopic && <button type="button" className="alt sm" onClick={() => void generate(lastTopic)}>Retry</button>}
          </div>
        )}
      </form>

      {regen && (
        <div role="status" className="box st-regen lp-swap">
          <span style={{ flex: "1 1 280px" }}>
            <b>Frames expired.</b>{" "}
            <span className="mut">The saved lesson{regen.topic ? ` “${regen.topic}”` : ""} is still listed, but its frames are gone. Regenerate to continue.</span>
          </span>
          {regenTopic && <button type="button" className="go sm" onClick={() => void generate(regenTopic)} disabled={generating}>Regenerate</button>}
        </div>
      )}
    </>
  );
}
