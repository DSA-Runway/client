"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageShell, { type Blob } from "@/components/layout/PageShell";
import { useProfileName } from "@/lib/useProfileName";
import { awardDaily, localIso, REWARD_TIERS, type DsrState } from "@/lib/dsr";
import RecentSessions from "./RecentSessions";
import Counter from "@/components/Counter";
import { TOPIC_COUNT, doneCount } from "@/lib/curriculum";
import "./dashboard.css";

/* ─── Mock data (everything except DSR points, the date and the name) ─── */
const TOPICS = [
  { n: "Arrays", m: "Expert", p: 92, c: "var(--gr)" },
  { n: "Strings", m: "Advanced", p: 88, c: "var(--gr)" },
  { n: "Stacks", m: "Advanced", p: 83, c: "var(--gt)" },
  { n: "Linked Lists", m: "Advanced", p: 78, c: "var(--gt)" },
  { n: "Trees", m: "Learning", p: 45, c: "var(--cy)" },
  { n: "Graphs", m: "Beginner", p: 30, c: "var(--pk)" },
];

const ACHIEVEMENTS = ([
  ["First Steps", "Complete first session", true],
  ["Array Master", "90%+ in Arrays", true],
  ["Streak Keeper", "7-day streak", true],
  ["Graph Explorer", "Complete all Graph topics", false],
  ["DP Warrior", "Solve 10 DP problems", false],
  ["Speed Coder", "Solve in under 5 min", false],
] as const).map(([t, p, earned]) =>
  earned
    ? { t, p, st: "✓ EARNED", sc: "var(--gr)", tc: "var(--tx)", bs: "solid", bc: "var(--bgr)", bg: "var(--tgr)" }
    : { t, p, st: "NOT YET", sc: "var(--mut)", tc: "var(--mut2)", bs: "dashed", bc: "var(--bd2)", bg: "transparent" },
);

/** Design palette for the tier accents (theme-aware); falls back to the lib colour. */
const TIER_ACCENT: Record<number, string> = { 100: "#cd7f32", 250: "var(--vi)", 500: "#f59e0b", 1000: "var(--cy)" };

const CURRENT_STREAK = 12; // mock until sessions come from the backend

const BLOBS: Blob[] = [
  { color: "#f59e0b", size: 520, opacity: 0.2, style: { left: -200, top: -220 } },
  { color: "#6d4dff", size: 520, opacity: 0.2, style: { right: -200, top: 500 } },
];

const HEAT_LEVELS = ["var(--line)", "rgba(245,158,11,.3)", "rgba(245,158,11,.5)", "rgba(245,158,11,.75)", "#f59e0b"];

/* ─── Activity heatmap (GitHub-style) ─── */
const HEAT_WEEKS = 52;
type HeatDay = { label: string; level: number; inStreak: boolean };
function buildHeatmap(year?: number): { weeks: HeatDay[][]; monthLabels: { col: number; label: string }[]; activeDays: number; maxStreak: number } {
  const today = new Date();
  let rangeStart: Date, end: Date;
  if (year) {
    rangeStart = new Date(year, 0, 1);
    end = new Date(year, 11, 31);
    if (end > today) end = today;
  } else {
    end = today;
    rangeStart = new Date(today);
    rangeStart.setDate(today.getDate() - today.getDay() - (HEAT_WEEKS - 1) * 7);
  }
  const start = new Date(rangeStart);
  start.setDate(start.getDate() - start.getDay()); // align to Sunday
  const totalWeeks = Math.ceil(((end.getTime() - start.getTime()) / 86400000 + 1) / 7);

  const weeks: HeatDay[][] = [];
  const monthLabels: { col: number; label: string }[] = [];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let activeDays = 0, maxStreak = 0, run = 0;
  for (let w = 0; w < totalWeeks; w++) {
    const col: HeatDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      if (date > end || date < rangeStart) { col.push({ label: "", level: -1, inStreak: false }); continue; }
      if (d === 0 && date.getDate() <= 7) monthLabels.push({ col: w, label: MONTHS[date.getMonth()] });
      // deterministic placeholder activity — replaced by real session data from the backend
      const seed = (date.getDate() * 31 + (date.getMonth() + 1) * 17 + date.getFullYear()) % 12;
      let level = [0, 1, 0, 2, 3, 0, 1, 4, 2, 0, 1, 3][seed];
      const daysAgo = Math.floor((today.getTime() - date.getTime()) / 86400000);
      const inStreak = !year && daysAgo < 12 && daysAgo >= 0;
      if (inStreak && level === 0) level = 1 + (seed % 3);
      if (level > 0) { activeDays++; run++; maxStreak = Math.max(maxStreak, run); } else run = 0;
      col.push({ label: `${date.toDateString()}`, level, inStreak });
    }
    weeks.push(col);
  }
  return { weeks, monthLabels, activeDays, maxStreak };
}

