// ─── The core DSA sheet and what the learner has covered of it ───────────────
// The sheet page ticks problems off here; the dashboard reads the same record
// for the learning streak (the days a problem was ticked) and the learning path
// (a topic's score = how much of its sheet problems are ticked).
// Persistence: localStorage today — swap the storage functions for the backend later.

import { hasContent } from "@/content/manifest";
import { ALL_TOPICS } from "@/lib/curriculum";
import { todayStamp } from "@/lib/dsr";
import { SUBTOPICS, type SubtopicDifficulty } from "@/lib/subtopics";

export type SheetRow = { id: string; title: string; topic: string; difficulty: SubtopicDifficulty; hasLesson: boolean };

/** The core sheet: [display title, subtopic id]. Topic and level come from the curriculum. */
const CORE: [string, string][] = [
  ["Two Sum", "two-sum"],
  ["Kadane's Algorithm", "kadanes-algorithm"],
  ["Next Permutation", "next-permutation"],
  ["Set Matrix Zeroes", "set-matrix-zeroes"],
  ["Spiral Matrix", "print-the-matrix-in-spiral-manner"],
  ["3 Sum", "3-sum"],
  ["4 Sum", "4-sum"],
  ["Count Inversions", "count-inversions"],
  ["Generate Parentheses", "generate-parentheses"],
  ["Combination Sum I", "combination-sum"],
  ["Min Stack", "implement-min-stack"],
  ["Stock Span", "stock-span-problem"],
  ["Trapping Rainwater", "trapping-rainwater"],
  ["Largest Rectangle in a Histogram", "largest-rectangle-in-a-histogram"],
  ["Implement Queue using Stack", "implement-queue-using-stack"],
  ["LRU Cache", "lru-cache"],
  ["Sliding Window Maximum", "sliding-window-maximum"],
  ["Longest Substring Without Repeating Characters", "longest-substring-without-repeating-characters"],
  ["Minimum Window Substring", "minimum-window-substring"],
];

const INDEX = new Map<string, { topic: string; difficulty: SubtopicDifficulty }>();
for (const [topic, list] of Object.entries(SUBTOPICS)) {
  for (const s of list) INDEX.set(s.id, { topic, difficulty: s.difficulty });
}

export const CORE_SHEET: SheetRow[] = CORE.flatMap(([title, id]) => {
  const meta = INDEX.get(id);
  return meta ? [{ id, title, topic: meta.topic, difficulty: meta.difficulty, hasLesson: hasContent(id) }] : [];
});

// ─── Storage ────────────────────────────────────────────────────────────────

/** JSON array of the ticked problem ids. */
const DONE_KEY = "sheet-core-done-v1";
/** JSON object: ticked problem id → the local day ("YYYY-MM-DD") it was ticked. Feeds the streak. */
const DAYS_KEY = "sheet-core-days-v1";
const CHANGE_EVENT = "sheet-core-change";

/** For useSyncExternalStore: this tab's ticks and other tabs' writes. */
export function subscribeSheet(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
}

// The last list storage refused to take (private mode, quota): ticks still work for the visit.
let unsaved: string | null = null;

/** The stored list as text: a stable snapshot for useSyncExternalStore; parse it with parseDone. */
export function readDoneRaw(): string {
  if (unsaved !== null) return unsaved;
  try { return localStorage.getItem(DONE_KEY) ?? ""; } catch { return ""; }
}

export function parseDone(raw: string): Set<string> {
  try {
    const v: unknown = JSON.parse(raw || "[]");
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch { return new Set(); }
}

function readDays(): Record<string, string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(DAYS_KEY) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch { return {}; }
}

/** Tick or untick a problem. A tick is stamped with today; unticking takes its day back. */
export function toggleDone(id: string) {
  const done = parseDone(readDoneRaw());
  const days = readDays();
  if (done.has(id)) { done.delete(id); delete days[id]; }
  else { done.add(id); days[id] = todayStamp(); }
  const raw = JSON.stringify([...done]);
  try { localStorage.setItem(DONE_KEY, raw); unsaved = null; } catch { unsaved = raw; }
  try { localStorage.setItem(DAYS_KEY, JSON.stringify(days)); } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Problems ticked per local day ("YYYY-MM-DD" → count). */
export type SheetActivity = Record<string, number>;

/** Days on which sheet problems were ticked. Problems ticked before days were recorded have none. */
export function loadSheetActivity(): SheetActivity {
  const done = parseDone(readDoneRaw());
  const activity: SheetActivity = {};
  for (const [id, day] of Object.entries(readDays())) {
    if (done.has(id) && typeof day === "string") activity[day] = (activity[day] ?? 0) + 1;
  }
  return activity;
}

// ─── Learning path ──────────────────────────────────────────────────────────

/** A topic at or above this sheet score is passed: the path moves to a new topic. */
export const PASS_SCORE = 80;
/** Below the pass mark: from here up it is a minor revision, under it the topic is revised again. */
export const MINOR_REVISION_FROM = 50;

export type TopicScore = { topic: string; solved: number; total: number; score: number };
export type PathVerdict = "new" | "minor" | "again";
export type PathStep = TopicScore & {
  verdict: PathVerdict;
  /** Problems still to tick to reach PASS_SCORE. */
  toPass: number;
  /** The topic passed just before this one, if any. */
  passed: TopicScore | null;
};

/** Sheet topics in syllabus order, each scored 0 to 100 by the share of its sheet problems that are ticked. */
export function topicScores(done: Set<string>): TopicScore[] {
  return ALL_TOPICS.flatMap(t => {
    const rows = CORE_SHEET.filter(r => r.topic === t.name);
    if (!rows.length) return [];
    const solved = rows.filter(r => done.has(r.id)).length;
    return [{ topic: t.name, solved, total: rows.length, score: Math.round((solved / rows.length) * 100) }];
  });
}

/**
 * The learning path rule, fixed here until the backend scores learners:
 * walk the sheet's topics in order and stop at the first one under PASS_SCORE.
 * Untouched → it is the new topic; MINOR_REVISION_FROM or more → minor revision;
 * anything less → revise it again. null = every sheet topic is passed.
 */
export function nextOnPath(done: Set<string>): PathStep | null {
  const scores = topicScores(done);
  const i = scores.findIndex(s => s.score < PASS_SCORE);
  if (i < 0) return null;
  const at = scores[i];
  const verdict: PathVerdict = at.solved === 0 ? "new" : at.score >= MINOR_REVISION_FROM ? "minor" : "again";
  let toPass = 0;
  while (Math.round(((at.solved + toPass) / at.total) * 100) < PASS_SCORE) toPass++;
  return { ...at, verdict, toPass, passed: i > 0 ? scores[i - 1] : null };
}
