"use client";

import { useState } from "react";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { SUBTOPICS, groupSubtopics, type SubtopicDifficulty } from "@/lib/subtopics";
import { hasContent } from "@/content/manifest";
import "./topics.css";

type Topic = { name: string; difficulty: SubtopicDifficulty; score: number; problems: string[] };
type Category = { category: string; color: string; topics: Topic[] };

const t = (name: string, difficulty: SubtopicDifficulty, score: number, problems: string[]): Topic => ({ name, difficulty, score, problems });

/** Topics-page curriculum. `score > 0` = done (mock until progress comes from the backend). */
const CURRICULUM: Category[] = [
  {
    category: "Fundamentals", color: "var(--gt)", topics: [
      t("Basics", "Easy", 0, ["Input / Output", "Loops", "Functions"]),
      t("Pattern Printing", "Easy", 0, ["Star Patterns", "Number Patterns", "Alphabet Patterns"]),
      t("Arrays", "Easy", 92, ["Two Sum", "Maximum Subarray", "Rotate Array"]),
      t("Basic Sorting Algorithms", "Easy", 0, ["Selection Sort", "Bubble Sort", "Insertion Sorting"]),
      t("Strings", "Easy", 88, ["Reverse String", "Valid Palindrome", "Anagram Check"]),
      t("Basic Recursion", "Easy", 0, ["Factorial", "Fibonacci", "Sum of First N"]),
      t("Binary Search", "Medium", 0, ["Lower Bound", "Koko Eating Bananas", "Median of 2 Sorted Arrays"]),
      t("Advanced Recursion", "Hard", 0, ["Subsequences", "Combination Sum", "Tower of Hanoi"]),
      t("Bit Manipulation", "Hard", 0, ["Count Bits", "Single Number", "Power of Two"]),
    ],
  },
  {
    category: "Linear Structures", color: "var(--vi)", topics: [
      t("Linked Lists", "Easy", 78, ["Reverse LL", "Detect Cycle", "Merge Sorted Lists"]),
      t("Stacks", "Medium", 83, ["Valid Parentheses", "Min Stack", "Daily Temperatures"]),
      t("Queues", "Medium", 0, ["Implement Queue", "Sliding Window Max", "BFS Basics"]),
      t("Deque", "Hard", 0, ["Sliding Window", "K-th Largest", "Monotonic Deque"]),
    ],
  },
  {
    category: "Trees", color: "var(--cy)", topics: [
      t("Binary Trees", "Medium", 0, ["Inorder Traversal", "Level Order", "Max Depth"]),
      t("Binary Search Tree", "Medium", 0, ["Search BST", "Insert/Delete", "Validate BST"]),
      t("AVL Trees", "Hard", 0, ["Rotations", "Balance Factor", "Self-balancing"]),
      t("Heaps", "Hard", 0, ["K-th Largest", "Merge K Lists", "Heap Sort"]),
      t("Tries", "Hard", 0, ["Implement Trie", "Word Search", "Prefix Search"]),
    ],
  },
  {
    category: "Graphs", color: "var(--gr)", topics: [
      t("BFS / DFS", "Medium", 0, ["Number of Islands", "Word Ladder", "Connected Components"]),
      t("Shortest Path", "Hard", 0, ["Dijkstra", "Bellman-Ford", "Floyd-Warshall"]),
      t("Topological Sort", "Hard", 0, ["Course Schedule", "Alien Dictionary", "Job Scheduling"]),
      t("MST", "Hard", 0, ["Kruskal's", "Prim's", "Min Cost to Connect"]),
    ],
  },
  {
    category: "Algorithms", color: "var(--pk)", topics: [
      t("Sorting", "Medium", 0, ["Merge Sort", "Quick Sort", "Counting Sort"]),
      t("Binary Search", "Medium", 0, ["Search in Rotated", "Find Peak", "Sqrt(x)"]),
      t("Sliding Window & Two Pointer", "Hard", 0, ["Longest Substring Without Repeating", "Fruit Into Baskets", "Minimum Window Substring"]),
      t("Divide & Conquer", "Hard", 0, ["Merge Sort", "Karatsuba", "Closest Pair"]),
      t("Greedy", "Hard", 0, ["Activity Selection", "Huffman Coding", "Coin Change"]),
    ],
  },
  {
    category: "Advanced", color: "var(--gt)", topics: [
      t("Dynamic Programming", "Hard", 0, ["0/1 Knapsack", "LCS", "Edit Distance"]),
      t("Backtracking", "Hard", 0, ["N-Queens", "Sudoku", "Subset Sum"]),
      t("Segment Trees", "Hard", 0, ["Range Query", "Lazy Propagation", "Point Update"]),
    ],
  },
];