const TOPICS_DONE = doneCount();
const TOPICS_PCT = Math.round((TOPICS_DONE / TOPIC_COUNT) * 100);

/** Marks a section whose numbers are illustrative until the backend supplies real progress. */
function Sample({ what = "This section" }: { what?: string }) {
  const note = `${what} shows sample data — illustrative only until your real progress syncs.`;
  return (
    <span className="badge" title={note} aria-label={note} role="img" style={{ height: 20, fontSize: 10, border: "1px dashed var(--bd2)", color: "var(--faint)", background: "transparent" }}>Sample data</span>
  );
}

const cssVar = (o: Record<string, string>) => o as React.CSSProperties;
const pad = (n: number) => (n < 10 ? "0" : "") + n;

export default function DashboardPage() {
  const { name: profileName } = useProfileName();
  const displayName = profileName || "there";

  const [dsr, setDsr] = useState<DsrState | null>(null);
  const [visitAwarded, setVisitAwarded] = useState(false);
  const [dateIso, setDateIso] = useState("");
  const [heat, setHeat] = useState<ReturnType<typeof buildHeatmap> | null>(null);
  const [heatMode, setHeatMode] = useState("12m");
  const [yearOptions, setYearOptions] = useState<number[]>([]);

  useEffect(() => {
    // deferred a tick: hydrates client-only data (localStorage, local date) after first paint
    const t = setTimeout(() => {
      const { state, awarded } = awardDaily("visit", 1, "Daily visit");
      setDsr(state);
      setVisitAwarded(awarded);
      const today = new Date();
      let iso = localIso(today);
      try { const stored = localStorage.getItem("dsr-dash-date"); if (stored) iso = stored; } catch {}
      setDateIso(iso);
      setYearOptions([today.getFullYear(), today.getFullYear() - 1]);
      setHeat(buildHeatmap());
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const changeDate = (iso: string) => {
    if (!iso) return;
    setDateIso(iso);
    try {
      if (iso === localIso(new Date())) localStorage.removeItem("dsr-dash-date");
      else localStorage.setItem("dsr-dash-date", iso);
    } catch {}
  };

  const changeHeatMode = (mode: string) => {
    setHeatMode(mode);
    setHeat(buildHeatmap(mode === "12m" ? undefined : Number(mode)));
  };

  const points = dsr?.points ?? 0;
  const maxStreak = Math.max(heat?.maxStreak ?? CURRENT_STREAK, CURRENT_STREAK);
  const streakMsg = maxStreak > CURRENT_STREAK
    ? `Keep going! You're ${maxStreak - CURRENT_STREAK} days away from your longest streak.`
    : "Keep going! Today matches your longest streak.";

  return (
    <PageShell className="pg-dashboard" blobs={BLOBS}>
      <main className="wrap" style={{ display: "flex", flexDirection: "column", gap: 18, paddingTop: 28, paddingBottom: 64, position: "relative" }}>

        {/* ─── Header ─── */}
        <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
          <div>
            <div className="eyebrow">Dashboard · {dateIso || "today"}</div>
            <h1 className="h tight" style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.1, marginTop: 6 }}>
              Welcome back, <span style={{ color: "#f59e0b" }}>{displayName}</span>
            </h1>
            <p className="mut" style={{ margin: "6px 0 0" }}>Continue your DSA journey — you&apos;re making great progress.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <label htmlFor="dash-date" className="mono" title="Change the dashboard date"
              style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 44, padding: "0 14px", borderRadius: 10, border: "1px solid var(--bd2)", fontSize: 13, color: "var(--mut2)", cursor: "pointer", background: "var(--glass)" }}>
              Date
              <input
                id="dash-date"
                type="date"
                value={dateIso}
                onChange={e => changeDate(e.target.value)}
                onClick={e => { try { e.currentTarget.showPicker?.(); } catch {} }}
                style={{ background: "transparent", border: 0, color: "var(--tx)", font: "inherit", cursor: "pointer" }}
              />
            </label>
            <Link className="btn" href="/learn">Resume Learning</Link>
          </div>
        </div>

        {/* ─── Stat tiles ─── */}
        <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
          <div className="card card-col lift stat" data-reveal style={{ borderColor: "var(--bgold)" }}>
            <div className="eyebrow">DSR Points</div>
            <div className="stat-n mono" style={{ color: "#f59e0b" }}>{dsr ? <Counter to={points} /> : <span style={{ color: "var(--faint)" }}>—</span>}</div>
            <div className="stat-f push" style={{ color: "var(--gr)" }}>{dsr ? (visitAwarded ? "+1 daily visit" : "visit counted ✓") : " "}</div>
          </div>
          <div className="card card-col lift stat" data-reveal>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><div className="eyebrow">Day Streak</div><Sample what="Day streak" /></div>
            <div className="stat-n mono"><Counter to={CURRENT_STREAK} /></div>
            <div className="stat-f push" style={{ color: "var(--gr)" }}>Personal best</div>
          </div>
          <div className="card card-col lift stat" data-reveal>
            <div className="eyebrow">Topics Done</div>
            <div className="stat-n mono"><Counter to={TOPICS_DONE} /><small className="mono">/{TOPIC_COUNT}</small></div>
            <div className="stat-f push mut">{TOPICS_PCT}% complete</div>
          </div>
          <div className="card card-col lift stat" data-reveal>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><div className="eyebrow">Avg Score</div><Sample what="Average score" /></div>
            <div className="stat-n mono"><Counter to={85} /><small className="mono">%</small></div>
            <div className="stat-f push" style={{ color: "var(--gr)" }}>↑ 6% this week</div>
          </div>
        </div>

        {/* ─── DSA Progress ─── */}
        <section className="card" data-reveal>
          <div className="sec-head">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><h2 className="ct">DSA Progress</h2><Sample what="Per-topic progress" /></div>
            <Link href="/topics" style={{ fontSize: 13, fontWeight: 600, padding: "6px 0" }}>View all ›</Link>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 14, marginBottom: 8 }}>
            <span style={{ fontWeight: 600 }}>Overall Progress</span><span className="mono count" style={{ color: "var(--gt)" }}>{TOPICS_PCT}%</span>
          </div>
          <div className="bar" style={{ height: 10 }}><div style={cssVar({ "--w": `${TOPICS_PCT}%`, background: "#f59e0b" })} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: "14px 40px", marginTop: 20 }}>
            {TOPICS.map((t, i) => (
              <div key={t.n}>
                <div style={{ display: "grid", gridTemplateColumns: "2ch 1fr auto auto", alignItems: "center", gap: 10, fontSize: 14, marginBottom: 8, minHeight: 24 }}>
                  <span className="num">{pad(i + 1)}</span>
                  <span style={{ fontWeight: 500 }}>{t.n}</span>
                  <span className="badge" style={{ border: "1px solid var(--bd2)", color: "var(--mut)", height: 22 }}>{t.m}</span>
                  <span className="mono count" style={{ color: t.c, minWidth: "4ch", textAlign: "right" }}>{t.p}%</span>
                </div>
                <div className="bar"><div style={cssVar({ "--w": `${t.p}%`, background: t.c, transitionDelay: `${0.25 + i * 0.08}s` })} /></div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── Charts ─── */}
        <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))" }}>
          <section className="card card-col" data-reveal>
            <div className="sec-head" style={{ marginBottom: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}><h2 className="ct">Monthly Learning Activity</h2><Sample what="Monthly activity" /></div><span className="mono mut" style={{ fontSize: 12 }}>Last 6 months</span>
            </div>
            <svg role="img" aria-label="Area chart of learning activity from October to March, ending at 72" viewBox="0 0 560 220" style={{ width: "100%", height: "auto", marginTop: "auto" }}>
              <g style={{ stroke: "var(--line)" }} strokeWidth="1"><path d="M30 20H550M30 70H550M30 120H550M30 170H550" /></g>
              <path className="chart-fill" d="M30 132 L77 105 L125 129 L172 78 L219 89 L266 49 L314 65 L361 36 L408 73 L455 57 L503 33 L550 62 L550 177 L30 177 Z" fill="#f59e0b" fillOpacity="0.14" />
              <path className="chart-line" pathLength="1" d="M30 132 L77 105 L125 129 L172 78 L219 89 L266 49 L314 65 L361 36 L408 73 L455 57 L503 33 L550 62" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              <circle className="chart-dot" cx="550" cy="62" r="5" style={{ fill: "var(--pan)" }} stroke="#f59e0b" strokeWidth="2.5" />
              <g style={{ fill: "var(--mut)" }} fontSize="12" fontFamily="var(--font-mono), monospace">
                <text x="30" y="204">Oct</text><text x="124" y="204">Nov</text><text x="219" y="204">Dec</text>
                <text x="314" y="204">Jan</text><text x="408" y="204">Feb</text><text x="518" y="204">Mar</text>
                <text x="2" y="24">100</text><text x="8" y="124">36</text>
              </g>
            </svg>
          </section>
          <section className="card card-col" data-reveal>
            <div className="sec-head" style={{ marginBottom: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}><h2 className="ct">Topic Distribution</h2><Sample what="Topic distribution" /></div><span className="mono mut" style={{ fontSize: 12 }}>By difficulty</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 28, alignItems: "center", margin: "auto 0", padding: "8px 0" }}>
              <svg role="img" aria-label="Donut chart: 18 easy, 22 medium, 10 hard, 50 problems in total" viewBox="0 0 160 160" style={{ width: 160, height: 160, flex: "none" }}>
                <g fill="none" strokeWidth="20" transform="rotate(-90 80 80)">
                  <circle className="donut" cx="80" cy="80" r="60" stroke="#4ade9a" strokeDashoffset="0" style={cssVar({ "--f": "135.7", "--d": ".1s" })} />
                  <circle className="donut" cx="80" cy="80" r="60" stroke="#f59e0b" strokeDashoffset="-135.7" style={cssVar({ "--f": "165.9", "--d": ".5s" })} />
                  <circle className="donut" cx="80" cy="80" r="60" stroke="#f87171" strokeDashoffset="-301.6" style={cssVar({ "--f": "75.4", "--d": ".9s" })} />
                </g>
                <text x="80" y="80" textAnchor="middle" style={{ fill: "var(--tx)" }} fontSize="28" fontWeight="700" fontFamily="var(--font-display), sans-serif">50</text>
                <text x="80" y="98" textAnchor="middle" style={{ fill: "var(--mut)" }} fontSize="11">problems</text>
              </svg>
              <div className="mono" style={{ flex: "1 1 160px", minWidth: 0 }}>
                {([["Easy", 18, "var(--gr)", "50%"], ["Medium", 22, "#f59e0b", "2px"], ["Hard", 10, "var(--rd)", "2px"]] as const).map(([l, n, c, r], i) => (
                  <div key={l} className="legend-row" style={{ borderBottom: i < 2 ? "1px solid var(--line)" : 0 }}>
                    <span style={{ width: 10, height: 10, borderRadius: r, background: c, transform: l === "Hard" ? "rotate(45deg)" : "none", justifySelf: "center" }} />
                    <span>{l}</span>
                    <span className="count" style={{ color: "var(--mut)" }}>{n} · {Math.round((n / 50) * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* ─── Sessions + sidebar ─── */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "stretch" }}>
          <RecentSessions />
          <aside className="stagger" style={{ flex: "1 1 320px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
            <section className="card" data-reveal>
              <div className="sec-head" style={{ marginBottom: 10 }}>
                <h2 className="ct">AI Recommends</h2><Sample what="AI recommendations" />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {[["Merge Sort", "Medium · 20 min"], ["Graph BFS", "Hard · 35 min"]].map(([t, m], i) => (
                  <Link key={t} href={`/lesson/visual?topic=${encodeURIComponent(t)}`} className="rec row-hover" style={{ background: "var(--well)", color: "var(--tx)" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}><span className="num">{pad(i + 1)}</span><span style={{ fontWeight: 600 }}>{t}</span></span>
                    <span className="mono mut" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{m}</span>
                  </Link>
                ))}
                {[["Dijkstra's Algorithm", "Locked · 45 min"], ["DP — Knapsack", "Locked · 40 min"]].map(([t, m], i) => (
                  <div key={t} aria-disabled="true" className="rec" style={{ border: "1px dashed var(--bd2)", color: "var(--mut)", cursor: "not-allowed" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}><span className="num">{pad(i + 3)}</span><span>{t}</span></span>
                    <span className="mono" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{m}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="card" data-reveal>
              <div className="sec-head" style={{ marginBottom: 10 }}><h2 className="ct">Quick Actions</h2></div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8 }}>
                <Link className="qa" href="/learn">Ask Tutor</Link>
                <Link className="qa" href="/visualizer">Visualize</Link>
                <Link className="qa" href="/topics">All Topics</Link>
                <Link className="qa" href="/dashboard">Progress</Link>
              </div>
            </section>
          </aside>
        </div>

        {/* ─── Achievements ─── */}
        <section className="card" data-reveal>
          <div className="sec-head">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><h2 className="ct">Achievements</h2><Sample what="Achievements" /></div>
            <span className="badge count" style={{ background: "var(--tgold)", color: "var(--gt)" }}>3 / 6 earned</span>
          </div>
          <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}>
            {ACHIEVEMENTS.map((a, i) => (
              <div key={a.t} data-reveal="scale" className="card-col tile" style={{ border: `1px ${a.bs} ${a.bc}`, background: a.bg }}>
                <div className="tile-head mono" style={{ fontSize: 11, color: a.sc }}>
                  <span>{a.st}</span>
                  {a.bs === "solid" ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gr)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" style={{ animationDelay: `${0.3 + i * 0.1}s` }} />
                    </svg>
                  ) : <span className="num">{pad(i + 1)}</span>}
                </div>
                <div style={{ fontWeight: 600, color: a.tc, lineHeight: 1.3 }}>{a.t}</div>
                <div className="mut push" style={{ fontSize: 13 }}>{a.p}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── DSR Rewards (real points) ─── */}
        <section className="card" data-reveal>
          <div className="sec-head" style={{ flexWrap: "wrap", marginBottom: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <h2 className="ct">DSR Rewards</h2>
              <span className="badge count" style={{ background: "#f59e0b", color: "#0a0f1e", fontWeight: 700 }}>{points.toLocaleString()} DSR</span>
            </div>
            <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 12 }}>
              <span className="tier-chip">Daily visit <b style={{ color: "var(--gt)" }}>+1</b></span>
              <span className="tier-chip">Solve a problem <b style={{ color: "var(--gt)" }}>+10</b></span>
              <span className="tier-chip">Watch a lesson <b style={{ color: "var(--gt)" }}>+10</b></span>
            </div>
          </div>
          <p className="mut" style={{ margin: "0 0 16px", fontSize: 14 }}>Earn DSR by showing up and practicing — spend streaks, unlock sheets.</p>
          <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 12 }}>
            {REWARD_TIERS.map((tier, i) => {
              const unlocked = points >= tier.at;
              const pct = Math.min(100, Math.max(2, Math.round((points / tier.at) * 100)));
              return (
                <div key={tier.at} data-reveal="scale" className="card-col tile" style={{ padding: 18, background: unlocked ? "var(--tgr)" : "var(--well)", borderTop: `3px solid ${TIER_ACCENT[tier.at] ?? tier.color}` }}>
                  <div className="tile-head mono" style={{ fontSize: 11, color: unlocked ? "var(--gr)" : "var(--mut)" }}>
                    <span>{unlocked ? "✓ UNLOCKED" : "LOCKED"}</span>
                    <span className="count" style={{ color: "var(--faint)" }}>{pad(i + 1)} · {tier.at} DSR</span>
                  </div>
                  <div style={{ fontWeight: 700, lineHeight: 1.3 }}>{tier.title}</div>
                  <div className="mut" style={{ fontSize: 13 }}>{tier.desc}</div>
                  <div className="push" style={{ paddingTop: 10 }}>
                    <div className="bar">
                      <div style={cssVar({ "--w": `${pct}%`, background: unlocked ? "var(--gr)" : "#f59e0b", transitionDelay: `${0.3 + i * 0.1}s` })} />
                    </div>
                    <div className="mono count" style={{ fontSize: 12, marginTop: 6, color: unlocked ? "var(--gr)" : "var(--mut)" }}>
                      {unlocked ? "Unlocked ✓" : `${points.toLocaleString()} / ${tier.at} DSR`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── Learning Streak heatmap ─── */}
        <section className="card" data-reveal>
          <div className="sec-head" style={{ flexWrap: "wrap", gap: "12px 24px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <h2 className="ct">Learning Streak</h2>
              <Sample what="Streak activity" />
              <span className="h mono count" style={{ fontSize: 22, fontWeight: 700, color: "#f59e0b", lineHeight: 1 }}>{CURRENT_STREAK} days</span>
            </div>
            <div className="mono mut" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 18px", fontSize: 13 }}>
              <span>Active days <b className="count" style={{ color: "var(--tx)" }}>{heat ? heat.activeDays : "—"}</b></span>
              <span>Max streak <b className="count" style={{ color: "var(--tx)" }}>{heat ? heat.maxStreak : "—"}</b></span>
              <label htmlFor="hm-range" className="sr-only">Heatmap date range</label>
              <select id="hm-range" value={heatMode} onChange={e => changeHeatMode(e.target.value)}
                style={{ height: 32, padding: "0 10px", borderRadius: 8, background: "var(--well)", border: "1px solid var(--bd2)", color: "var(--tx)", cursor: "pointer", fontSize: 12 }}>
                <option value="12m">Last 12 months</option>
                {yearOptions.map(y => <option key={y} value={String(y)}>{y}</option>)}
              </select>
            </div>
          </div>
          <div style={{ overflowX: "auto", marginTop: 4 }}>
            {heat ? (
              <div key={heatMode}>
                <div className="mono" aria-hidden="true" style={{ position: "relative", height: 16, minWidth: heat.weeks.length * 17, fontSize: 10, color: "var(--mut)" }}>
                  {heat.monthLabels.map(m => (
                    <span key={`${m.col}-${m.label}`} style={{ position: "absolute", left: m.col * 17 }}>{m.label}</span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 3, minWidth: 900 }}>
                  {heat.weeks.map((week, w) => (
                    <div key={w} className="hm-col">
                      {week.map((day, d) =>
                        day.level < 0 ? (
                          <div key={d} style={{ width: 14, height: 14 }} />
                        ) : (
                          <div key={d} className={day.inStreak ? "hm-cell streak" : "hm-cell"}
                            title={`${day.level === 0 ? "No" : day.level} ${day.level === 1 ? "activity" : "activities"} · ${day.label}${day.inStreak ? " · current streak" : ""}`}
                            style={cssVar({ "--d": `${Math.min(0.6, w * 0.012).toFixed(3)}s`, background: HEAT_LEVELS[day.level] })} />
                        ),
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div aria-hidden="true" style={{ display: "flex", gap: 3, minWidth: 900, marginTop: 16 }}>
                {Array.from({ length: HEAT_WEEKS }, (_, w) => (
                  <div key={w} className="hm-col">
                    {Array.from({ length: 7 }, (_, d) => <div key={d} className="skel" style={{ width: 14, height: 14, borderRadius: 3, animationDelay: `${w * 0.02}s` }} />)}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mut" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10, marginTop: 14, fontSize: 13 }}>
            <span>{streakMsg}</span>
            <span className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              Less
              {HEAT_LEVELS.map(c => <i key={c} style={{ width: 12, height: 12, borderRadius: 3, background: c }} />)}
              More
              <span style={{ marginLeft: 10, display: "inline-flex", alignItems: "center", gap: 5 }}><i className="hm-cell streak" style={{ width: 12, height: 12, opacity: 1, animation: "none", background: "var(--line)" }} /> current streak</span>
            </span>
          </div>
        </section>

      </main>
    </PageShell>
  );
}
