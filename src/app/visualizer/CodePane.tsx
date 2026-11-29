import { TREE_RULES, type AlgoDef, type Frame, type Item } from "./frames";

type Readout = {
  /** Label and value pairs under the code: the pointer, the queue or stack, the counters. */
  facts: [label: string, value: string][];
  /** Green chips: what has been visited, in order. */
  chips: (string | number)[];
};

const joined = (keys: readonly (string | number)[], started: boolean) =>
  !started ? "—" : keys.length ? keys.join("  ") : "empty";

function readout(frame: Frame, algo: AlgoDef, list: readonly Item[], started: boolean): Readout {
  switch (frame.kind) {
    case "list":
      return {
        facts: [["Pointer", !started ? "—" : frame.cur >= list.length ? "node = null" : `node → [${frame.cur}]`]],
        chips: list.slice(0, frame.visited).map(n => n.v),
      };
    case "graph":
      return {
        facts: [[algo.id === "dfs" ? "Stack (top on the right)" : "Queue (front on the left)", joined(frame.waiting, started)]],
        chips: frame.visited,
      };
    case "tree":
      return {
        facts: [
          ["Rule", TREE_RULES[algo.id === "preorder" || algo.id === "postorder" ? algo.id : "inorder"]],
          ["Call stack (top on the right)", joined(frame.waiting, started)],
        ],
        chips: frame.visited,
      };
    case "sort":
      return { facts: [["Comparisons", String(frame.comparisons)], ["Swaps", String(frame.swaps)]], chips: [] };
  }
}

/** The "What the code is doing" column: listing, counters, the current move, and the result so far. */
export default function CodePane({
  frame,
  algo,
  list,
  index,
  last,
  playing,
}: {
  frame: Frame;
  algo: AlgoDef;
  list: readonly Item[];
  index: number;
  last: number;
  playing: boolean;
}) {
  const { facts, chips } = readout(frame, algo, list, index > 0);
  const sorting = frame.kind === "sort";
  const status = index === 0 ? "Ready" : index >= last ? "Sorted" : playing ? "Sorting" : "Paused";

  return (
    <aside className="vz-side" aria-label="What the code is doing">
      <div>
        <div className="lab vz-pad" style={{ paddingBottom: 8 }}>What the code is doing</div>
        <pre className="vz-code m">
          <code>
            {algo.code.map((text, i) => (
              <span key={text} aria-current={frame.line === i ? "step" : undefined}>{text}</span>
            ))}
          </code>
        </pre>
      </div>

      <dl className="vz-facts vz-pad">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="lab">{label}</dt>
            <dd className="m">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="vz-pad">
        <div className="lab">Now</div>
        <div className="m vz-now"><span aria-hidden="true">▸</span> {frame.msg}</div>
      </div>

      <div className="vz-pad">
        <div className="lab">{sorting ? "Status" : "Visit order"}</div>
        <div className="m vz-chips">
          {sorting
            ? <span className={index >= last && index > 0 ? "vz-chip" : undefined}>{status}</span>
            : chips.map((c, i) => <span key={i} className="vz-chip in">{c}</span>)}
        </div>
      </div>
    </aside>
  );
}
