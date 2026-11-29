"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { backend, describeApiError, getStoredSessionId, type SavedSession } from "@/lib/api";
import { useDashboard } from "./DashboardState";
import { dateFromIso } from "./heatmap";

type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ok"; sessions: SavedSession[]; current: string | null; at: number };

const ROWS = 6;

/** Green = ready to watch, amber = being generated now, blue = queued. */
const STATUS_TONE: Record<string, { fg: string; bg: string }> = {
  ready: { fg: "var(--grn)", bg: "var(--grns)" },
  generating: { fg: "var(--ambt)", bg: "var(--ambs)" },
  created: { fg: "var(--blu)", bg: "var(--blus)" },
};
const NEUTRAL_TONE = { fg: "var(--mut)", bg: "var(--sf2)" };

function relativeTime(unixSeconds: number, nowMs: number): string {
  const diff = Math.max(0, nowMs / 1000 - unixSeconds);
  const units: [number, string][] = [[31536000, "y"], [2592000, "mo"], [604800, "w"], [86400, "d"], [3600, "h"], [60, "m"]];
  for (const [secs, label] of units) if (diff >= secs) return `${Math.floor(diff / secs)}${label} ago`;
  return "just now";
}

/**
 * "Recent sessions": the learner's saved visual lessons from the backend. Loads
 * on its own, so a sleeping backend never holds up the rest of the dashboard.
 * The header's date shows the list as of that day.
 */
export default function RecentSessions() {
  const { dateIso, todayIso, setDate } = useDashboard();
  const [state, setState] = useState<Load>({ kind: "loading" });
  // Only the latest request may write state (Retry while one is still in flight).
  const request = useRef(0);

  const load = useCallback(async () => {
    const mine = ++request.current;
    setState({ kind: "loading" });
    try {
      const { sessions } = await backend.listSavedLessons();
      if (mine !== request.current) return;
      const rows = sessions.filter(s => s.topic).sort((a, b) => b.last_accessed - a.last_accessed);
      setState({ kind: "ok", sessions: rows, current: getStoredSessionId(), at: Date.now() });
    } catch (e) {
      if (mine !== request.current) return;
      setState({ kind: "error", message: describeApiError(e) });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  // A past date keeps the lessons started on or before it; today (the default) keeps them all.
  const asOf = dateIso && todayIso && dateIso < todayIso ? dateFromIso(dateIso) : null;
  const cutoff = asOf ? new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate() + 1).getTime() / 1000 : Infinity;
  const asOfLabel = asOf?.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const all = state.kind === "ok" ? state.sessions : [];
  const matching = all.filter(s => (s.created_at || s.last_accessed) < cutoff);
  const rows = matching.slice(0, ROWS);
  /** There are saved lessons, but none as early as the chosen date. */
  const filteredOut = all.length > 0 && rows.length === 0;

  return (
    <section className="db-sessions" data-reveal aria-busy={state.kind === "loading"}>
      <div className="rule db-head">
        <h2 className="d db-h2">Recent sessions</h2>
        {state.kind === "ok" && <span className="lab">{asOf ? `${matching.length} of ${all.length} saved` : `${all.length} saved`}</span>}
      </div>

      {asOf && !filteredOut && (
        <p className="lab db-filter" role="status">
          <span>Started on or before {asOfLabel}</span>
          <button type="button" className="db-link" onClick={() => setDate(todayIso)}>Show all</button>
        </p>
      )}

      {state.kind === "loading" && (
        <div role="status">
          <span className="sr-only">Loading saved lessons</span>
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="db-skel-row" aria-hidden="true">
              <div className="skel" style={{ height: 14, width: `${45 + (i % 3) * 15}%`, animationDelay: `${i * 0.1}s` }} />
              <div className="skel" style={{ height: 22, width: 64, animationDelay: `${i * 0.1}s` }} />
            </div>
          ))}
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" className="db-note">
          <span className="mut">{state.message}</span>
          <button type="button" className="alt sm" onClick={() => void load()}>Retry</button>
        </div>
      )}

      {state.kind === "ok" && rows.length === 0 && (
        !filteredOut ? (
          <div className="db-note">
            <span className="mut">No visual lessons yet</span>
            <Link className="go sm" href="/lesson/visual">Generate your first lesson</Link>
          </div>
        ) : (
          <div className="db-note">
            <span className="mut">No lessons were started on or before {asOfLabel}.</span>
            <button type="button" className="alt sm" onClick={() => setDate(todayIso)}>Show all</button>
          </div>
        )
      )}

      {state.kind === "ok" && rows.length > 0 && (
        <div className="tb-scroll db-scroll">
          <table className="tb db-tb">
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col">Status</th>
                <th scope="col">Frames</th>
                <th scope="col">Last opened</th>
                <th scope="col" style={{ textAlign: "right" }}><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(s => {
                const tone = STATUS_TONE[s.status] ?? NEUTRAL_TONE;
                const frames = s.total_frames > 0 ? `${Math.min(s.current_frame + 1, s.total_frames)}/${s.total_frames}` : "—";
                return (
                  <tr key={s.session_id}>
                    <td style={{ fontWeight: 600 }}>
                      <span className="db-topic">
                        <span title={s.topic ?? ""}>{s.topic}</span>
                        {s.session_id === state.current && <span className="lab" style={{ color: "var(--ambt)" }}>current</span>}
                      </span>
                    </td>
                    <td className="m" style={{ fontSize: 13, fontWeight: 600 }}>
                      <span className="db-chip" style={{ background: tone.bg, color: tone.fg }}>{s.status}</span>
                    </td>
                    <td className="m" style={{ fontSize: 13 }}>{frames}</td>
                    <td className="m mut" style={{ fontSize: 13, whiteSpace: "nowrap" }} title={new Date(s.last_accessed * 1000).toLocaleString()}>
                      {relativeTime(s.last_accessed, state.at)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Link className="m db-resume" href={`/lesson/visual?session=${encodeURIComponent(s.session_id)}`} aria-label={`Resume ${s.topic}`}>
                        Resume <span aria-hidden="true">→</span>
                      </Link>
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
