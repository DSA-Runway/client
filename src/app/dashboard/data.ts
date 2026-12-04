import { ALL_TOPICS, CURRICULUM, DONE_TOPICS, TOPIC_COUNT } from "@/lib/curriculum";

/**
 * Dashboard figures. Whatever the curriculum knows is derived from it; the rest
 * is sample data (flagged on screen with <SampleTag />) until sessions, scores and
 * streaks come from the backend. The sample numbers are kept consistent with
 * the curriculum: the topics that are done are the ones the curriculum marks done.
 */

/* ─── From the curriculum ─── */
export const TOPICS_DONE = DONE_TOPICS.length;
export const TOPICS_PCT = Math.round((TOPICS_DONE / TOPIC_COUNT) * 100);

/* ─── Sample ─── (the streak is not here: it is real, from the core sheet — see heatmap.ts) */
export const AVG_SCORE = 85;
export const AVG_SCORE_GAIN = 6;

const mastery = (pct: number) => (pct >= 90 ? "Expert" : pct >= 75 ? "Advanced" : pct >= 40 ? "Learning" : "Beginner");

/** Whole categories still under way (none of their topics is done yet). */
const CATEGORY_PROGRESS: Record<string, number> = { Trees: 45, Graphs: 30 };

export type ProgressRow = { name: string; pct: number; level: string };
/** Done topics with their curriculum score, best first, then the categories under way. */
export const PROGRESS: ProgressRow[] = [
  ...DONE_TOPICS.map(t => ({ name: t.name, pct: t.score })).sort((a, b) => b.pct - a.pct),
  ...CURRICULUM.flatMap(c => (c.category in CATEGORY_PROGRESS ? [{ name: c.category, pct: CATEGORY_PROGRESS[c.category] }] : [])),
].map(r => ({ ...r, level: mastery(r.pct) }));

export const RECOMMENDED = [
  { topic: "Merge Sort", meta: "Medium · 20 min" },
  { topic: "Graph BFS", meta: "Hard · 35 min" },
];
export const LOCKED = [
  { topic: "Dijkstra's Algorithm", meta: "Locked · 45 min" },
  { topic: "DP — Knapsack", meta: "Locked · 40 min" },
];

/** Two readings a month, oldest first, on a 0 to 100 scale. */
export const ACTIVITY = {
  months: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
  values: [28, 46, 30, 63, 56, 82, 71, 90, 66, 76, 92, 72],
};

export const SOLVED = [
  { label: "Easy", pip: "pE", n: 18 },
  { label: "Medium", pip: "pM", n: 22 },
  { label: "Hard", pip: "pH", n: 10 },
] as const;

const arraysScore = ALL_TOPICS.find(t => t.name === "Arrays")?.score ?? 0;
const graphs = CURRICULUM.find(c => c.category === "Graphs");

/** `streak` is the learner's current streak in days; the other achievements are sample. */
export const achievements = (streak: number) => [
  { title: "First Steps", how: "Complete first session", earned: true },
  { title: "Array Master", how: "90%+ in Arrays", earned: arraysScore >= 90 },
  { title: "Streak Keeper", how: "7-day streak", earned: streak >= 7 },
  { title: "Graph Explorer", how: "Complete all Graph topics", earned: !!graphs && graphs.topics.every(t => t.score > 0) },
  { title: "DP Warrior", how: "Solve 10 DP problems", earned: false },
  { title: "Speed Coder", how: "Solve in under 5 min", earned: false },
];
