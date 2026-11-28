import Link from "next/link";
import type { CSSProperties } from "react";
import PageShell, { type Blob } from "@/components/layout/PageShell";
import Counter from "./Counter";
import "./landing.css";

/* ─── Static design data (Main.dc.html) ─────────────────────────────────── */

const BLOBS: Blob[] = [
  { color: "#f59e0b", size: 520, opacity: 0.28, style: { left: -160, top: -200 } },
  { color: "#6d4dff", size: 560, opacity: 0.3, style: { right: -180, top: 40, animationDelay: "-6s" } },
  { color: "#12b5d6", size: 420, opacity: 0.2, style: { left: "38%", top: 360, animationDelay: "-3s" } },
];

const PHRASE = "DEF BINARY_SEARCH(NUMS, TARGET):";
const KEY_ROWS = ([["1234567890", 0], ["QWERTYUIOP", 24], ["ASDFGHJKL", 48], ["ZXCVBNM", 76]] as const).map(([chars, pad]) => ({
  pad,
  keys: chars.split("").map(ch => {
    const i = PHRASE.indexOf(ch);
    return { ch, an: i >= 0 ? "lp-press" : "none", dl: i >= 0 ? +(i * 0.14).toFixed(2) : 0 };
  }),
}));

const BARS = [22, 34, 45, 52, 64, 75, 88, 100].map((h, i) => ({
  h,
  s: [2.6, 0.5, 1.6, 0.4, 1.2, 0.3, 0.9, 0.55][i],
  dl: +(i * 0.18).toFixed(2),
}));

const PILLS_A = ["Basics", "Pattern Printing", "Arrays", "Basic Sorting", "Strings", "Recursion", "Binary Search", "Bit Manipulation", "Linked Lists", "Stacks", "Queues", "Deque", "Binary Trees", "Binary Search Tree", "AVL Trees"];
const PILLS_B = ["Heaps", "Tries", "BFS / DFS", "Shortest Path", "Topological Sort", "MST", "Sorting", "Searching", "Sliding Window & Two Pointer", "Divide & Conquer", "Greedy", "Dynamic Programming", "Backtracking", "Segment Trees", "Hashing"];

