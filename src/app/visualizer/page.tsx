"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import PageShell, { type Blob } from "@/components/layout/PageShell";
import "./visualizer.css";

type Tab = "list" | "graph" | "tree" | "sort";

const BLOBS: Blob[] = [
  { color: "#6d4dff", size: 520, opacity: 0.25, style: { right: -180, top: -120 } },
  { color: "#f59e0b", size: 460, opacity: 0.16, style: { left: -200, top: 300 } },
];

const COLS: Record<Tab, string> = { list: "#F59E0B", graph: "#B9A2FF", tree: "#5CC8E8", sort: "#4ADE9A" };
const TABS: [Tab, string, string][] = [
  ["list", "Linked List", "Node traversal & pointer manipulation"],
  ["graph", "Graph", "BFS / DFS traversal"],
  ["tree", "Binary Tree", "Inorder / Preorder / Postorder"],
  ["sort", "Sorting", "Bubble / Selection / Insertion"],
];
const MODES: Record<Tab, string[]> = {
  list: ["Traverse"],
  graph: ["BFS", "DFS"],
  tree: ["inorder", "preorder", "postorder"],
  sort: ["Bubble Sort", "Selection Sort", "Insertion Sort"],
};

// ─── Linked list ──────────────────────────────────────────────────────────────
type LLNode = { id: number; v: number; fresh?: boolean; leaving?: boolean };
const START_LIST = [12, 8, 23, 5, 17];
const startNodes = (): LLNode[] => START_LIST.map((v, i) => ({ id: i + 1, v }));

// ─── Graph ────────────────────────────────────────────────────────────────────
const G_POS: Record<string, [number, number]> = {
  A: [330, 50], B: [190, 150], C: [470, 150], D: [110, 280], E: [270, 280], F: [400, 280], G: [550, 280],
};
const G_EDGES: [string, string][] = [["A", "B"], ["A", "C"], ["B", "D"], ["B", "E"], ["C", "F"], ["C", "G"], ["D", "E"]];
const ADJ: Record<string, string[]> = {};
for (const [a, b] of G_EDGES) { (ADJ[a] ??= []).push(b); (ADJ[b] ??= []).push(a); }

type GFrame = { cur: string; frontier: string[]; parent: string | null };

/** One frame per visited node: the node, the queue/stack after it is processed, and the edge it was reached by. */
function graphFrames(mode: number): GFrame[] {
  const frames: GFrame[] = [];
  if (mode === 0) {
    const seen = new Set(["A"]);
    const parent: Record<string, string | null> = { A: null };
    const q = ["A"];
    while (q.length) {
      const x = q.shift()!;
      for (const y of ADJ[x]) if (!seen.has(y)) { seen.add(y); parent[y] = x; q.push(y); }
      frames.push({ cur: x, frontier: q.slice(), parent: parent[x] });
    }
  } else {
    const seen = new Set<string>();
    const path: string[] = [];
    const visit = (x: string, p: string | null) => {
      seen.add(x); path.push(x);
      frames.push({ cur: x, frontier: path.slice(), parent: p });
      for (const y of ADJ[x]) if (!seen.has(y)) visit(y, x);
      path.pop();
    };
    visit("A", null);
  }
  return frames;
}

// ─── Tree ─────────────────────────────────────────────────────────────────────
const T_POS: Record<string, [number, number]> = {
  50: [330, 50], 30: [190, 150], 70: [470, 150], 20: [110, 280], 40: [270, 280], 60: [400, 280], 80: [550, 280],
};
const T_EDGES: [number, number][] = [[50, 30], [50, 70], [30, 20], [30, 40], [70, 60], [70, 80]];
const T_SEQ = [[20, 30, 40, 50, 60, 70, 80], [50, 30, 20, 40, 70, 60, 80], [20, 40, 30, 60, 80, 70, 50]];
const T_RULE = ["Left → Root → Right", "Root → Left → Right", "Left → Right → Root"];

// ─── Sorting ──────────────────────────────────────────────────────────────────
/** `cmp` marks a comparison frame; swap/placement frames are excluded from the comparison count. */
type SFrame = { a: number[]; x: number; y: number; d: number[]; cmp: boolean };

