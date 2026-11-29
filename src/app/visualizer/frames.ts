/**
 * The visualizer's engine: `build(kind, algo, data)` runs an algorithm to the end
 * and returns every step as a frame. Pure and DOM-free, so the player only ever
 * moves an index through the result. Frame 0 is always the untouched starting
 * state and the last frame is the finished one.
 */

export type Structure = "list" | "graph" | "tree" | "sort";
export type Algo =
  | "traverse"
  | "bfs" | "dfs"
  | "inorder" | "preorder" | "postorder"
  | "bubble" | "selection" | "insertion";

/** A value with a stable identity, so equal values stay distinguishable. */
export type Item = { id: number; v: number };
export type NodeKey = string | number;

type Step = {
  /** Index of the code line to highlight, or -1 for none. */
  line: number;
  msg: string;
};

export type ListFrame = Step & {
  kind: "list";
  /** Index the pointer is on; -1 before the start, `length` once it is null. */
  cur: number;
  /** How many nodes have been visited so far. */
  visited: number;
  /** True while the pointer is following `next` out of `cur`. */
  hop: boolean;
};

export type NodeFrame = Step & {
  kind: "graph" | "tree";
  cur: NodeKey | null;
  /** Nodes in the order they were visited. */
  visited: NodeKey[];
  /** Graph: the queue (front first) or stack (top last). Tree: the call stack, root first. */
  waiting: NodeKey[];
};

export type SortFrame = Step & {
  kind: "sort";
  /** Item ids from left to right. */
  order: number[];
  /** Ids of the items being compared or moved. */
  active: number[];
  /** Ids of the items in their final position. */
  done: number[];
  comparisons: number;
  swaps: number;
};

export type Frame = ListFrame | NodeFrame | SortFrame;

export type AlgoDef = {
  id: Algo;
  name: string;
  /** What the Run button says. */
  run: string;
  /** The listing shown beside the stage; frames point into it by line index. */
  code: string[];
  /** Complexity line for the legend row. */
  note: string;
};

const TREE_NOTE = "Every node is printed once: O(n)";
const GRAPH_NOTE = "O(V + E) time · O(V) space";

export const STRUCTURES: { id: Structure; name: string; blurb: string }[] = [
  { id: "list", name: "Linked list", blurb: "Node traversal & pointer manipulation" },
  { id: "graph", name: "Graph", blurb: "BFS / DFS traversal" },
  { id: "tree", name: "Binary tree", blurb: "Inorder / Preorder / Postorder" },
  { id: "sort", name: "Sorting", blurb: "Bubble / Selection / Insertion" },
];

export const ALGORITHMS: Record<Structure, AlgoDef[]> = {
  list: [
    {
      id: "traverse", name: "Traverse", run: "Traverse", note: "Traversal: O(n) time · O(1) space",
      code: ["node = head", "while node:", "    visit(node)", "    node = node.next"],
    },
  ],
  graph: [
    {
      id: "bfs", name: "BFS", run: "Run BFS", note: GRAPH_NOTE,
      code: ["queue = [start]", "while queue:", "    node = queue.pop(0)", "    visit(node)", "    queue += unvisited neighbours"],
    },
    {
      id: "dfs", name: "DFS", run: "Run DFS", note: GRAPH_NOTE,
      code: ["stack = [start]", "while stack:", "    node = stack.pop()", "    visit(node)", "    stack += unvisited neighbours"],
    },
  ],
  tree: [
    { id: "inorder", name: "Inorder", run: "Traverse", note: TREE_NOTE, code: ["traverse(node.left)", "print(node.val)", "traverse(node.right)"] },
    { id: "preorder", name: "Preorder", run: "Traverse", note: TREE_NOTE, code: ["print(node.val)", "traverse(node.left)", "traverse(node.right)"] },
    { id: "postorder", name: "Postorder", run: "Traverse", note: TREE_NOTE, code: ["traverse(node.left)", "traverse(node.right)", "print(node.val)"] },
  ],
  sort: [
    {
      id: "bubble", name: "Bubble", run: "Sort", note: "O(n²) time · O(1) space",
      code: ["for i in range(n - 1):", "    for j in range(n - 1 - i):", "        if a[j] > a[j + 1]:", "            swap(a[j], a[j + 1])"],
    },
    {
      id: "selection", name: "Selection", run: "Sort", note: "O(n²) time · O(1) space",
      code: ["for i in range(n - 1):", "    m = i", "    for j in range(i + 1, n):", "        if a[j] < a[m]: m = j", "    swap(a[i], a[m])"],
    },
    {
      id: "insertion", name: "Insertion", run: "Sort", note: "O(n²) worst · O(n) best",
      code: ["for i in range(1, n):", "    j = i", "    while j > 0 and a[j - 1] > a[j]:", "        swap(a[j - 1], a[j])", "        j -= 1"],
    },
  ],
};

