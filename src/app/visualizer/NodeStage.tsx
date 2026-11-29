import { GRAPH_EDGES, TREE, type NodeFrame, type NodeKey, type TreeNode } from "./frames";

type Layout = {
  label: string;
  pos: Map<NodeKey, [number, number]>;
  edges: [NodeKey, NodeKey][];
};

const SLOTS: [number, number][] = [[330, 44], [190, 150], [470, 150], [110, 276], [270, 276], [400, 276], [550, 276]];

const GRAPH: Layout = {
  label: "Graph with nodes A to G",
  pos: new Map(["A", "B", "C", "D", "E", "F", "G"].map((k, i) => [k, SLOTS[i]])),
  edges: GRAPH_EDGES,
};

/** Tree nodes level by level, which is the order the slots are laid out in. */
function levelOrder(root: TreeNode): TreeNode[] {
  const out = [root];
  for (let i = 0; i < out.length; i++) {
    const { left, right } = out[i];
    if (left) out.push(left);
    if (right) out.push(right);
  }
  return out;
}

const TREE_NODES = levelOrder(TREE);
const TREE_LAYOUT: Layout = {
  label: `Binary search tree rooted at ${TREE.v}`,
  pos: new Map(TREE_NODES.map((n, i) => [n.v, SLOTS[i]])),
  edges: TREE_NODES.flatMap(n => [n.left, n.right].flatMap(c => (c ? [[n.v, c.v] as [NodeKey, NodeKey]] : []))),
};

/** The graph and the tree share one SVG stage; it scales with its container. */
export default function NodeStage({ frame }: { frame: NodeFrame }) {
  const { label, pos, edges } = frame.kind === "graph" ? GRAPH : TREE_LAYOUT;
  const visited = new Set(frame.visited);
  const waiting = new Set(frame.waiting);

  return (
    <svg className="vz-svg" role="img" aria-label={label} viewBox="0 0 660 330">
      {edges.map(([a, b]) => {
        const [x1, y1] = pos.get(a) as [number, number];
        const [x2, y2] = pos.get(b) as [number, number];
        const done = visited.has(a) && visited.has(b);
        return <line key={`${a}-${b}`} className="vz-edge" data-s={done ? "done" : undefined} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {[...pos].map(([key, [x, y]]) => {
        // Current beats visited beats waiting: a printed ancestor is still on the call stack.
        const state = key === frame.cur ? "cur" : visited.has(key) ? "done" : waiting.has(key) ? "wait" : undefined;
        return (
          <g key={key} className="vz-vn" data-s={state}>
            <circle cx={x} cy={y} r={26} />
            <text x={x} y={y + 6} textAnchor="middle">{key}</text>
          </g>
        );
      })}
    </svg>
  );
}
