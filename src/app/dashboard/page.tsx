import type { Metadata } from "next";
import Link from "next/link";
import AuthGate from "@/components/auth/AuthGate";
import PageHeader from "@/components/layout/PageHeader";
import { TOPIC_COUNT } from "@/lib/curriculum";
import { ActivityChart, DifficultyBar } from "./Charts";
import DashboardProvider from "./DashboardState";
import { DateControl, ProfileName } from "./HeaderControls";
import NextUp from "./NextUp";
import RecentSessions from "./RecentSessions";
import Rewards from "./Rewards";
import SampleTag from "./SampleTag";
import StatTiles from "./StatTiles";
import StreakHeatmap from "./StreakHeatmap";
import { ACHIEVEMENTS, PROGRESS, TOPICS_DONE, TOPICS_PCT } from "./data";
import "./dashboard.css";

export const metadata: Metadata = { title: "Dashboard" };

const QUICK_ACTIONS = [
  { href: "/learn", label: "Ask tutor" },
  { href: "/visualizer", label: "Visualize" },
  { href: "/topics", label: "All topics" },
  { href: "/sheets", label: "Sheets" },
];

const EARNED = ACHIEVEMENTS.filter(a => a.earned).length;

export default function DashboardPage() {
  return (
    <AuthGate page="Dashboard" what="your progress, streak and DSR points">
    <DashboardProvider>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Dashboard" }]}
        title={<>Welcome back, <ProfileName /></>}
        sub="Continue your DSA journey — you're making great progress!"
        actions={<>
          <DateControl />
          <Link className="go" href="/learn">Resume learning <span aria-hidden="true">→</span></Link>
        </>}
      />
      <main id="main" className="wrap db-main">

        <div className="in db-top" style={{ animationDelay: ".08s" }}>
          <NextUp />
          <StatTiles />
        </div>

        <section data-reveal>
          <div className="rule db-head" style={{ marginBottom: 8 }}>
            <div className="db-title">
              <h2 className="d db-h2">DSA progress</h2>
              <span className="lab">{TOPICS_DONE} of {TOPIC_COUNT} topics · {TOPICS_PCT}%</span>
              <SampleTag what="Per-topic progress" />
            </div>
            <Link className="m db-more" href="/topics">View all <span aria-hidden="true">→</span></Link>
          </div>
          <div className="db-progress">
            {PROGRESS.map((t, i) => (
              <div key={t.name}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
                  <span style={{ fontWeight: 600 }}>{t.name} <span className="lab" style={{ marginLeft: 8 }}>{t.level}</span></span>
                  <span className="m">{t.pct}%</span>
                </div>
                <div className="dash" aria-hidden="true"><i style={{ width: `${t.pct}%`, animationDelay: `${i * 0.06}s` }} /></div>
              </div>
            ))}
          </div>
        </section>

        <div className="db-charts">
          <ActivityChart />
          <DifficultyBar />
        </div>

        <div className="db-pair">
          <RecentSessions />
          <aside className="db-quick" data-reveal style={{ "--d": ".1s" } as React.CSSProperties} aria-labelledby="db-quick-h">
            <div className="rule db-head"><h2 id="db-quick-h" className="d db-h2">Quick actions</h2></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginTop: 14 }}>
              {QUICK_ACTIONS.map(a => <Link key={a.href} className="alt db-qa" href={a.href}>{a.label}</Link>)}
            </div>
          </aside>
        </div>

        <section data-reveal>
          <div className="rule db-head" style={{ marginBottom: 16 }}>
            <div className="db-title"><h2 className="d db-h2">Achievements</h2><SampleTag what="Achievements" /></div>
            <span className="sign">{EARNED} / {ACHIEVEMENTS.length} earned</span>
          </div>
          <ul className="db-ach">
            {ACHIEVEMENTS.map(a => (
              <li key={a.title} data-earned={a.earned || undefined}>
                <div className="lab">{a.earned ? "✓ Earned" : "Not yet"}</div>
                <div className="d">{a.title}</div>
                <div className="mut" style={{ fontSize: 14, marginTop: 4 }}>{a.how}</div>
              </li>
            ))}
          </ul>
        </section>

        <Rewards />
        <StreakHeatmap />

      </main>
    </DashboardProvider>
    </AuthGate>
  );
}
