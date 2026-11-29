import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import Counter from "@/components/Counter";
import Film, { type FilmName } from "@/components/media/Film";
import AgentRouter from "@/components/landing/AgentRouter";
import FeatureTiles from "@/components/landing/FeatureTiles";
import LiveSearch from "@/components/landing/LiveSearch";
import { CURRICULUM, LESSON_COUNT, TOPIC_COUNT, TOPIC_NAMES, categoryLessonCount } from "@/lib/curriculum";
import "./landing.css";

export const metadata: Metadata = {
  title: { absolute: "DSARunway — Your Smart DSA Learning Companion" },
  description: `Practice DSA with an AI tutor that teaches like a mentor: Socratic questioning, live visualizations, an in-browser compiler and ${LESSON_COUNT} authored lessons across ${TOPIC_COUNT} topics.`,
};

/* Every number and list on this page comes from the curriculum (src/lib/curriculum.ts). */

const AGENT_COUNT = 5;
const LANGUAGES = ["C++", "Python", "Java", "JavaScript"];

const STATS = [
  { n: AGENT_COUNT, label: "Specialized AI agents" },
  { n: TOPIC_COUNT, label: "DSA topics covered" },
  { n: LESSON_COUNT, label: "Lessons authored" },
  { n: LANGUAGES.length, label: "Compiler languages" },
];

const BOARD = CURRICULUM.map(c => ({
  gate: c.gate,
  category: c.category,
  topics: c.topics.map(t => t.name).join(" · "),
  lessons: categoryLessonCount(c),
}));

const TICKER = [
  ...BOARD.map(r => `Gate ${r.gate} · ${r.category}${r.lessons ? ` · ${r.lessons} lesson${r.lessons === 1 ? "" : "s"}` : ""}`),
  LANGUAGES.join(" · "),
  `${AGENT_COUNT} AI agents on duty`,
];

/* The marquee: the whole topic list, split over two rows that run in opposite directions. */
const PILLS_A = TOPIC_NAMES.slice(0, Math.ceil(TOPIC_NAMES.length / 2));
const PILLS_B = TOPIC_NAMES.slice(PILLS_A.length);

/* "Watch it run": the binary search film opens its authored lesson, the others the visualizer. */
const FILMS: { film: FilmName; title: string; cost: string; href: string; label: string }[] = [
  { film: "binary-search", title: "Binary search", cost: "O(log n) · O(1)", href: "/lesson/search-x-in-sorted-array", label: "Binary search animation: low, mid and high markers close in on the target" },
  { film: "bubble-sort", title: "Bubble sort", cost: "O(n²) · O(1)", href: "/visualizer?structure=sort&algo=bubble", label: "Bubble sort animation: bars compare and swap until sorted" },
  { film: "graph-bfs", title: "Graph BFS", cost: "O(V + E)", href: "/visualizer?structure=graph&algo=bfs", label: "Breadth-first search animation: nodes A to G visited level by level" },
  { film: "linked-list-reverse", title: "Reverse a linked list", cost: "O(n) · O(1)", href: "/visualizer?structure=list", label: "Linked list reversal animation: one pointer flips per step" },
];

const delay = (s: number) => ({ "--d": `${s}s` } as CSSProperties);
const Arrow = () => <span aria-hidden="true">→</span>;

/**
 * A strip that scrolls for ever: the items three times over, moved left by one
 * third. Only the first copy is exposed to screen readers.
 */