const DC: Record<SubtopicDifficulty, [string, string]> = {
  Easy: ["var(--gr)", "var(--tgr)"],
  Medium: ["var(--gt)", "var(--tgold)"],
  Hard: ["var(--rd)", "var(--tpk)"],
};

const FILTERS = ["All", "done", "todo", "Easy", "Medium", "Hard"] as const;
type Filter = (typeof FILTERS)[number];
const FC: Record<Filter, string> = { All: "#f59e0b", done: "#34c98a", todo: "#f59e0b", Easy: "#34c98a", Medium: "#f59e0b", Hard: "#f87171" };

const TOTAL = CURRICULUM.reduce((a, c) => a + c.topics.length, 0);
const DONE = CURRICULUM.reduce((a, c) => a + c.topics.filter(x => x.score > 0).length, 0);
const PCT = Math.round((DONE / TOTAL) * 100);
const RING = 2 * Math.PI * 23;

export default function TopicsPage() {
  const [filter, setFilter] = useState<Filter>("All");
  const [q, setQ] = useState("");
  // keyed by "<category>/<topic>" — Binary Search appears in two categories
  const [open, setOpen] = useState<string | null>("Fundamentals/Arrays");

  const query = q.trim().toLowerCase();
  const cats = CURRICULUM.map(c => ({
    ...c,
    shown: c.topics.filter(x => {
      if (query && !x.name.toLowerCase().includes(query)) return false;
      if (filter === "done") return x.score > 0;
      if (filter === "todo") return !x.score;
      return filter === "All" || x.difficulty === filter;
    }),
  })).filter(c => c.shown.length);
  const empty = cats.length === 0;

  return (
    <PageShell className="pg-topics">
      <main className="wrap" style={{ paddingTop: 44, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 22 }}>
        <div className="rise" style={{ display: "flex", flexWrap: "wrap", gap: 20, justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div className="eyebrow">DSA Curriculum</div>
            <h1 className="h" style={{ fontSize: "clamp(40px,5vw,68px)", fontWeight: 800 }}>All <span className="grad">Topics</span></h1>
            <p className="mut" style={{ margin: "4px 0 0" }}>{DONE} of {TOTAL} topics completed</p>
          </div>
          <div className="card" style={{ padding: "14px 20px", display: "flex", alignItems: "center", gap: 14 }}>
            <svg role="img" aria-label={`Progress ring: ${PCT}% complete`} width="56" height="56" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r="23" fill="none" strokeWidth="6" style={{ stroke: "var(--line)" }} />
              <circle cx="28" cy="28" r="23" fill="none" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round"
                strokeDasharray={`${((PCT / 100) * RING).toFixed(1)} ${RING.toFixed(1)}`} transform="rotate(-90 28 28)" />
              <text x="28" y="32" textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: "var(--tx)" }}>{PCT}%</text>
            </svg>
            <div>
              <div className="h mono" style={{ fontSize: 22, fontWeight: 700 }}>{DONE}/{TOTAL}</div>
              <div className="mut" style={{ fontSize: 13 }}>Completed</div>
            </div>
          </div>
        </div>

        <div className="rise" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", animationDelay: ".1s" }}>
          <label htmlFor="tq" className="sr-only">Search topics</label>
          <input id="tq" className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="Search topics..." style={{ flex: "1 1 260px", maxWidth: 360 }} />
          {FILTERS.map(n => {
            const on = n === filter;
            return (
              <button key={n} className="pill" aria-pressed={on} onClick={() => setFilter(n)}
                style={{ background: on ? FC[n] : "transparent", color: on ? "#060913" : "var(--tx)", borderColor: on ? FC[n] : "var(--bd2)" }}>
                {n}
              </button>
            );
          })}
        </div>

        {empty && (
          <div className="card" style={{ padding: 48, textAlign: "center" }}>
            <p className="mut" style={{ margin: "0 0 12px" }}>
              {query ? `No topics found matching "${q}"` : "No topics match this filter"}
            </p>
            <button className="pill" onClick={() => { setQ(""); setFilter("All"); }}>Clear filters</button>
          </div>
        )}

        {cats.map(c => (
          <section key={c.category}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "10px 0 14px" }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: c.color, boxShadow: `0 0 16px ${c.color}` }} />
              <h2 className="h" style={{ fontSize: 24, fontWeight: 700 }}>{c.category}</h2>
              <span className="mono mut" style={{ fontSize: 12 }}>{c.topics.filter(x => x.score > 0).length}/{c.topics.length} done</span>
              <span style={{ flex: 1, height: 1, background: "var(--bd)" }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 14 }}>
              {c.shown.map(topic => {
                const key = `${c.category}/${topic.name}`;
                const subs = SUBTOPICS[topic.name];
                const isOpen = open === key;
                const wide = isOpen && !!subs;
                const done = topic.score > 0;
                const [dc, dbg] = DC[topic.difficulty];
                let n = 0;
                return (
                  <div key={key} className="card lift" style={{ padding: 18, gridColumn: wide ? "1 / -1" : "auto", borderColor: isOpen ? "#f59e0b" : "var(--bd)" }}>
                    <button onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, width: "100%", background: "none", border: 0, padding: 0, textAlign: "left", minHeight: 44 }}>
                      <span className="h" style={{ fontSize: 18, fontWeight: 600 }}>{topic.name}</span>
                      <span className="mono" style={{ fontSize: 11, padding: "3px 10px", borderRadius: 99, background: dbg, color: dc }}>{topic.difficulty}</span>
                    </button>

                    {done ? (
                      <div style={{ marginTop: 8 }}>
                        <div className="mono" style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                          <span style={{ color: "var(--gr)" }}>✓ Done · Score</span><span>{topic.score}%</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 99, background: "var(--line)", marginTop: 6 }}>
                          <div style={{ height: "100%", width: `${topic.score}%`, borderRadius: 99, background: c.color }} />
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                        <span className="mut" style={{ fontSize: 13 }}>{subs ? `${subs.length} subtopics` : `${topic.problems.length} problems`}</span>
                        <Link href="/learn" style={{ fontSize: 13, fontWeight: 700, padding: "10px 0" }}>▶ Start</Link>
                      </div>
                    )}

                    {isOpen && subs && (
                      <>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 18, marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--bd)" }}>
                          {groupSubtopics(subs).map(g => (
                            <div key={g.difficulty}>
                              <div className="mono" style={{ fontSize: 11, color: DC[g.difficulty][0], marginBottom: 6 }}>{g.difficulty} · {g.items.length} subtopics</div>
                              {g.items.map(sub => {
                                n++;
                                const idx = (n < 10 ? "0" : "") + n;
                                const rowStyle: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, color: "var(--tx)" };
                                return hasContent(sub.id) ? (
                                  <Link key={sub.id} href={`/lesson/${sub.id}`} className="sub-row" style={rowStyle}>
                                    <span className="mono mut" style={{ fontSize: 12 }}>{idx}</span>
                                    <span style={{ flex: 1 }}>{sub.title}</span>
                                    <span title="Lesson content authored" aria-label="Lesson content authored" style={{ width: 8, height: 8, flex: "none", borderRadius: "50%", background: "#34c98a", boxShadow: "0 0 10px #34c98a" }} />
                                  </Link>
                                ) : (
                                  <div key={sub.id} className="sub-row" style={{ ...rowStyle, color: "var(--mut2)" }}>
                                    <span className="mono mut" style={{ fontSize: 12 }}>{idx}</span>
                                    <span style={{ flex: 1 }}>{sub.title}</span>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                        <p className="mut" style={{ fontSize: 13, margin: "10px 0 0" }}>
                          All {subs.length} subtopics in this topic; {subs.filter(s => hasContent(s.id)).length} have lessons. Green dot = lesson content authored — click one to open it.
                        </p>
                      </>
                    )}

                    {isOpen && !subs && (
                      <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--bd)" }}>
                        <div className="mono" style={{ fontSize: 11, color: "var(--mut)", marginBottom: 4 }}>Problems · subtopics coming soon</div>
                        {topic.problems.map(p => (
                          <Link key={p} href="/learn" className="prob-row" style={{ display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, color: "var(--tx)" }}>
                            <span style={{ width: 6, height: 6, flex: "none", borderRadius: "50%", background: c.color }} />
                            <span style={{ flex: 1 }}>{p}</span>
                            <span className="mut" aria-hidden="true">↗</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        <div className="card" style={{ padding: 28, display: "flex", flexWrap: "wrap", gap: 18, justifyContent: "space-between", alignItems: "center", borderColor: "var(--bgold)", background: "var(--tgold)" }}>
          <div>
            <div className="h" style={{ fontSize: 24, fontWeight: 700 }}>Ready to level up?</div>
            <div className="mut">Your AI tutor is waiting. Pick a topic and start learning.</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link className="ghost" href="/visualizer">Visualize</Link>
            <Link className="btn" href="/learn">Start Learning ›</Link>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