/** The algorithm definition for a structure, falling back to its first one. */
export function algoDef(kind: Structure, algo: Algo): AlgoDef {
  return ALGORITHMS[kind].find(a => a.id === algo) ?? ALGORITHMS[kind][0];
}

// ─── Fixed structures ────────────────────────────────────────────────────────

export const GRAPH_START = "A";
export const GRAPH_EDGES: [string, string][] = [
  ["A", "B"], ["A", "C"], ["B", "D"], ["B", "E"], ["C", "F"], ["C", "G"], ["D", "E"],
];

/** Undirected adjacency lists, neighbours in edge order. */
function adjacency(edges: [string, string][]): Record<string, string[]> {
  const adj: Record<string, string[]> = {};
  for (const [a, b] of edges) {
    (adj[a] ??= []).push(b);
    (adj[b] ??= []).push(a);
  }
  return adj;
}

export type TreeNode = { v: number; left?: TreeNode; right?: TreeNode };
/** A binary search tree, so inorder comes out sorted. */
export const TREE: TreeNode = {
  v: 50,
  left: { v: 30, left: { v: 20 }, right: { v: 40 } },
  right: { v: 70, left: { v: 60 }, right: { v: 80 } },
};

export const TREE_RULES: Record<"inorder" | "preorder" | "postorder", string> = {
  inorder: "Left → Root → Right",
  preorder: "Root → Left → Right",
  postorder: "Left → Right → Root",
};

export const READY = "Press Run, or Step to go one move at a time.";

// ─── Builders ────────────────────────────────────────────────────────────────

function listFrames(list: readonly Item[]): ListFrame[] {
  const n = list.length;
  const f: ListFrame[] = [{ kind: "list", cur: -1, visited: 0, hop: false, line: -1, msg: READY }];
  f.push({ kind: "list", cur: 0, visited: 0, hop: false, line: 0, msg: n ? "start at the head, node [0]" : "the head is null, the list is empty" });
  list.forEach((node, k) => {
    f.push({ kind: "list", cur: k, visited: k + 1, hop: false, line: 2, msg: `visit node [${k}] with value ${node.v}` });
    f.push({ kind: "list", cur: k, visited: k + 1, hop: true, line: 3, msg: `follow next from [${k}]` });
  });
  f.push({ kind: "list", cur: n, visited: n, hop: false, line: 1, msg: "node is null, the traversal is done" });
  return f;
}

function graphFrames(algo: Algo): NodeFrame[] {
  const bfs = algo !== "dfs";
  const name = bfs ? "queue" : "stack";
  const adj = adjacency(GRAPH_EDGES);
  const visited: string[] = [];
  // BFS marks a node when it is queued, so it is never queued twice.
  const queued = new Set([GRAPH_START]);
  let waiting = [GRAPH_START];

  const f: NodeFrame[] = [
    { kind: "graph", cur: null, visited: [], waiting: [], line: -1, msg: READY },
    { kind: "graph", cur: null, visited: [], waiting: [GRAPH_START], line: 0, msg: `start with ${GRAPH_START} in the ${name}` },
  ];
  while (waiting.length) {
    const node = (bfs ? waiting.shift() : waiting.pop()) as string;
    visited.push(node);
    const fresh = adj[node].filter(x => (bfs ? !queued.has(x) : !visited.includes(x)));
    if (bfs) {
      for (const x of fresh) { queued.add(x); waiting.push(x); }
    } else {
      // Push in reverse so the first neighbour is on top. A neighbour that is
      // already waiting moves to the top instead of being stacked twice, which
      // visits in the same order as the recursive version.
      waiting = waiting.filter(x => !fresh.includes(x));
      for (let i = fresh.length - 1; i >= 0; i--) waiting.push(fresh[i]);
    }
    f.push({
      kind: "graph", cur: node, visited: visited.slice(), waiting: waiting.slice(), line: 3,
      msg: `visit ${node}${fresh.length ? `, then add ${fresh.join(", ")}` : ", nothing new to add"}`,
    });
  }
  f.push({ kind: "graph", cur: null, visited: visited.slice(), waiting: [], line: 1, msg: `${name} is empty, every node is visited` });
  return f;
}

