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

const pad = (n: number) => (n < 10 ? "0" : "") + n;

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
    <section className="card" data-reveal style={{ flex: "999 1 560px" }} aria-busy={state.kind === "loading"}>
      <div className="sec-head">
        <h2 className="ct">Recent Sessions</h2>
        {state.kind === "ok" && <span className="mono count" style={{ fontSize: 12, color: "var(--faint)" }}>{state.sessions.length} saved</span>}
      </div>

      {state.kind === "loading" && (
        <div aria-label="Loading saved lessons" style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {[0, 1, 2, 3].map(i => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "2ch 1fr 80px 56px 72px 64px", alignItems: "center", gap: 10, height: 46, borderBottom: i < 3 ? "1px solid var(--line)" : 0, padding: "0 4px" }}>
              <span className="num">{pad(i + 1)}</span>
              <div className="skel" style={{ height: 12, width: `${55 + (i % 3) * 15}%`, animationDelay: `${i * 0.1}s` }} />
              <div className="skel" style={{ height: 20, width: 64, animationDelay: `${i * 0.1}s` }} />
              <div className="skel" style={{ height: 12, animationDelay: `${i * 0.1}s` }} />
              <div className="skel" style={{ height: 12, animationDelay: `${i * 0.1}s` }} />
              <div className="skel" style={{ height: 12, justifySelf: "end", width: 52, animationDelay: `${i * 0.1}s` }} />
            </div>
          ))}
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 14px", borderRadius: 10, border: "1px dashed var(--bd2)" }}>
          <span className="mut" style={{ fontSize: 14 }}>{state.message}</span>
          <button className="qa" onClick={() => void load()} style={{ minHeight: 40, padding: "0 16px" }}>Retry</button>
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
          <table className="table" style={{ minWidth: 560, fontSize: 14 }}>
            <thead>
              <tr>
                <th aria-label="Row" />
                <th>Topic</th>
                <th>Status</th>
                <th>Frames</th>
                <th>Last opened</th>
                <th><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="stagger">
              {state.sessions.map((s, i) => {
                const st = STATUS_STYLE[s.status] ?? { fg: "var(--mut)", bg: "var(--well)" };
                const isCurrent = s.session_id === state.current;
                const frames = s.total_frames > 0 ? `${Math.min(s.current_frame + 1, s.total_frames)}/${s.total_frames}` : "—";
                return (
                  <tr key={s.session_id} data-reveal="fade">
                    <td className="num">{pad(i + 1)}</td>
                    <td style={{ fontWeight: 600, maxWidth: 260 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span title={s.topic ?? ""} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.topic}</span>
                        {isCurrent && <span className="badge" style={{ height: 20, border: "1px solid var(--bgold)", color: "var(--gt)", fontSize: 10 }}>current</span>}
                      </div>
                    </td>
                    <td><span className="badge" style={{ background: st.bg, color: st.fg }}>{s.status}</span></td>
                    <td className="mono count" style={{ fontSize: 13 }}>{frames}</td>
                    <td className="mono mut" style={{ fontSize: 13 }} title={new Date(s.last_accessed * 1000).toLocaleString()}>{relativeTime(s.last_accessed)}</td>
                    <td>
                      <Link href={`/lesson/visual?session=${encodeURIComponent(s.session_id)}`} style={{ fontWeight: 700, fontSize: 13, padding: "8px 0", whiteSpace: "nowrap" }}>Resume ›</Link>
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