function sortFrames(a0: number[], mode: number): SFrame[] {
  const a = a0.slice(), f: SFrame[] = [], n = a.length, done: number[] = [];
  const push = (x: number, y: number, cmp = true) => f.push({ a: a.slice(), x, y, d: done.slice(), cmp });
  const swap = (i: number, j: number) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
  if (mode === 0) {
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - 1 - i; j++) {
        push(j, j + 1);
        if (a[j] > a[j + 1]) { swap(j, j + 1); push(j, j + 1, false); }
      }
      done.push(n - 1 - i);
    }
  } else if (mode === 1) {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) { push(m, j); if (a[j] < a[m]) m = j; }
      swap(i, m); done.push(i); push(i, m, false);
    }
  } else {
    for (let i = 1; i < n; i++) {
      let j = i;
      while (j > 0) {
        push(j - 1, j);
        if (a[j - 1] > a[j]) { swap(j, j - 1); push(j - 1, j, false); j--; } else break;
      }
    }
  }
  for (let i = 0; i < n; i++) done.push(i);
  push(-1, -1, false);
  return f;
}

const dot = (bg: string, radius: string | number): CSSProperties => ({
  display: "inline-block", width: 10, height: 10, borderRadius: radius, background: bg, marginRight: 6,
});

export default function VisualizerPage() {
  const [tab, setTab] = useState<Tab>("sort");
  const [mode, setMode] = useState(0);
  const [step, setStep] = useState(-1);
  const [arr, setArr] = useState([64, 34, 25, 12, 22, 11, 90, 45]);
  const [frames, setFrames] = useState<SFrame[] | null>(null);
  const [nodes, setNodes] = useState<LLNode[]>(startNodes);
  const [val, setVal] = useState("");
  const [running, setRunning] = useState(false);
  const tm = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  const nextId = useRef(START_LIST.length + 1);

  const stop = () => {
    if (tm.current) clearInterval(tm.current);
    tm.current = null;
    setRunning(false);
  };

  useEffect(() => () => {
    if (tm.current) clearInterval(tm.current);
    timeouts.current.forEach(clearTimeout);
  }, []);

  const later = (fn: () => void, ms: number) => { timeouts.current.push(setTimeout(fn, ms)); };

  /** Advance step 0 → len at a fixed pace, stopping once the last frame is reached. */
  const play = (len: number, ms: number) => {
    stop();
    setStep(0);
    setRunning(true);
    let s = 0;
    tm.current = setInterval(() => {
      s += 1;
      if (s >= len) stop();
      setStep(s);
    }, ms);
  };

  const pickTab = (t: Tab) => { stop(); setTab(t); setMode(0); setStep(-1); setFrames(null); };
  const pickMode = (i: number) => { stop(); setMode(i); setStep(-1); setFrames(null); };

  const gFrames = useMemo(() => graphFrames(mode), [mode]);

  // ─── Linked list mutations (kept from the previous visualizer) ──────────────
  const addNode = () => {
    const v = parseInt(val, 10);
    if (Number.isNaN(v)) return;
    stop(); setStep(-1);
    const id = nextId.current++;
    setNodes(prev => [...prev, { id, v, fresh: true }]);
    setVal("");
    later(() => setNodes(prev => prev.map(n => (n.id === id ? { ...n, fresh: false } : n))), 1200);
  };
  const removeNode = (id: number) => {
    stop(); setStep(-1);
    setNodes(prev => prev.map(n => (n.id === id ? { ...n, leaving: true } : n)));
    later(() => setNodes(prev => prev.filter(n => n.id !== id)), 350);
  };

  // ─── Derived view state ─────────────────────────────────────────────────────
  let order: (string | number)[] = [];
  let status = "Ready";
  let note = "";

  if (tab === "list") {
    order = nodes.slice(0, Math.max(0, Math.min(step + 1, nodes.length))).map(n => n.v);
    status = step >= 0 && step < nodes.length ? "Traversing — O(n)" : "Ready";
    note = "O(n) time · O(1) space";
  }

  const isSvg = tab === "graph" || tab === "tree";
  let svgEdges: { k: string; x1: number; y1: number; x2: number; y2: number; hot: boolean }[] = [];
  let svgNodes: { l: string; x: number; y: number; cur: boolean; seen: boolean; inq: boolean }[] = [];

  if (tab === "graph") {
    const seq = gFrames.map(f => f.cur);
    const idx = (k: string) => seq.indexOf(k);
    const fr = step >= 0 && step < gFrames.length ? gFrames[step] : null;
    svgEdges = G_EDGES.map(([a, b]) => {
      const treeEdge = gFrames.some(f => (f.cur === b && f.parent === a) || (f.cur === a && f.parent === b));
      const hot = step >= 0 && treeEdge && idx(a) <= step && idx(b) <= step;
      return { k: a + b, x1: G_POS[a][0], y1: G_POS[a][1], x2: G_POS[b][0], y2: G_POS[b][1], hot };
    });
    svgNodes = Object.keys(G_POS).map(k => {
      const i = idx(k);
      return {
        l: k, x: G_POS[k][0], y: G_POS[k][1], cur: i === step, seen: step > i,
        inq: !!fr && i !== step && fr.frontier.includes(k),
      };
    });
    order = seq.slice(0, Math.max(0, Math.min(step + 1, seq.length)));
    if (fr) {
      const label = mode === 0 ? "Queue" : "Stack";
      status = `${label}: [${fr.frontier.join(", ")}]`;
    } else {
      status = mode === 0 ? "Queue-driven, from A" : "Stack-driven, from A";
    }
    note = "O(V + E) time · O(V) space";
  }

  if (tab === "tree") {
    const seq = T_SEQ[mode];
    const idx = (k: number) => seq.indexOf(k);
    svgEdges = T_EDGES.map(([a, b]) => {
      const hot = step >= 0 && idx(a) <= step && idx(b) <= step;
      return { k: `${a}-${b}`, x1: T_POS[a][0], y1: T_POS[a][1], x2: T_POS[b][0], y2: T_POS[b][1], hot };
    });
    svgNodes = Object.keys(T_POS).map(k => {
      const i = idx(+k);
      return { l: k, x: T_POS[k][0], y: T_POS[k][1], cur: i === step, seen: step > i, inq: false };
    });
    order = seq.slice(0, Math.max(0, Math.min(step + 1, seq.length)));
    status = T_RULE[mode];
    note = "O(n) time";
  }

  let bars: { k: number; v: number; h: number; cmp: boolean; dn: boolean }[] = [];
  if (tab === "sort") {
    const fr: SFrame = frames && step >= 0 ? frames[Math.min(step, frames.length - 1)] : { a: arr, x: -1, y: -1, d: [], cmp: false };
    const mx = Math.max(...fr.a);
    bars = fr.a.map((v, i) => ({ k: i, v, h: Math.round((v / mx) * 88), cmp: i === fr.x || i === fr.y, dn: fr.d.includes(i) }));
    const comparisons = frames && step >= 0 ? frames.slice(0, step + 1).filter(f => f.cmp).length : 0;
    status = "Comparisons: " + comparisons;
    note = mode === 2 ? "O(n²) worst · O(n) best" : "O(n²) time · O(1) space";
  }

  /** Coarse state for screen readers — changes only at Ready → Running → Done, never per frame. */
  const phase = running ? "Running" : step >= 0 ? "Done" : "Ready";

  const runLabel = tab === "sort" ? "Sort" : tab === "graph" ? "Run " + MODES.graph[mode] : "Traverse";

  const run = () => {
    if (tab === "sort") {
      const f = sortFrames(arr, mode);
      setFrames(f);
      play(f.length, 280);
    } else if (tab === "list") {
      if (nodes.length) play(nodes.length + 1, 500);
    } else {
      play(8, 650);
    }
  };
  const reset = () => {
    stop(); setStep(-1); setFrames(null);
    if (tab === "list") setNodes(startNodes());
  };
  const shuffle = () => {
    stop();
    setArr(Array.from({ length: 8 }, () => 10 + Math.floor(Math.random() * 90)));
    setStep(-1); setFrames(null);
  };

  const dly = (i: number, step = 0.05): CSSProperties => ({ "--d": `${(i * step).toFixed(2)}s` } as CSSProperties);
  const pad = (n: number) => (n < 10 ? "0" : "") + n;

  return (
    <PageShell blobs={BLOBS} className="pg-visualizer">
      <main className="wrap" style={{ paddingTop: 44, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 18 }}>
        <div data-reveal style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div className="eyebrow">Interactive</div>
            <h1 className="h tight" style={{ fontSize: "clamp(36px,4.6vw,60px)", fontWeight: 800, lineHeight: 1.02 }}>DSA Visualizer</h1>
            <p className="mut" style={{ margin: "8px 0 0", fontSize: 16 }}>Watch algorithms run step by step.</p>
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--faint)", letterSpacing: ".1em", textTransform: "uppercase" }}>{TABS.length} structures · {Object.values(MODES).flat().length} algorithms</span>
        </div>

        <div className="grid-cards stagger" aria-label="Visualization" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          {TABS.map(([k, n, p], i) => {
            const on = k === tab;
            return (
              <button
                key={k}
                aria-pressed={on}
                data-reveal
                className="card card-col lift tab-card"
                onClick={() => pickTab(k)}
                style={{ borderColor: on ? COLS[k] : "var(--bd)", boxShadow: on ? "0 18px 50px -18px " + COLS[k] : "none" }}
              >
                <span className="tab-head">
                  <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: COLS[k], flex: "none" }} />
                  <span className="h" style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.02em" }}>{n}</span>
                  <span className="tab-idx">{pad(i + 1)}</span>
                </span>
                <span className="mut push" style={{ display: "block", fontSize: 13 }}>{p}</span>
              </button>
            );
          })}
        </div>

        <section className="card" data-reveal style={{ padding: 0, overflow: "hidden" }}>
          <div className="vctl">
            <div className="vctl-group">
              {MODES[tab].map((n, i) => {
                const on = i === mode;
                return (
                  <button
                    key={n}
                    className="pill"
                    aria-pressed={on}
                    onClick={() => pickMode(i)}
                    style={{ background: on ? COLS[tab] : "transparent", color: on ? "#060913" : "var(--tx)", borderColor: on ? COLS[tab] : "var(--bd2)" }}
                  >
                    {n}
                  </button>
                );
              })}
              {tab === "list" && (
                <>
                  <label htmlFor="ll-val" className="sr-only">Node value</label>
                  <input
                    id="ll-val"
                    className="ll-val mono"
                    type="number"
                    inputMode="numeric"
                    value={val}
                    placeholder="Value"
                    onChange={e => setVal(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") addNode(); }}
                  />
                  <button className="pill" onClick={addNode} style={{ color: "var(--gt)", borderColor: "var(--bgold)" }}>+ Add node</button>
                </>
              )}
            </div>
            <div className="vctl-group">
              <span className="mono status">{status}</span>
              <span className="sr-only" aria-live="polite">{phase}</span>
              {tab === "sort" && <button className="pill" onClick={shuffle}>Randomize</button>}
              <button className="pill" onClick={reset} aria-label="Reset">Reset</button>
              <button className="go" onClick={run} disabled={running || (tab === "list" && nodes.length === 0)}>▶ {runLabel}</button>
            </div>
          </div>

          <div data-theme="dark" style={{ background: "radial-gradient(90% 100% at 50% 100%,#17214a,var(--pan2) 70%)" }}>
            <div key={tab} data-reveal="img" className="stage">
              <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
                {tab === "list" && (
                  <div className="mono" style={{ display: "flex", alignItems: "center", gap: 12, paddingBottom: 18, margin: "0 auto" }}>
                    <span className="viz-pop" style={{ color: "var(--gt)", fontSize: 12, flex: "none" }}>HEAD →</span>
                    {nodes.map((n, i) => {
                      const on = i === step, seen = step > i;
                      const bd = on ? "#f59e0b" : n.fresh ? "#34c98a" : seen ? "#34c98a" : "var(--bd2)";
                      return (
                        <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 12, flex: "none" }}>
                          <div className="ll-node" style={dly(i + 1, 0.06)}>
                            <div
                              className="sm"
                              style={{
                                width: 76, padding: "10px 0", textAlign: "center", borderRadius: 12,
                                border: `2px solid ${bd}`,
                                background: on ? "var(--tgold)" : n.fresh ? "var(--tgr)" : "var(--well)",
                                boxShadow: on ? "0 0 40px rgba(245,158,11,.6)" : "none",
                                transform: n.leaving ? "scale(.3)" : on ? "translateY(-10px) scale(1.08)" : "none",
                                opacity: n.leaving ? 0 : 1,
                              }}
                            >
                              <div style={{ fontSize: 10, color: "var(--mut)" }}>val</div>
                              <div style={{ fontSize: 22, fontWeight: 600, color: on ? "var(--gt)" : n.fresh ? "var(--gr)" : "var(--tx)" }}>{n.v}</div>
                              <div style={{ fontSize: 10, color: "var(--mut)" }}>next→</div>
                            </div>
                            <button className="ll-del" onClick={() => removeNode(n.id)} aria-label={`Delete node ${n.v} at index ${i}`}>×</button>
                            <div style={{ position: "absolute", left: 0, right: 0, bottom: -22, textAlign: "center", fontSize: 11, color: "var(--faint)" }}>[{i}]</div>
                          </div>
                          <span className="viz-pop" style={{ color: "var(--faint)", ...dly(i + 1, 0.06) }}>→</span>
                        </div>
                      );
                    })}
                    <span className="mut viz-pop" style={{ flex: "none", ...dly(nodes.length + 1, 0.06) }}>null</span>
                  </div>
                )}

                {isSvg && (
                  <svg role="img" aria-label={tab === "graph" ? "Graph with nodes A to G" : "Binary search tree rooted at 50"} viewBox="0 0 660 340" style={{ width: "100%", maxWidth: 720, height: "auto" }}>
                    {svgEdges.map((e, i) => (
                      <line key={e.k} className="viz-edge" pathLength="1" x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2}
                        style={{ stroke: e.hot ? "#f59e0b" : "var(--bd2)", strokeWidth: e.hot ? 4 : 2, transition: "stroke .3s, stroke-width .3s", ...dly(i + 2, 0.06) }} />
                    ))}
                    {svgNodes.map((n, i) => (
                      <g key={n.l} className="viz-g" style={dly(i, 0.06)}>
                        <circle
                          cx={n.x} cy={n.y} r={n.cur ? 30 : 25} strokeWidth={2.5}
                          style={{
                            fill: n.cur ? "#f59e0b" : n.inq ? "var(--tvi)" : n.seen ? "#34c98a" : "var(--well)",
                            stroke: n.cur ? "#ffd27a" : n.inq ? "var(--vi)" : n.seen ? "var(--gr)" : "var(--faint)",
                            transition: "all .3s",
                            filter: n.cur ? "drop-shadow(0 0 18px #f59e0b)" : "none",
                          }}
                        />
                        <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize={15} fontWeight={700} fontFamily="var(--font-mono), monospace" style={{ fill: n.cur || (n.seen && !n.inq) ? "#060913" : "var(--tx)" }}>{n.l}</text>
                      </g>
                    ))}
                  </svg>
                )}

                {tab === "sort" && (
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 280, width: "100%", maxWidth: 640 }}>
                    {bars.map((b, i) => (
                      <div key={b.k} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 6 }}>
                        <span className="mono count" style={{ fontSize: 13, color: b.cmp ? "var(--gt)" : "var(--mut2)" }}>{b.v}</span>
                        <div
                          className="sm viz-bar"
                          style={{
                            width: "100%", height: `${b.h}%`, borderRadius: "8px 8px 2px 2px",
                            background: b.cmp ? "linear-gradient(180deg,#ffd27a,#f59e0b)" : b.dn ? "linear-gradient(180deg,#6cf0b4,#1f9e68)" : "linear-gradient(180deg,#4a5a95,#27325e)",
                            boxShadow: b.cmp ? "0 0 34px rgba(245,158,11,.7)" : "none",
                            ...dly(i, 0.04),
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="foot">
            <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              <span style={{ fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--faint)", marginRight: 4 }}>Order</span>
              {order.length === 0 && <span className="mut" style={{ fontSize: 12 }}>—</span>}
              {order.map((o, i) => (
                <span key={i} className="chip count">{o}</span>
              ))}
            </div>
            <div className="mono mut legend">
              <span><i style={dot("#f59e0b", "50%")} />Current / comparing</span>
              <span><i style={dot("#34c98a", 2)} />Visited / sorted</span>
              {tab === "graph" && <span><i style={{ ...dot("var(--tvi)", "50%"), border: "1px solid var(--vi)" }} />In {mode === 0 ? "queue" : "stack"}</span>}
              <span className="count">{note}</span>
            </div>
          </div>
        </section>

        <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))" }}>
          {([
            ["Linked List", "var(--gt)", ["Insert Head: O(1)", "Insert Tail: O(n)", "Delete: O(n)", "Access: O(n)"]],
            ["Graph (BFS)", "var(--vi)", ["Time: O(V + E)", "Space: O(V)", "Uses: Queue", "Finds: Shortest path"]],
            ["Binary Tree", "var(--cy)", ["Insert: O(log n)", "Search: O(log n)", "Inorder = sorted", "Height: O(log n)"]],
            ["Bubble Sort", "var(--gr)", ["Best: O(n)", "Avg: O(n²)", "Worst: O(n²)", "Space: O(1) in-place"]],
          ] as [string, string, string[]][]).map(([t, c, lines]) => (
            <div key={t} data-reveal className="card card-col cx">
              <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 24 }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: c, flex: "none" }} />
                <div className="h" style={{ fontSize: 16, fontWeight: 600, letterSpacing: "-0.02em" }}>{t}</div>
              </div>
              <div className="mono mut">
                {lines.map((l, i) => <div key={l} className="cx-row"><span className="num">{pad(i + 1)}</span><span>{l}</span></div>)}
              </div>
            </div>
          ))}
        </div>
      </main>
    </PageShell>
  );
}
