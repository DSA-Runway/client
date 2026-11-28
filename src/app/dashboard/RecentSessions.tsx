"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { backend, describeApiError, getStoredSessionId, type SavedSession } from "@/lib/api";

type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ok"; sessions: SavedSession[]; current: string | null };

const STATUS_STYLE: Record<string, { fg: string; bg: string }> = {
  ready: { fg: "var(--gr)", bg: "var(--tgr)" },
  generating: { fg: "var(--gt)", bg: "var(--tgold)" },
  created: { fg: "var(--cy)", bg: "var(--tcy)" },
};

function relativeTime(unixSeconds: number): string {
  const diff = Math.max(0, Date.now() / 1000 - unixSeconds);
  if (diff < 60) return "just now";
  const units: [number, string][] = [[31536000, "y"], [2592000, "mo"], [604800, "w"], [86400, "d"], [3600, "h"], [60, "m"]];
  for (const [secs, label] of units) if (diff >= secs) return `${Math.floor(diff / secs)}${label} ago`;
  return "just now";
}

const th: React.CSSProperties = { padding: "10px 8px", fontWeight: 500 };
const td: React.CSSProperties = { padding: "13px 8px" };

/** "Recent Sessions" card: the learner's saved visual lessons from the backend. Loads independently of the rest of the dashboard. */
export default function RecentSessions() {
  const [state, setState] = useState<Load>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const { sessions } = await backend.listSavedLessons();
      const rows = sessions
        .filter(s => s.topic)
        .sort((a, b) => b.last_accessed - a.last_accessed)
        .slice(0, 6);
      setState({ kind: "ok", sessions: rows, current: getStoredSessionId() });
    } catch (e) {
      setState({ kind: "error", message: describeApiError(e) });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <section className="card" style={{ flex: "999 1 560px" }} aria-busy={state.kind === "loading"}>
      <h2 className="ct" style={{ marginBottom: 12 }}>Recent Sessions</h2>

      {state.kind === "loading" && (
        <div aria-label="Loading saved lessons" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="dash-skel" style={{ height: 40, borderRadius: 10, animationDelay: `${i * 0.12}s` }} />
          ))}
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 14px", borderRadius: 10, border: "1px dashed var(--bd2)" }}>
          <span className="mut" style={{ fontSize: 14 }}>{state.message}</span>
          <button className="qa" onClick={() => void load()} style={{ minHeight: 40, padding: "0 16px", background: "transparent" }}>Retry</button>
        </div>
      )}

      {state.kind === "ok" && state.sessions.length === 0 && (
        <div style={{ padding: "28px 12px", textAlign: "center" }}>
          <p className="mut" style={{ margin: "0 0 14px" }}>No visual lessons yet</p>
          <Link className="btn" href="/lesson/visual">Generate your first lesson</Link>
        </div>
      )}

      {state.kind === "ok" && state.sessions.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: 560, borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr className="eyebrow" style={{ textAlign: "left", fontSize: 11 }}>
                <th style={th}>Topic</th>
                <th style={th}>Status</th>
                <th style={th}>Frames</th>
                <th style={th}>Last opened</th>
                <th style={{ ...th, textAlign: "right" }}><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {state.sessions.map(s => {
                const st = STATUS_STYLE[s.status] ?? { fg: "var(--mut)", bg: "var(--well)" };
                const isCurrent = s.session_id === state.current;
                const frames = s.total_frames > 0 ? `${Math.min(s.current_frame + 1, s.total_frames)}/${s.total_frames}` : "—";
                return (
                  <tr key={s.session_id} style={{ borderTop: "1px solid var(--line)" }}>
                    <td style={{ ...td, fontWeight: 600, maxWidth: 260 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span title={s.topic ?? ""} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.topic}</span>
                        {isCurrent && (
                          <span className="mono" style={{ flex: "none", fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 99, border: "1px solid var(--bgold)", color: "var(--gt)" }}>current</span>
                        )}
                      </div>
                    </td>
                    <td style={td}>
                      <span className="mono" style={{ fontSize: 11, padding: "3px 10px", borderRadius: 99, background: st.bg, color: st.fg }}>{s.status}</span>
                    </td>
                    <td className="mono" style={{ ...td, fontSize: 13 }}>{frames}</td>
                    <td className="mono mut" style={{ ...td, fontSize: 13 }} title={new Date(s.last_accessed * 1000).toLocaleString()}>{relativeTime(s.last_accessed)}</td>
                    <td style={{ ...td, textAlign: "right" }}>
                      <Link href={`/lesson/visual?session=${encodeURIComponent(s.session_id)}`} style={{ fontWeight: 700, fontSize: 13, padding: "10px 0" }}>Resume ›</Link>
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
