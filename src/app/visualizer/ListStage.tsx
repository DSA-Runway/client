import type { Item, ListFrame } from "./frames";

/** The linked list as a row of [value | next] nodes; scrolls inside the stage when long. */
export default function ListStage({
  list,
  frame,
  onDelete,
}: {
  list: readonly Item[];
  frame: ListFrame;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="vz-list m">
      <span className="sign vz-list-mark">Head</span>
      <span className="vz-arrow" aria-hidden="true">→</span>
      <ol aria-label="Linked list nodes">
        {list.map((node, i) => {
          const state = i === frame.cur ? "cur" : i < frame.cur ? "done" : undefined;
          const arrow = i === frame.cur && frame.hop ? "cur" : i < frame.cur ? "done" : undefined;
          return (
            // .in: a node added from the toolbar rises into the row
            <li key={node.id} className="in">
              <div className="vz-cell">
                <div className="vz-nd mv" data-s={state}>
                  <div className="vz-nd-val">{node.v}</div>
                  <div className="vz-nd-next" aria-hidden="true"><i /></div>
                </div>
                <span className="vz-idx">[{i}]</span>
                <button type="button" className="vz-del" onClick={() => onDelete(node.id)} aria-label={`Delete node ${node.v} at index ${i}`}>
                  delete
                </button>
              </div>
              <span className="vz-arrow" data-s={arrow} aria-hidden="true">→</span>
            </li>
          );
        })}
      </ol>
      <span className="vz-null" data-s={frame.cur >= list.length ? "cur" : undefined}>null</span>
    </div>
  );
}