function treeFrames(algo: Algo): NodeFrame[] {
  const order = algo === "preorder" || algo === "postorder" ? algo : "inorder";
  const line = algoDef("tree", order).code.indexOf("print(node.val)");
  const visited: number[] = [];
  const stack: number[] = [];
  const f: NodeFrame[] = [{ kind: "tree", cur: null, visited: [], waiting: [], line: -1, msg: READY }];

  const print = (v: number) => {
    visited.push(v);
    f.push({ kind: "tree", cur: v, visited: visited.slice(), waiting: stack.slice(), line, msg: `print ${v}` });
  };
  const walk = (node?: TreeNode) => {
    if (!node) return;
    stack.push(node.v);
    if (order === "preorder") print(node.v);
    walk(node.left);
    if (order === "inorder") print(node.v);
    walk(node.right);
    if (order === "postorder") print(node.v);
    stack.pop();
  };
  walk(TREE);

  f.push({
    kind: "tree", cur: null, visited: visited.slice(), waiting: [], line: -1,
    msg: order === "inorder" ? "inorder on a BST comes out sorted" : "traversal complete",
  });
  return f;
}

function sortFrames(algo: Algo, items: readonly Item[]): SortFrame[] {
  const a = items.slice();
  const n = a.length;
  let done: number[] = [];
  let comparisons = 0;
  let swaps = 0;
  const f: SortFrame[] = [];

  /** Record the array as it is now, with the items at positions `at` marked. */
  const push = (at: number[], line: number, msg: string) => {
    f.push({ kind: "sort", order: a.map(e => e.id), active: at.map(p => a[p].id), done: done.slice(), comparisons, swaps, line, msg });
  };
  const swap = (p: number, q: number) => {
    const t = a[p]; a[p] = a[q]; a[q] = t;
    swaps++;
  };

  push([], -1, READY);
  if (algo === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) {
        comparisons++;
        push([m, j], 3, `is ${a[j].v} smaller than ${a[m].v}?`);
        if (a[j].v < a[m].v) m = j;
      }
      if (m !== i) {
        swap(i, m);
        push([i, m], 4, `put the minimum ${a[i].v} at index ${i}`);
      } else {
        push([i], 4, `${a[i].v} is already the minimum, it stays at index ${i}`);
      }
      done.push(a[i].id);
    }
  } else if (algo === "insertion") {
    for (let i = 1; i < n; i++) {
      for (let j = i; j > 0; j--) {
        comparisons++;
        push([j - 1, j], 2, `compare ${a[j - 1].v} and ${a[j].v}`);
        if (a[j - 1].v <= a[j].v) break;
        swap(j - 1, j);
        push([j - 1, j], 3, `shift ${a[j].v} right`);
      }
    }
  } else {
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - 1 - i; j++) {
        comparisons++;
        push([j, j + 1], 2, `compare ${a[j].v} and ${a[j + 1].v}`);
        if (a[j].v > a[j + 1].v) {
          swap(j, j + 1);
          push([j, j + 1], 3, `swap, ${a[j + 1].v} moves right`);
        }
      }
      done.push(a[n - 1 - i].id);
    }
  }
  done = a.map(e => e.id);
  push([], -1, "sorted");
  return f;
}

/**
 * Every step of `algo` on `kind`, as frames. `data` is the list or the array to
 * sort; the graph and the tree are fixed (GRAPH_EDGES, TREE) and ignore it.
 * An algorithm that does not belong to the structure falls back to its first one.
 */
export function build(kind: Structure, algo: Algo, data: readonly Item[]): Frame[] {
  const id = algoDef(kind, algo).id;
  switch (kind) {
    case "list": return listFrames(data);
    case "graph": return graphFrames(id);
    case "tree": return treeFrames(id);
    case "sort": return sortFrames(id, data);
  }
}
