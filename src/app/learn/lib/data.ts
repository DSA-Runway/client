// Static data + persistence for the Learn workspace (moved out of page.tsx).

export type AgentId = "teacher" | "assessment" | "feedback" | "hint";
export type ChatAction = { label: string; href: string };
export type Msg = {
  id: number;
  role: "user" | "ai";
  content: string;
  agent?: string;
  agentColor?: string;
  timestamp: string;
  codeBlock?: string;
  /** "system" = error / status line rather than a tutor answer */
  kind?: "system";
  /** small italic note under the reply, e.g. "(moved the visual lesson to step 3)" */
  note?: string;
  /** link chips rendered under the message */
  actions?: ChatAction[];
};
export type TermLine = { type: "cmd" | "out" | "err" | "sys"; text: string };
export type PlayFile = { id: string; name: string; lang: string; content: string };
export type LastRun = { fileName: string; langId: string; ms: number; exitCode: number; ok: boolean; stdout: string; errText: string };

// Curriculum tree — colours are design tokens.
export const TOPICS_SIDEBAR = [
  { category: "Fundamentals",      color: "var(--gt)", items: ["Arrays", "Strings", "Basic Recursion", "Advanced Recursion", "Bit Manipulation"] },
  { category: "Linear Structures", color: "var(--cy)", items: ["Linked Lists", "Stacks", "Queues", "Deque"] },
  { category: "Trees",             color: "var(--gr)", items: ["Binary Trees", "BST", "AVL Trees", "Heaps", "Tries"] },
  { category: "Graphs",            color: "var(--vi)", items: ["BFS / DFS", "Shortest Path", "Topological Sort", "MST"] },
  { category: "Algorithms",        color: "var(--gt)", items: ["Sorting", "Searching", "Divide & Conquer", "Greedy"] },
  { category: "Advanced",          color: "var(--pk)", items: ["Dynamic Programming", "Backtracking", "Segment Trees"] },
];

// `prefix` steers the single backend tutor toward each agent's behaviour; it is never shown in the UI.
export const AGENTS: { id: AgentId; label: string; color: string; desc: string; file: string; prefix: string }[] = [
  { id: "teacher",    label: "Teacher",  color: "var(--vi)", desc: "Explain concepts", file: "teacher.dsa",  prefix: "" },
  { id: "assessment", label: "Assess",   color: "var(--cy)", desc: "Quiz & evaluate",  file: "assess.dsa",   prefix: "Quiz me with one question about this step, then wait for my answer: " },
  { id: "feedback",   label: "Feedback", color: "var(--gr)", desc: "Review mistakes",  file: "feedback.dsa", prefix: "Review my reasoning and point out mistakes: " },
  { id: "hint",       label: "Hint",     color: "var(--gt)", desc: "Guided nudge",     file: "hint.dsa",     prefix: "Give me only a hint, not the full answer: " },
];

