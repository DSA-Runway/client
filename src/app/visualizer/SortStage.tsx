import type { Item, SortFrame } from "./frames";

/** Narrowest a bar may get before the track scrolls inside the stage instead. */
const MIN_BAR = 30;

/**
 * One bar per item, rendered in a fixed order and keyed by item id; only `left`
 * changes between frames, so a swap is two bars sliding past each other and
 * equal values never trade identities.
 */
export default function SortStage({ items, frame }: { items: readonly Item[]; frame: SortFrame }) {
  const n = items.length;
  const max = Math.max(1, ...items.map(e => e.v));
  const at = new Map(frame.order.map((id, p) => [id, p]));
  const byId = new Map(items.map(e => [e.id, e.v]));
  const label = `Bars from left to right: ${frame.order.map(id => byId.get(id)).join(", ")}`;

  return (
    <div className="vz-bars" role="img" aria-label={label} style={{ minWidth: n * MIN_BAR }}>
      {items.map(e => {
        const state = frame.active.includes(e.id) ? "cur" : frame.done.includes(e.id) ? "done" : undefined;
        return (
          <div
            key={e.id}
            className="vz-bar mv"
            data-s={state}
            style={{ left: `${((at.get(e.id) ?? 0) * 100) / n}%`, width: `${100 / n}%`, height: `${Math.round((e.v / max) * 90)}%` }}
          >
            <div className="mv" />
            <span className="m">{e.v}</span>
          </div>
        );
      })}
    </div>
  );
}
