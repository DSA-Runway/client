"use client";

import type { Studio } from "./useStudio";

type Props = Pick<Studio, "saved" | "savedErr" | "loadSaved" | "resume" | "deleteCurrent" | "sid" | "hasLesson" | "regen" | "loading" | "generating">;

const fmtOpened = (seconds: number) => {
  const d = new Date(seconds * 1000);
  return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} · ${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
};

/** "My lessons": the sessions the backend has saved for this learner (GET /user/sessions), with Resume. */
export default function LessonsList({ saved, savedErr, loadSaved, resume, deleteCurrent, sid, hasLesson, regen, loading, generating }: Props) {
  return (
    <section className="rule lp-sec" aria-labelledby="mine-h">
      <div className="lp-head">
        <h2 id="mine-h" className="d lp-h">
          My lessons{saved && saved.length > 0 && <span className="lab" style={{ marginLeft: 10, letterSpacing: 0 }}>{saved.length}</span>}
        </h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="alt sm" onClick={() => void loadSaved()}>Refresh</button>
          {sid && (hasLesson || regen) && <button type="button" className="alt sm st-danger" onClick={() => void deleteCurrent()}>Delete current</button>}
        </div>
      </div>

      {savedErr ? (
        <p className="mut" role="alert" style={{ margin: "12px 0 0" }}>{savedErr}</p>
      ) : saved === null ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }} aria-busy="true" aria-label="Loading your lessons">
          {[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 40 }} />)}
        </div>
      ) : saved.length === 0 ? (
        <p className="mut" style={{ margin: "12px 0 0" }}>No saved lessons yet. Generated lessons are kept here so you can come back to them.</p>
      ) : (
        <div className="tb-scroll st-saved" tabIndex={0} role="region" aria-labelledby="mine-h">
          <table className="tb">
            <thead>
              <tr><th scope="col">#</th><th scope="col">Topic</th><th scope="col">Status</th><th scope="col">Frames</th><th scope="col">Opened</th><th scope="col"><span className="sr-only">Action</span></th></tr>
            </thead>
            <tbody>
              {saved.map((s, i) => {
                const open = s.session_id === sid && hasLesson;
                const ready = s.status === "ready" || s.total_frames > 0;
                return (
                  <tr key={s.session_id}>
                    <td className="m mut">{i + 1}</td>
                    <td className="st-topic"><span title={s.topic ?? ""}>{s.topic}</span></td>
                    {/* amber = the one that is open, green = ready, blue = still waiting on the backend */}
                    <td><span className={`lp-tag ${open ? "amb" : ready ? "grn" : "blu"}`}>{open ? "open" : ready ? "ready" : s.status}</span></td>
                    <td className="m mut st-nowrap">{s.total_frames ? `${Math.min(s.current_frame + 1, s.total_frames)} / ${s.total_frames}` : "—"}</td>
                    <td className="m mut st-nowrap">{fmtOpened(s.last_accessed)}</td>
                    <td style={{ textAlign: "right" }}>
                      {open
                        ? <span className="lab st-nowrap" style={{ color: "var(--ambt)" }}>● open</span>
                        : <button type="button" className="alt sm" onClick={() => void resume(s.session_id)} disabled={!!loading || generating} aria-label={`Resume ${s.topic ?? "lesson"}`}>Resume</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
