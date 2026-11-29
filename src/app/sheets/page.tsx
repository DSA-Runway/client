import type { Metadata } from "next";
import { SUBTOPICS, type SubtopicDifficulty } from "@/lib/subtopics";
import { hasContent } from "@/content/manifest";
import SheetsView, { type SheetRow } from "./SheetsView";
import "./sheets.css";

export const metadata: Metadata = {
  title: "DSA sheets",
  description: "Problem lists you tick off as you go. The core sheet is open to everyone; the rest unlock with DSR points.",
};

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

const ROWS: SheetRow[] = CORE.flatMap(([title, id]) => {
  const meta = INDEX.get(id);
  return meta ? [{ id, title, topic: meta.topic, difficulty: meta.difficulty, hasLesson: hasContent(id) }] : [];
});

export default function SheetsPage() {
  return <SheetsView rows={ROWS} />;
}