const FEATURES = [
  { t: "Multi-Agent AI Architecture", p: "5 specialized agents — Teacher, Assessment, Feedback, Learning Path & Orchestrator — collaborate to deliver structured DSA tutoring.", c: "#f59e0b", bg: "var(--tgold)", d: "M12 3a4 4 0 0 0-4 4v1a4 4 0 0 0-2 7 4 4 0 0 0 6 4 4 4 0 0 0 6-4 4 4 0 0 0-2-7V7a4 4 0 0 0-4-4zM12 3v16" },
  { t: "Live DSA Visualizations", p: "Watch algorithms execute step-by-step with animated linked lists, trees, graphs, and sorting algorithms.", c: "var(--vi)", bg: "var(--tvi)", d: "M6 3v12M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 9a9 9 0 0 1-9 9" },
  { t: "Multimodal Input", p: "Upload handwritten solutions, diagrams, PDFs. Talk to your tutor via voice. Get instant structured feedback.", c: "var(--cy)", bg: "var(--tcy)", d: "M12 16V4M7 9l5-5 5 5M4 20h16" },
  { t: "RAG-Powered Accuracy", p: "Retrieval-Augmented Generation keeps every response grounded in your DSA syllabus and its authored lessons.", c: "var(--gr)", bg: "var(--tgr)", d: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11v2" },
  { t: "Persistent Learner Profile", p: "Tracks mastery levels, recurring mistakes, and conceptual gaps across sessions for true personalization.", c: "var(--pk)", bg: "var(--tpk)", d: "M3 17l6-6 4 4 8-8M15 7h6v6" },
  { t: "Socratic Teaching Style", p: "Guides with questions instead of giving answers. Encourages deep reasoning and problem-solving skills.", c: "#f59e0b", bg: "var(--tgold)", d: "M13 2L4 14h7l-1 8 9-12h-7l1-8z" },
];

const AGENTS = [
  { n: "Orchestrator", p: "Routes & coordinates all agents", c: "#f59e0b" },
  { n: "Teacher", p: "Delivers DSA content", c: "var(--vi)" },
  { n: "Assessment", p: "Evaluates understanding", c: "var(--cy)" },
  { n: "Feedback", p: "Explains mistakes", c: "var(--gr)" },
  { n: "Learning Path", p: "Recommends next topics", c: "var(--pk)" },
];

const ORBIT = [
  { label: "Teacher", bg: "var(--tvi)", c: "var(--vi)", pos: { left: "50%", top: -34, marginLeft: -34 } },
  { label: "Assess", bg: "var(--tcy)", c: "var(--cy)", pos: { top: "50%", right: -34, marginTop: -34 } },
  { label: "Feedback", bg: "var(--tgr)", c: "var(--gr)", pos: { left: "50%", bottom: -34, marginLeft: -34 } },
  { label: "Path", bg: "var(--tpk)", c: "var(--pk)", pos: { top: "50%", left: -34, marginTop: -34 } },
] satisfies { label: string; bg: string; c: string; pos: CSSProperties }[];

/* Real platform counts: 13 topics / 261 subtopics / 249 lessons / 4 visualizers / 4 languages. */
const STATS: { n: number; label: string; sub: string }[] = [
  { n: 5, label: "Specialized AI Agents", sub: "Teacher · Assess · Feedback · Path · Orchestrator" },
  { n: 13, label: "DSA Topics", sub: "261 subtopics" },
  { n: 249, label: "Authored Lessons", sub: "RAG-grounded" },
  { n: 4, label: "Visualizers", sub: "Lists · Trees · Graphs · Sorting" },
  { n: 4, label: "Compiler Languages", sub: "C++ · Python · Java · JS" },
];

const LANGS = [
  { t: "C++", bg: "#12203a", c: "#8fc0f0" },
  { t: "Python", bg: "#2a2610", c: "#ffd343" },
  { t: "Java", bg: "#2d1d0c", c: "#f89820" },
  { t: "JavaScript", bg: "#2a2a0c", c: "#f7df1e" },
];

/* Numbered "what you get" index shown beside the curriculum. */
const INDEX = [
  { k: "Topics", v: "13", d: "Basics through Dynamic Programming, in syllabus order" },
  { k: "Subtopics", v: "261", d: "Each with a lesson, examples and checks" },
  { k: "Authored lessons", v: "249", d: "Written for the syllabus, cited by the tutor" },
  { k: "Visualizers", v: "4", d: "Linked lists, trees, graphs, sorting" },
  { k: "Compiler languages", v: "4", d: "C++, Python, Java, JavaScript on cloud VMs" },
];

const TOKENS = [
  { text: "O(log n)", style: { left: "5%", top: 186 } },
  { text: "head.next", style: { right: "6%", top: 146, animationDelay: "-2s" } },
  { text: "while low <= high", style: { left: "9%", top: 366, animationDelay: "-4s" } },
  { text: "BFS → queue", style: { right: "9%", top: 346, animationDelay: "-1s" } },
] satisfies { text: string; style: CSSProperties }[];

const LL_VALUES = [12, 8, 23, 5, 17];

const BFS_NODES = [
  ["A", 160, 34], ["B", 96, 84], ["C", 224, 84], ["D", 56, 140], ["E", 130, 140], ["F", 190, 140], ["G", 264, 140],
] as const;

const REELS = [
  { t: "Linked List traversal", s: "Node traversal & pointer manipulation · O(n)" },
  { t: "Graph BFS", s: "Level-by-level from A · O(V + E)" },
  { t: "Sorting", s: "Bubble / Selection / Insertion · O(n²)" },
];

/* ─── Small style helpers ───────────────────────────────────────────────── */

const H2: CSSProperties = { fontSize: "clamp(32px,4vw,52px)", fontWeight: 700, marginTop: 10, letterSpacing: "-0.035em", lineHeight: 1.04 };
const LEAD: CSSProperties = { margin: "14px 0 0", maxWidth: "56ch" };
const STRIP_LIGHT: CSSProperties = {
  width: 16,
  background: "radial-gradient(circle at 50% 8px,#7fe3ff 0 6px,transparent 7px) 0 0/16px 70px",
  filter: "drop-shadow(0 0 10px var(--cy))",
};
const LOOP_LABEL: CSSProperties = { position: "absolute", left: 12, top: 10, fontSize: 11, color: "var(--mut)" };
const LINE_NO: CSSProperties = { color: "var(--faint)", marginRight: 16 };
const KW = { color: "#c586c0" };
const FN = { color: "#dcdcaa" };
const NUM = { color: "#b5cea8" };
const PILL_LINK: CSSProperties = {
  height: 44, display: "inline-flex", alignItems: "center", padding: "0 20px", borderRadius: 10,
  border: "1px solid var(--bd)", background: "var(--pan)", color: "var(--tx)", fontWeight: 500, whiteSpace: "nowrap", fontSize: 14,
};
const MARQ_MASK = "linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)";
const RUNWAY_MASK = "linear-gradient(to top,#000 35%,transparent 96%)";
const D = (s: number) => ({ "--d": `${s}s` } as CSSProperties);

function Logo() {
  return (
    <Link href="/" className="serif" style={{ fontWeight: 700, fontSize: 17, color: "var(--tx)" }}>
      DSA<span style={{ color: "#f59e0b" }}>Runway</span>
    </Link>
  );
}

function ReelCaption({ t, s }: { t: string; s: string }) {
  return (
    <div style={{ padding: "14px 6px 4px", display: "flex", flexDirection: "column", gap: 2 }}>
      <div className="h" style={{ fontSize: 18, fontWeight: 600 }}>{t}</div>
      <div className="mut mono" style={{ fontSize: 12 }}>{s}</div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <PageShell blobs={BLOBS} className="pg-landing">
      {/* ── Hero ── */}
      <div style={{ position: "relative" }}>
        <div aria-hidden="true" className="stars" />
        {TOKENS.map((t, i) => (
          <span key={t.text} aria-hidden="true" className="tok mono" data-reveal="fade" style={{ ...t.style, ...D(0.5 + i * 0.1) }}>{t.text}</span>
        ))}

        <section className="wrap stagger" style={{ textAlign: "center", paddingTop: 72, display: "flex", flexDirection: "column", alignItems: "center", gap: 22, zIndex: 2 }}>
          <div data-reveal className="badge" style={{ height: 32, padding: "0 14px", gap: 10, border: "1px solid var(--bd2)", borderRadius: 999, fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--mut2)", background: "rgba(18,181,214,.08)" }}>
            <span className="lp-dot" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--gr)" }} />
            AI-Powered DSA Tutoring — Now Live
          </div>
          <h1 data-reveal className="h" style={{ fontSize: "clamp(48px,7.4vw,112px)", fontWeight: 800, lineHeight: 0.95, letterSpacing: "-0.045em" }}>
            Your Smart<br /><span className="grad">Learning</span> <em style={{ fontWeight: 600 }}>Companion</em>
          </h1>
          <p data-reveal className="mut" style={{ margin: 0, fontSize: 19, maxWidth: "58ch", textWrap: "balance" }}>
            Practice DSA with an AI tutor that teaches like a mentor — Socratic questioning, live visualizations, and personalized learning paths.
          </p>
          <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            <Link className="btn" href="/learn">
              Start Free Session{" "}
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
            <Link className="ghost" href="/visualizer">See Visualizer</Link>
          </div>
        </section>

        {/* Runway */}
        <div aria-hidden="true" data-theme="dark" data-reveal="fade" style={{ ...D(0.3), position: "relative", height: 420, marginTop: -10, perspective: 520, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 118, height: 2, background: "linear-gradient(90deg,transparent,#f59e0b,transparent)", boxShadow: "0 0 80px 30px rgba(245,158,11,.35)" }} />
          <div style={{ position: "absolute", left: "50%", bottom: 0, width: 1100, height: 900, marginLeft: -550, transform: "rotateX(74deg)", transformOrigin: "50% 100%", overflow: "hidden", background: "linear-gradient(to top,#0d1430,var(--pan2))", WebkitMaskImage: RUNWAY_MASK, maskImage: RUNWAY_MASK }}>
            <div className="strip" style={{ left: 0, right: 0, background: "repeating-linear-gradient(to bottom,rgba(92,200,232,.14) 0 2px,transparent 2px 140px)" }} />
            <div className="strip" style={{ left: "50%", width: 14, marginLeft: -7, background: "repeating-linear-gradient(to bottom,#f59e0b 0 70px,transparent 70px 140px)", boxShadow: "0 0 30px #f59e0b" }} />
            <div className="strip" style={{ left: 60, ...STRIP_LIGHT }} />
            <div className="strip" style={{ right: 60, ...STRIP_LIGHT }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, left: 120, width: 3, background: "var(--bd2)" }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, right: 120, width: 3, background: "var(--bd2)" }} />
          </div>
          <div className="jet" />
          <div className="mono" style={{ position: "absolute", left: "50%", bottom: 18, transform: "translateX(-50%)", fontSize: 11, letterSpacing: ".3em", color: "var(--mut)" }}>CLEARED FOR TAKEOFF</div>
        </div>
      </div>

      {/* ── Stats strip ── */}
      <section className="wrap" style={{ marginTop: 8, zIndex: 2 }}>
        <div data-reveal className="stats stagger">
          {STATS.map(s => (
            <div key={s.label} className="stat" data-reveal="fade">
              <div className="h count tight" style={{ fontSize: 48, fontWeight: 800, lineHeight: 1, display: "flex", alignItems: "baseline", gap: 2 }}>
                <Counter to={s.n} className="grad" />
              </div>
              <div style={{ fontWeight: 600, marginTop: 10 }}>{s.label}</div>
              <div className="mono" style={{ fontSize: 11, color: "var(--faint)", marginTop: 4, letterSpacing: ".02em" }}>{s.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Compiler ── */}
      <section className="wrap sec" style={{ display: "flex", flexWrap: "wrap", gap: "40px 48px", alignItems: "center" }}>
        <div className="stagger" style={{ flex: "1 1 380px", minWidth: 0 }}>
          <div data-reveal className="eyebrow">In-browser compiler</div>
          <h2 data-reveal className="h" style={H2}>Type it. Run it. <span className="grad">Understand it.</span></h2>
          <p data-reveal className="mut" style={{ ...LEAD, maxWidth: "50ch" }}>
            A VS Code-style playground with C++, Python, Java and JavaScript. Code runs on real cloud VMs, the terminal takes real commands, and a static estimate reads your time and space complexity.
          </p>
          <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "22px 0 24px" }}>
            {LANGS.map(l => (
              <span key={l.t} className="badge" style={{ background: l.bg, color: l.c }}>{l.t}</span>
            ))}
            <span className="badge" style={{ border: "1px solid var(--bd)", color: "var(--mut)" }}>4 languages</span>
          </div>
          <div data-reveal>
            <Link className="ghost" href="/learn">Open the workspace →</Link>
          </div>
        </div>

        <div style={{ flex: "1 1 520px", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div data-reveal="img" className="halo" style={{ width: "100%", maxWidth: 604 }}>
            <i />
            <div data-theme="dark" className="card mono" style={{ position: "relative", padding: 0, overflow: "hidden", border: 0, borderRadius: 13 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, height: 40, padding: "0 14px", borderBottom: "1px solid var(--bd)", fontSize: 12, color: "var(--mut)" }}>
                <i style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--rd)" }} />
                <i style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--gt)" }} />
                <i style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--gr)" }} />
                <span style={{ marginLeft: 10 }}>main.py — Compiler — DSARunway</span>
              </div>
              <div style={{ padding: "18px 20px", fontSize: 14, lineHeight: 1.9, overflowX: "auto", whiteSpace: "nowrap" }}>
                <div>
                  <span style={LINE_NO}>1</span>
                  <span className="type"><span style={KW}>def</span> <span style={FN}>binary_search</span>(nums, target):</span>
                  <span className="caret" />
                </div>
                <div><span style={LINE_NO}>2</span>{"    "}low, high = <span style={NUM}>0</span>, <span style={FN}>len</span>(nums) - <span style={NUM}>1</span></div>
                <div><span style={LINE_NO}>3</span>{"    "}<span style={KW}>while</span> low &lt;= high:</div>
                <div><span style={LINE_NO}>4</span>{" ".repeat(8)}mid = (low + high) // <span style={NUM}>2</span></div>
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed var(--bd)", color: "var(--gr)", display: "flex", alignItems: "center", gap: 8 }}>
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path className="check-draw" d="M5 12l5 5L20 7" /></svg>
                  finished in 41ms · exit code 0 <span style={{ color: "var(--gt)", marginLeft: 6 }}>+10 DSR</span>
                </div>
              </div>
            </div>
          </div>

          {/* Keyboard */}
          <div aria-hidden="true" data-theme="dark" data-reveal="fade" style={{ ...D(0.2), perspective: 900, marginTop: -6, maxWidth: "100%", overflow: "hidden", padding: "0 0 30px" }}>
            <div style={{ transform: "rotateX(46deg) scale(.92)", transformOrigin: "50% 0", display: "flex", flexDirection: "column", gap: 7, padding: 16, borderRadius: 14, background: "var(--pan)", border: "1px solid var(--bd)", boxShadow: "0 60px 80px -20px rgba(245,158,11,.2)" }}>
              {KEY_ROWS.map(r => (
                <div key={r.pad} style={{ display: "flex", gap: 7, paddingLeft: r.pad }}>
                  {r.keys.map(k => (
                    <div key={k.ch} className="key" style={{ animationName: k.an, animationDelay: `${k.dl}s` }}>{k.ch}</div>
                  ))}
                </div>
              ))}
              <div style={{ display: "flex", gap: 7, paddingLeft: 140 }}>
                <div className="key" style={{ width: 290, animationName: "lp-press", animationDelay: ".42s" }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Live visualizations ── */}
      <section className="wrap sec">
        <div className="sec-head stagger">
          <div>
            <div data-reveal className="eyebrow">Live visualizations</div>
            <h2 data-reveal className="h" style={{ ...H2, maxWidth: "16ch" }}>Watch algorithms <span className="grad">run</span></h2>
          </div>
          <div data-reveal className="mono sec-meta">4 visualizers · 3 previewed · loop 0:06</div>
        </div>
        <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", marginTop: 32 }}>
          <Link data-reveal href="/visualizer" className="card lift card-col" style={{ padding: 12, color: "var(--tx)" }}>
            <div className="reel" data-theme="dark" data-reveal="img">
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div className="mono" style={{ position: "relative", display: "flex", gap: 26, fontSize: 15 }}>
                  <div className="hl" style={{ position: "absolute", left: -6, top: -6, width: 64, height: 60, borderRadius: 12, border: "2px solid #f59e0b", boxShadow: "0 0 26px #f59e0b" }} />
                  {LL_VALUES.map(v => (
                    <span key={v} style={{ width: 52, height: 48, borderRadius: 9, background: "var(--well)", display: "flex", alignItems: "center", justifyContent: "center" }}>{v}</span>
                  ))}
                </div>
              </div>
              <span className="mono" style={LOOP_LABEL}>● LOOP · 0:06</span>
              <div className="scrub" />
            </div>
            <ReelCaption {...REELS[0]} />
          </Link>

          <Link data-reveal href="/visualizer" className="card lift card-col" style={{ padding: 12, color: "var(--tx)" }}>
            <div className="reel" data-theme="dark" data-reveal="img">
              <svg aria-hidden="true" viewBox="0 0 320 180" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
                <g stroke="#3a4a80" strokeWidth="2" fill="none" strokeLinecap="round">
                  <path className="draw" pathLength={1} d="M160 34 L96 84 M160 34 L224 84 M96 84 L56 140 M96 84 L130 140 M224 84 L190 140 M224 84 L264 140 M56 140 L130 140" />
                </g>
                <g fill="#1b2347" stroke="#5a6a99" strokeWidth="1.5">
                  {BFS_NODES.map(([n, x, y], i) => (
                    <circle key={n} className="node" style={i ? { animationDelay: `${(i * 0.7).toFixed(1)}s` } : undefined} cx={x} cy={y} r="15" />
                  ))}
                </g>
                <g fill="#ffffff" fontSize="12" fontWeight="700" textAnchor="middle" style={{ fontFamily: "var(--font-mono)" }}>
                  {BFS_NODES.map(([n, x, y]) => <text key={n} x={x} y={y + 4}>{n}</text>)}
                </g>
              </svg>
              <span className="mono" style={LOOP_LABEL}>● LOOP · 0:06</span>
              <div className="scrub" />
            </div>
            <ReelCaption {...REELS[1]} />
          </Link>

          <Link data-reveal href="/visualizer" className="card lift card-col" style={{ padding: 12, color: "var(--tx)" }}>
            <div className="reel" data-theme="dark" data-reveal="img">
              <div style={{ position: "absolute", inset: "26px 26px 14px", display: "flex", alignItems: "flex-end", gap: 8 }}>
                {BARS.map(b => (
                  <div key={b.h} className="bar" style={{ height: `${b.h}%`, "--s": b.s, animationDelay: `${b.dl}s` } as CSSProperties} />
                ))}
              </div>
              <span className="mono" style={LOOP_LABEL}>● LOOP · 0:06</span>
              <div className="scrub" />
            </div>
            <ReelCaption {...REELS[2]} />
          </Link>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="wrap sec">
        <div className="sec-head stagger">
          <div>
            <div data-reveal className="eyebrow">Why DSARunway</div>
            <h2 data-reveal className="h" style={{ ...H2, maxWidth: "18ch" }}>Everything you need to <span className="grad">master DSA</span></h2>
            <p data-reveal className="mut" style={{ ...LEAD, maxWidth: "60ch" }}>
              Built for engineering students who want more than just answers — a system that teaches you to think.
            </p>
          </div>
          <div data-reveal className="mono sec-meta">06 capabilities</div>
        </div>
        <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", marginTop: 32 }}>
          {FEATURES.map((f, i) => (
            <article data-reveal key={f.t} className="card lift card-col" style={{ padding: 24, gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ width: 44, height: 44, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: f.bg }}>
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ color: f.c, display: "block" }} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={f.d} /></svg>
                </div>
                <span className="num">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3 className="h" style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.2 }}>{f.t}</h3>
              <p className="mut" style={{ margin: 0, fontSize: 14.5 }}>{f.p}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Architecture ── */}
      <section className="wrap sec" style={{ display: "flex", flexWrap: "wrap", gap: "40px 56px", alignItems: "center" }}>
        <div style={{ flex: "1 1 420px", minWidth: 0 }}>
          <div className="stagger">
            <div data-reveal className="eyebrow">Architecture</div>
            <h2 data-reveal className="h" style={H2}>5 AI Agents, <span className="grad">One Goal</span></h2>
            <p data-reveal className="mut" style={LEAD}>
              Our multi-agent orchestrator routes your queries to specialized agents — each trained with a specific pedagogical role.
            </p>
          </div>
          <div data-reveal className="card" style={{ marginTop: 22, overflow: "hidden" }}>
            <div className="stagger">
              {AGENTS.map((a, i) => (
                <div key={a.n} data-reveal="fade" className="row-hover agent-row">
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                  <span style={{ width: 10, height: 10, borderRadius: "50%", background: a.c, flex: "none" }} />
                  <div style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "0 10px" }}>
                    <span style={{ fontWeight: 600 }}>{a.n} Agent</span>
                    <span className="mut" style={{ fontSize: 14 }}>{a.p}</span>
                  </div>
                  <span style={{ color: "var(--faint)" }}>›</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div aria-hidden="true" data-reveal="scale" style={{ flex: "0 1 380px", minWidth: 280, aspectRatio: "1", position: "relative", margin: "0 auto" }}>
          <div className="orbit" style={{ position: "absolute", inset: 0, border: "2px dashed var(--bd2)", borderRadius: "50%" }}>
            {ORBIT.map(o => (
              <div key={o.label} className="unspin" style={{ position: "absolute", ...o.pos, width: 68, height: 68, borderRadius: "50%", background: o.bg, border: `2px solid ${o.c}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: "var(--tx)" }}>
                {o.label}
              </div>
            ))}
          </div>
          <div className="lp-core" style={{ position: "absolute", left: "50%", top: "50%", width: 124, height: 124, margin: "-62px 0 0 -62px", borderRadius: "50%", background: "radial-gradient(circle at 35% 30%,#ffd27a,#f59e0b 60%,#b45309)", display: "flex", alignItems: "center", justifyContent: "center", color: "#060913", fontWeight: 700, fontSize: 13 }}>
            Orchestrator
          </div>
        </div>
      </section>

      {/* ── Curriculum marquee ── */}
      <section className="sec">
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "28px 48px", alignItems: "flex-start" }}>
          <div className="stagger" style={{ flex: "1 1 380px", minWidth: 0 }}>
            <div data-reveal className="eyebrow">Curriculum</div>
            <h2 data-reveal className="h" style={H2}>Full DSA <span className="grad">Curriculum</span> Coverage</h2>
            <p data-reveal className="mut" style={LEAD}>
              The syllabus, in order. Every pill below is a topic you can open today.
            </p>
            <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
              <span className="badge" style={{ background: "var(--tgold)", color: "var(--gt)" }}>13 topics</span>
              <span className="badge" style={{ background: "var(--tvi)", color: "var(--vi)" }}>261 subtopics</span>
              <span className="badge" style={{ background: "var(--tgr)", color: "var(--gr)" }}>249 lessons</span>
            </div>
          </div>
          <div data-reveal="right" className="card" style={{ flex: "1 1 380px", minWidth: 0, overflow: "hidden" }}>
            <div className="index-head mono">
              <span>#</span><span>What you get</span><span style={{ textAlign: "right" }}>Count</span>
            </div>
            <div className="stagger">
              {INDEX.map((r, i) => (
                <div key={r.k} data-reveal="fade" className="index-row row-hover">
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{r.k}</div>
                    <div className="mut" style={{ fontSize: 13 }}>{r.d}</div>
                  </div>
                  <span className="mono count" style={{ fontSize: 15, fontWeight: 600, color: "var(--gt)", textAlign: "right" }}>{r.v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div data-reveal="fade" style={{ overflow: "hidden", marginTop: 40, display: "flex", flexDirection: "column", gap: 12, WebkitMaskImage: MARQ_MASK, maskImage: MARQ_MASK }}>
          <div className="marq">
            {[...PILLS_A, ...PILLS_A].map((t, i) => (
              <Link key={i} href="/topics" style={PILL_LINK} tabIndex={i >= PILLS_A.length ? -1 : undefined} aria-hidden={i >= PILLS_A.length || undefined}>{t}</Link>
            ))}
          </div>
          <div className="marq" style={{ animationDirection: "reverse" }}>
            {[...PILLS_B, ...PILLS_B].map((t, i) => (
              <Link key={i} href="/topics" style={PILL_LINK} tabIndex={i >= PILLS_B.length ? -1 : undefined} aria-hidden={i >= PILLS_B.length || undefined}>{t}</Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="wrap sec" style={{ paddingBottom: 72 }}>
        <div data-reveal="scale" data-theme="dark" style={{ position: "relative", overflow: "hidden", borderRadius: 16, border: "1px solid var(--bgold)", background: "radial-gradient(90% 120% at 50% 110%,#5a3a05,#150f06 55%,var(--pan))", padding: "clamp(40px,7vw,88px) 24px", textAlign: "center" }}>
          <div className="blob" style={{ width: 420, height: 300, background: "#f59e0b", left: "50%", bottom: -200, marginLeft: -210, opacity: 0.45 }} />
          <div className="stagger" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            <div data-reveal className="eyebrow">Your Journey Starts Here</div>
            <h2 data-reveal className="h" style={{ fontSize: "clamp(40px,6vw,84px)", fontWeight: 800, lineHeight: 0.98, letterSpacing: "-0.045em" }}>
              Ready to master <span className="grad">DSA?</span>
            </h2>
            <p data-reveal style={{ margin: 0, maxWidth: "52ch", fontSize: 18, color: "#d9cdb6", textWrap: "balance" }}>
              Learn DSA the smarter way — with a tutor that adapts to you.
            </p>
            <div data-reveal style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
              <Link className="btn" href="/learn">Start Free Session</Link>
              <Link className="ghost" href="/dashboard">View Dashboard</Link>
            </div>
            <div data-reveal className="mono" style={{ display: "flex", flexWrap: "wrap", gap: "6px 22px", justifyContent: "center", fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase", color: "#d9cdb6" }}>
              <span>Curriculum-Aligned</span><span>Multi-Agent AI</span><span>RAG-Powered</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ borderTop: "1px solid var(--bd)", position: "relative", overflow: "hidden" }}>
        <div className="wrap stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 32, paddingTop: 44, paddingBottom: 30 }}>
          <div data-reveal>
            <Logo />
            <p className="mut" style={{ fontSize: 14, margin: "12px 0 0", maxWidth: "36ch" }}>
              Learn DSA through Socratic AI tutoring, live visualizations, and personalized learning paths — built by the DSARunway team at Thapar Institute.
            </p>
          </div>
          <div data-reveal className="foot-col">
            <div className="eyebrow">Learn</div>
            <Link className="nav" href="/learn">AI Tutor Session</Link>
            <Link className="nav" href="/visualizer">Algorithm Visualizer</Link>
            <Link className="nav" href="/topics">DSA Topics</Link>
            <Link className="nav" href="/dashboard">Progress Dashboard</Link>
          </div>
          <div data-reveal className="foot-col">
            <div className="eyebrow">DSARunway</div>
            <Link className="nav" href="/">Home</Link>
            <Link className="nav" href="/login">Learner Login</Link>
            <Link className="nav" href="/signup">Create Account</Link>
            <Link className="nav" href="/profile">My Profile</Link>
          </div>
          <div data-reveal className="foot-col">
            <div className="eyebrow">Follow</div>
            <a className="nav" href="#">YouTube</a>
            <a className="nav" href="#">Twitter</a>
            <a className="nav" href="#">Instagram</a>
            <a className="nav" href="#">LinkedIn</a>
          </div>
        </div>
        <div className="wrap mut" style={{ display: "flex", flexWrap: "wrap", gap: "8px 24px", justifyContent: "space-between", fontSize: 13, paddingBottom: 10, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
          <span>© 2025–26 DSARunway. All rights reserved.</span>
          <span>Sachin Goyal · Raghav Chhabra · Aksh Khurana · Prachi — TIET–UQ Centre of Excellence in Data Science and AI</span>
        </div>
        <div aria-hidden="true" data-reveal="wipe" className="h" style={{ fontSize: "clamp(72px,15.5vw,250px)", fontWeight: 800, lineHeight: 0.8, textAlign: "center", whiteSpace: "nowrap", marginBottom: "-0.12em", background: "linear-gradient(180deg,rgba(245,158,11,.5),rgba(109,77,255,.2) 60%,transparent)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
          DSARunway
        </div>
      </footer>
    </PageShell>
  );
}
