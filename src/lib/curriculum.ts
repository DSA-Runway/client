import { SUBTOPICS, type SubtopicDifficulty } from "./subtopics";
import { CONTENT_IDS } from "@/content/manifest";

/**
 * The one curriculum. Every page that lists topics or quotes a count
 * (landing, /topics, dashboard) derives it from here — no literals.
 */
export type Topic = { name: string; difficulty: SubtopicDifficulty; score: number; problems: string[] };
export type Category = { category: string; color: string; topics: Topic[] };

const t = (name: string, difficulty: SubtopicDifficulty, score: number, problems: string[]): Topic => ({ name, difficulty, score, problems });

/** `score > 0` = done (mock until progress comes from the backend). */
export const CURRICULUM: Category[] = [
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
    // "Binary Search" lives in Fundamentals; searching is covered there, so it is not repeated here.
    category: "Algorithms", color: "var(--pk)", topics: [
      t("Sorting", "Medium", 0, ["Merge Sort", "Quick Sort", "Counting Sort"]),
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

/** Every topic, flat, in syllabus order (names are unique). */
export const ALL_TOPICS: Topic[] = CURRICULUM.flatMap(c => c.topics);
export const TOPIC_NAMES: string[] = [...new Set(ALL_TOPICS.map(x => x.name))];
export const TOPIC_COUNT = TOPIC_NAMES.length;

/** Topics that already have a subtopic list (the "13 topics" the landing page quotes). */
export const AUTHORED_TOPIC_COUNT = Object.keys(SUBTOPICS).length;
/** Distinct subtopic ids across every topic. */
export const SUBTOPIC_COUNT = new Set(Object.values(SUBTOPICS).flat().map(s => s.id)).size;
/** Subtopics with an authored lesson. */
export const LESSON_COUNT = CONTENT_IDS.length;

export const DONE_TOPICS: Topic[] = ALL_TOPICS.filter(x => x.score > 0);
export const doneCount = () => DONE_TOPICS.length;

const CATEGORY_OF = new Map<string, Category>();
for (const c of CURRICULUM) for (const x of c.topics) if (!CATEGORY_OF.has(x.name)) CATEGORY_OF.set(x.name, c);

/** The category a topic belongs to, or undefined for an unknown name. */
export const categoryOf = (topicName: string): Category | undefined => CATEGORY_OF.get(topicName);

if (process.env.NODE_ENV !== "production" && TOPIC_NAMES.length !== ALL_TOPICS.length) {
  const dups = ALL_TOPICS.map(x => x.name).filter((n, i, a) => a.indexOf(n) !== i);
  throw new Error(`CURRICULUM has duplicate topic names: ${dups.join(", ")}`);
}