export const toSlug = (s: string) => s.toLowerCase().replace(/ \//g, "").replace(/ /g, "-");

// ─── Terminal themes ─────────────────────────────────────────────────────────
export const TERM_THEMES = [
  { id: "midnight", label: "Midnight", bg: "#0d1117", border: "#21262d", inputBg: "#161b22", cmd: "#f2cc60", out: "#e6edf3", err: "#ff7b72", sys: "#8b949e", ok: "#3fb950" },
  { id: "dracula",  label: "Dracula",  bg: "#282a36", border: "#44475a", inputBg: "#1e1f29", cmd: "#ffb86c", out: "#f8f8f2", err: "#ff5555", sys: "#6272a4", ok: "#50fa7b" },
  { id: "paper",    label: "Paper",    bg: "#fffdf5", border: "#e8e4d5", inputBg: "#f5f2e8", cmd: "#b45309", out: "#1f2937", err: "#dc2626", sys: "#6b7280", ok: "#047857" },
  { id: "matrix",   label: "Matrix",   bg: "#010b01", border: "#0c2b0c", inputBg: "#041704", cmd: "#facc15", out: "#22c55e", err: "#f87171", sys: "#15803d", ok: "#4ade80" },
];
export type TermTheme = (typeof TERM_THEMES)[number];
export const TERM_THEME_KEY = "dsr-term-theme";

// ─── Playground languages ────────────────────────────────────────────────────
export const LANGS = [
  {
    id: "cpp", file: "main.cpp", label: "C++", wb: "C++", fallback: "gcc-13.2.0", exts: [".cpp", ".cc", ".cxx"], color: "#659ad2",
    runCmd: (f: string) => `g++ ${f} -o main && ./main`,
    code: `#include <bits/stdc++.h>
using namespace std;

// DSARunway — Binary Search playground
int binarySearch(vector<int>& a, int target) {
    int lo = 0, hi = (int)a.size() - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int main() {
    vector<int> arr = {2, 5, 8, 12, 16, 23, 38, 56, 72, 91};
    cout << "Index of 23 -> " << binarySearch(arr, 23) << endl;
    return 0;
}`,
  },
  {
    id: "python", file: "main.py", label: "Python", wb: "Python", fallback: "cpython-3.14.0", exts: [".py"], color: "#ffd343",
    runCmd: (f: string) => `python3 ${f}`,
    code: `# DSARunway — Linked List playground
class Node:
    def __init__(self, data):
        self.data, self.next = data, None

def traverse(head):
    out = []
    while head:
        out.append(str(head.data))
        head = head.next
    return " -> ".join(out) + " -> None"

head = Node(12)
head.next = Node(8)
head.next.next = Node(23)
print(traverse(head))`,
  },
  {
    id: "java", file: "Main.java", label: "Java", wb: "Java", fallback: "openjdk-jdk-22+36", exts: [".java"], color: "#f89820",
    runCmd: (f: string) => `javac ${f} && java Main`,
    code: `// DSARunway — Stack playground
import java.util.*;

public class Main {
    public static void main(String[] args) {
        Deque<Integer> stack = new ArrayDeque<>();
        for (int x : new int[]{1, 2, 3, 4, 5}) stack.push(x);
        System.out.print("Popping: ");
        while (!stack.isEmpty()) System.out.print(stack.pop() + " ");
        System.out.println();
    }
}`,
  },
  {
    id: "javascript", file: "main.js", label: "JavaScript", wb: "JavaScript", fallback: "nodejs-20.17.0", exts: [".js", ".mjs"], color: "#f7df1e",
    runCmd: (f: string) => `node ${f}`,
    code: `// DSARunway — Two Sum playground
function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}

console.log("twoSum([2,7,11,15], 9) ->", twoSum([2, 7, 11, 15], 9));`,
  },
];

export type Lang = (typeof LANGS)[number];

export const DEFAULT_FILES: PlayFile[] = LANGS.map(l => ({ id: `seed-${l.id}`, name: l.file, lang: l.id, content: l.code }));

export const langForFilename = (name: string) => LANGS.find(l => l.exts.some(e => name.toLowerCase().endsWith(e)));
export const langById = (id: string) => LANGS.find(l => l.id === id) ?? LANGS[0];

// Persistence layer — localStorage today; swap these two for the S3-backed API later.
export type PlaygroundData = { files: PlayFile[]; openIds: string[]; activeId: string };
const PLAYGROUND_KEY = "dsr-playground-v1";
export function loadPlayground(): PlaygroundData | null {
  try {
    const raw = localStorage.getItem(PLAYGROUND_KEY);
    if (!raw) return null;
    const d: unknown = JSON.parse(raw);
    if (!d || typeof d !== "object") return null;
    const obj = d as { files?: unknown; openIds?: unknown; activeId?: unknown };
    if (!Array.isArray(obj.files)) return null;
    // drop anything malformed so a corrupt entry can't break the page
    const seen = new Set<string>();
    const files = obj.files.filter((f): f is PlayFile => {
      if (!f || typeof f !== "object") return false;
      const x = f as Record<string, unknown>;
      const ok = typeof x.id === "string" && typeof x.name === "string" && typeof x.lang === "string" && typeof x.content === "string"
        && LANGS.some(l => l.id === x.lang) && !seen.has(x.id);
      if (ok) seen.add(x.id as string);
      return ok;
    }).map(f => ({ id: f.id, name: f.name, lang: f.lang, content: f.content }));
    if (files.length === 0) return null;
    const openIds = Array.isArray(obj.openIds) ? obj.openIds.filter((id): id is string => typeof id === "string" && seen.has(id)) : files.map(f => f.id);
    const activeId = typeof obj.activeId === "string" && seen.has(obj.activeId) ? obj.activeId : (openIds[0] ?? files[0].id);
    return { files, openIds, activeId };
  } catch { return null; }
}
export function savePlayground(data: PlaygroundData) {
  try { localStorage.setItem(PLAYGROUND_KEY, JSON.stringify(data)); } catch {}
}

// ─── Chat ────────────────────────────────────────────────────────────────────
export const INITIAL_MESSAGES: Msg[] = [{
  id: 1, role: "ai",
  content: "Hello! I'm your DSARunway tutor. I use a Socratic approach — I'll guide you with questions rather than giving direct answers, helping you build genuine understanding.\n\nWhat topic would you like to explore today? You can also upload a document, image of your handwritten solution, or speak to me!",
  agent: "Orchestrator", agentColor: "var(--gt)", timestamp: "Just now",
}];

export const QUICK_PROMPTS = [
  "Explain Linked Lists with an example",
  "How does BFS differ from DFS?",
  "I'm stuck on a DP problem — help?",
  "Quiz me on Binary Trees",
  "What's the time complexity of merge sort?",
];