function Loop({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  return (
    <div className={`ld-loop ${className}`}>
      <ul aria-label={label}>{children}</ul>
      <ul aria-hidden="true">{children}</ul>
      <ul aria-hidden="true">{children}</ul>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main id="main">
      {/* ── Hero: starts at the very top, under the floating navbar ── */}
      <section data-theme="dark" className="ld-hero">
        <Film name="takeoff" eager className="ld-hero-film" />
        <div aria-hidden="true" className="ld-hero-scrim" />
        <div className="wrap undernav" style={{ position: "relative", paddingBottom: 36 }}>
          <div className="ld-hero-in" style={{ paddingTop: 56 }}>
            <div className="glass in m ld-live">
              <span aria-hidden="true" />AI-Powered DSA Tutoring — Now Live
            </div>
            <h1 className="d ld-h1">
              <span className="ld-w">Your</span> <span className="ld-w">smart</span> <span className="ld-w acc">learning</span> <span className="ld-w">companion</span>
            </h1>
            <p className="in ld-lede" style={{ animationDelay: ".5s" }}>
              Practice DSA with an AI tutor that teaches like a mentor — Socratic questioning, live visualizations, and personalized learning paths.
            </p>
            <div className="in" style={{ display: "flex", flexWrap: "wrap", gap: 12, animationDelay: ".62s" }}>
              <Link className="go lg" href="/learn">Start free session <Arrow /></Link>
              <Link className="alt lg" href="/visualizer">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z" /></svg>
                See visualizer
              </Link>
            </div>
          </div>
          <dl className="glass in ld-stats" style={{ animationDelay: ".8s" }}>
            {STATS.map(s => (
              <div key={s.label}>
                <dt className="mut">{s.label}</dt>
                <dd className="d"><Counter to={s.n} /></dd>
              </div>
            ))}
          </dl>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 16, marginTop: 26 }}>
            <p className="lab" style={{ margin: 0, maxWidth: "70ch" }}>
              Capstone project · Thapar Institute of Engineering &amp; Technology · TIET–UQ Centre of Excellence in Data Science and AI
            </p>
            <div className="lab" style={{ display: "flex", alignItems: "center", gap: 12 }}>Scroll to explore <span aria-hidden="true" className="ld-cue" /></div>
          </div>
        </div>
      </section>

      {/* ── Ticker ── */}
      <div className="ld-ticker">
        <Loop className="m ld-tick" label="At a glance">
          {TICKER.map(text => <li key={text}><span aria-hidden="true">✦</span>{text}</li>)}
        </Loop>
      </div>

      {/* ── Live binary search ── */}
      <section className="wrap" style={{ paddingTop: 108 }}>
        <div data-reveal className="ld-head" style={{ marginBottom: 34 }}>
          <h2 className="d ld-h2" style={{ flex: "1 1 520px" }}>A runway is just a <span className="acc">sorted array</span></h2>
          <p className="mut ld-side">This search is running in your browser right now. Pause it, step through it, and watch which line of code is doing the work.</p>
        </div>
        <div data-reveal className="ld-beam">
          <i aria-hidden="true" />
          <LiveSearch />
        </div>
      </section>

      {/* ── Features ── */}
      <section className="wrap ld-sec">
        <div data-reveal className="ld-head" style={{ marginBottom: 36 }}>
          <div style={{ flex: "1 1 520px" }}>
            <span className="sign">Why DSARunway</span>
            <h2 className="d ld-h2" style={{ marginTop: 18 }}>Everything you need to <span className="acc">master DSA</span></h2>
          </div>
          <p className="mut ld-side">Built for engineering students who want more than just answers — a system that teaches you to think.</p>
        </div>
        <FeatureTiles />
      </section>

      {/* ── Agents ── */}
      <section className="wrap ld-sec" style={{ display: "flex", flexWrap: "wrap", gap: "40px 56px", alignItems: "center" }}>
        <div data-reveal style={{ flex: "1 1 360px", minWidth: 0 }}>
          <span className="sign">Architecture</span>
          <h2 className="d ld-h2" style={{ marginTop: 18 }}>{AGENT_COUNT} AI agents, <span className="acc">one goal</span></h2>
          <p className="mut" style={{ fontSize: 18, margin: "18px 0 0", maxWidth: "44ch" }}>
            Our multi-agent orchestrator routes your queries to specialized agents — each trained with a specific pedagogical role.
          </p>
        </div>
        <div data-reveal className="box ld-router" style={delay(0.1)}>
          <AgentRouter />
        </div>
      </section>

      {/* ── Films ── */}
      <section className="wrap ld-sec">
        <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: "16px 40px", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 32 }}>
          <div>
            <span className="sign">Live visualizations</span>
            <h2 className="d ld-h2" style={{ marginTop: 18 }}>Watch it <span className="acc">run</span></h2>
          </div>
          <Link className="alt" href="/visualizer">Open the visualizer <Arrow /></Link>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(480px,100%),1fr))", gap: 18 }}>
          {FILMS.map((f, i) => (
            <Link key={f.film} data-reveal className="box hov" href={f.href} style={{ overflow: "hidden", display: "block", ...delay((i % 2) * 0.1) }}>
              <div data-theme="dark" style={{ overflow: "hidden" }}>
                <Film name={f.film} label={f.label} className="vid" />
              </div>
              <div style={{ padding: "18px 22px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: "4px 10px" }}>
                <h3 className="d" style={{ fontSize: 24 }}>{f.title}</h3>
                <span className="lab">{f.cost}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Compiler ── */}
      <section className="wrap ld-sec" style={{ display: "flex", flexWrap: "wrap", gap: "40px 56px", alignItems: "center" }}>
        <div data-reveal style={{ flex: "1 1 380px", minWidth: 0 }}>
          <span className="sign">In-browser compiler</span>
          <h2 className="d ld-h2" style={{ marginTop: 18 }}>Type it. Run it. <span className="acc">Read the complexity.</span></h2>
          <p className="mut" style={{ fontSize: 18, margin: "18px 0 20px", maxWidth: "46ch" }}>
            A VS Code-style playground with a real terminal. Code runs on cloud VMs, and a static estimate reads your time and space complexity.
          </p>
          <ul className="m ld-langs" aria-label="Languages">
            {LANGUAGES.map(l => <li key={l}>{l}</li>)}
          </ul>
          <Link className="go" href="/learn">Open the workspace <Arrow /></Link>
        </div>
        <div data-reveal className="ld-beam" style={{ flex: "999 1 560px", minWidth: 0, ...delay(0.1) }}>
          <i aria-hidden="true" />
          <div data-theme="dark" style={{ position: "relative", borderRadius: 19, overflow: "hidden" }}>
            <Film name="keyboard-typing" className="vid" label="Code being typed into the editor while the matching keys light up, then a successful run" />
          </div>
        </div>
      </section>

      {/* ── Curriculum ── */}
      <section className="ld-sec">
        <div className="wrap">
          <div data-reveal>
            <span className="sign">Curriculum</span>
            <h2 className="d ld-h2" style={{ margin: "18px 0 30px" }}>Full DSA <span className="acc">curriculum</span> coverage</h2>
          </div>
          <div data-reveal className="tar tb-scroll" data-theme="dark" tabIndex={0} role="group" aria-label="Curriculum by gate">
            <table className="tb" style={{ minWidth: 760 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: 80, paddingLeft: 22 }}>Gate</th>
                  <th scope="col">Category</th>
                  <th scope="col">Topics</th>
                  <th scope="col" style={{ textAlign: "right", paddingRight: 22, whiteSpace: "nowrap" }}>Lessons authored</th>
                </tr>
              </thead>
              <tbody>
                {BOARD.map(r => (
                  <tr key={r.gate}>
                    <td className="d" style={{ color: "#f59e0b", fontSize: 26, paddingLeft: 22 }}>{r.gate}</td>
                    <td style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{r.category}</td>
                    <td className="mut" style={{ fontSize: 14.5 }}>{r.topics}</td>
                    <td className="m" style={{ textAlign: "right", color: r.lessons ? "#45d18f" : "#a5aaa3", whiteSpace: "nowrap", paddingRight: 22 }}>{r.lessons || "in progress"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="ld-marquee">
          <Loop className="ld-marq" label="All topics, first half">
            {PILLS_A.map(name => <li key={name}>{name}</li>)}
          </Loop>
          <Loop className="ld-marq ld-marq-back" label="All topics, second half">
            {PILLS_B.map(name => <li key={name}>{name}</li>)}
          </Loop>
        </div>
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", justifyContent: "space-between", alignItems: "center", marginTop: 26 }}>
          <p className="mut" style={{ margin: 0 }}>
            {TOPIC_COUNT} topics across {CURRICULUM.length} categories. {LESSON_COUNT} lessons are written so far; the rest are being authored.
          </p>
          <Link className="alt sm" href="/topics">Browse all topics <Arrow /></Link>
        </div>
      </section>

      {/* ── Call to action ── */}
      <section className="wrap ld-sec" style={{ paddingBottom: 110 }}>
        <div data-reveal data-theme="dark" className="ld-cta">
          <Film name="keyboard-typing" className="ld-cta-film" />
          <div aria-hidden="true" className="ld-cta-glow" />
          <span className="sign">Your journey starts here</span>
          <h2 className="d" style={{ fontSize: "clamp(44px,7vw,104px)", lineHeight: 0.98 }}>Ready to master <span className="acc">DSA?</span></h2>
          <p style={{ margin: 0, maxWidth: "46ch", fontSize: 19, color: "#d8dbd4" }}>Learn DSA the smarter way — with a tutor that adapts to you.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            <Link className="go lg" href="/learn">Start free session <Arrow /></Link>
            <Link className="alt lg" href="/dashboard">View dashboard</Link>
          </div>
          <div className="lab" style={{ display: "flex", flexWrap: "wrap", gap: "6px 22px", justifyContent: "center", color: "#d8dbd4" }}>
            <span>Curriculum-aligned</span><span>Multi-agent AI</span><span>RAG-powered</span>
          </div>
        </div>
      </section>
    </main>
  );
}
