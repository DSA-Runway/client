"use client";

import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ALGORITHMS, STRUCTURES, algoDef, build, type Algo, type Item, type Structure } from "./frames";
import { usePlayer } from "./usePlayer";
import CodePane from "./CodePane";
import ListStage from "./ListStage";
import NodeStage from "./NodeStage";
import SortStage from "./SortStage";

const START_LIST = [12, 8, 23, 5, 17];
const START_ARRAY = [64, 34, 25, 12, 22, 11, 90, 45];
const toItems = (values: number[]): Item[] => values.map((v, id) => ({ id, v }));
const NO_DATA: Item[] = [];

/** Milliseconds per frame at 1× (sorting has many more frames, so it moves faster). */
const FRAME_MS: Record<Structure, number> = { list: 750, graph: 750, tree: 750, sort: 430 };
const SPEEDS = [0.5, 1, 2, 4];

type Selection = { structure: Structure; algo: Algo };
const DEFAULT: Selection = { structure: "sort", algo: "bubble" };

/** `?structure=graph&algo=dfs`; anything unknown falls back to the default. */
function parseSelection(params: { get(name: string): string | null }): Selection {
  const wanted = params.get("structure")?.toLowerCase();
  const structure = STRUCTURES.find(s => s.id === wanted)?.id ?? DEFAULT.structure;
  const algo = params.get("algo")?.toLowerCase();
  return { structure, algo: (ALGORITHMS[structure].find(a => a.id === algo) ?? ALGORITHMS[structure][0]).id };
}

/** Why a node is blue, in the legend's words. */
function waitingLabel(structure: Structure, algo: Algo): string | null {
  if (structure === "graph") return `Waiting in the ${algo === "dfs" ? "stack" : "queue"}`;
  if (structure === "tree") return "Waiting on the call stack";
  return null;
}

function Workbench({ structure, algo, onSelect }: Selection & { onSelect?: (next: Selection) => void }) {
  const [list, setList] = useState(() => toItems(START_LIST));
  const [array, setArray] = useState(() => toItems(START_ARRAY));
  const [value, setValue] = useState("42");
  const [speed, setSpeed] = useState(1);
  const nextId = useRef(START_LIST.length);

  const def = algoDef(structure, algo);
  const data = structure === "list" ? list : structure === "sort" ? array : NO_DATA;
  const frames = useMemo(() => build(structure, def.id, data), [structure, def.id, data]);
  // Names these frames for the player: a new tab, algorithm or data set rewinds it.
  const framesKey = `${structure}:${def.id}:${data.map(e => `${e.id}=${e.v}`).join(",")}`;
  const { index, last, playing, run, pause, step, reset } = usePlayer(frames.length, framesKey, FRAME_MS[structure] / speed);
  const frame = frames[index];
  const atEnd = index >= last;

  const parsed = value.trim() === "" ? NaN : Number(value);
  const canAdd = Number.isFinite(parsed);
  const addNode = () => {
    if (!canAdd) return;
    const id = nextId.current++;
    setList(prev => [...prev, { id, v: Math.trunc(parsed) }]);
    setValue("");
  };
  const deleteNode = useCallback((id: number) => setList(prev => prev.filter(n => n.id !== id)), []);
  const pristine = list.length === START_LIST.length && list.every((n, i) => n.id === i && n.v === START_LIST[i]);
  const randomize = () => setArray(START_ARRAY.map((_, id) => ({ id, v: 10 + Math.floor(Math.random() * 90) })));

  const blue = waitingLabel(structure, def.id);

  return (
    <>
      <div className="vz-tabs" role="group" aria-label="Structure">
        {STRUCTURES.map(s => (
          <button
            key={s.id}
            type="button"
            className="vz-tab"
            aria-pressed={s.id === structure}
            onClick={() => onSelect?.({ structure: s.id, algo: ALGORITHMS[s.id][0].id })}
          >
            <span className="d">{s.name}</span>
            <span>{s.blurb}</span>
          </button>
        ))}
      </div>

      <section className="panel" aria-label={`${STRUCTURES.find(s => s.id === structure)?.name} workbench`}>
        <div className="panel-bar">
          <div>
            <div className="vz-segs" role="group" aria-label="Algorithm">
              {ALGORITHMS[structure].map(a => (
                <button key={a.id} type="button" className="seg" aria-pressed={a.id === def.id} onClick={() => onSelect?.({ structure, algo: a.id })}>
                  {a.name}
                </button>
              ))}
            </div>
            {structure === "list" && (
              <>
                <form className="vz-add" onSubmit={e => { e.preventDefault(); addNode(); }}>
                  <label htmlFor="vz-value" className="lab">Value</label>
                  <input id="vz-value" className="inp m" type="number" inputMode="numeric" step={1} value={value} onChange={e => setValue(e.target.value)} />
                  {/* aria-disabled, not disabled: the field empties after an add and the button must keep focus */}
                  <button type="submit" className="alt sm" aria-disabled={!canAdd}>+ Add node</button>
                </form>
                <button type="button" className="alt sm" aria-disabled={pristine} onClick={() => setList(toItems(START_LIST))}>Restore list</button>
              </>
            )}
            {structure === "sort" && <button type="button" className="alt sm" onClick={randomize}>Randomize</button>}
          </div>
          <div>
            <label htmlFor="vz-speed" className="lab">Speed</label>
            <select id="vz-speed" className="vz-speed m" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
              {SPEEDS.map(s => <option key={s} value={s}>{s}×</option>)}
            </select>
            <span className="lab vz-count">Step {index} / {last}</span>
            <button type="button" className="alt sm" onClick={reset}>Reset</button>
            <button type="button" className="alt sm" aria-disabled={atEnd} onClick={step}>Step</button>
            <button type="button" className="go sm vz-run" onClick={playing ? pause : run}>
              {/* one flex item, so the glyph sits a space from the word as in the design */}
              <span><span aria-hidden="true">{playing ? "❚❚" : "▶"}</span> {playing ? "Pause" : def.run}</span>
            </button>
          </div>
        </div>

        <div className="vz-work" data-theme="dark">
          <div className="vz-stage">
            {frame.kind === "list" && <ListStage list={list} frame={frame} onDelete={deleteNode} />}
            {(frame.kind === "graph" || frame.kind === "tree") && <NodeStage frame={frame} />}
            {frame.kind === "sort" && <SortStage items={array} frame={frame} />}
          </div>
          <CodePane frame={frame} algo={def} list={list} index={index} last={last} playing={playing} />
        </div>

        <div className="panel-foot">
          <div className="vz-legend">
            <span><i data-s="cur" aria-hidden="true" />Current / comparing</span>
            <span><i data-s="done" aria-hidden="true" />Visited / sorted</span>
            {blue && <span><i data-s="wait" aria-hidden="true" />{blue}</span>}
            <span className="mut">{def.note}</span>
          </div>
        </div>

        {/* Spoken once per run, then per step or at the end: never frame by frame while it plays */}
        <p className="sr-only" aria-live="polite">
          {playing ? `Running ${def.name}` : index === 0 ? "Ready" : `Step ${index} of ${last}: ${frame.msg}`}
        </p>
      </section>
    </>
  );
}

function FromUrl() {
  const selection = parseSelection(useSearchParams());
  // The URL is the state, so a tab can be linked to and shared. replaceState is
  // picked up by useSearchParams without a navigation or a server round trip.
  const select = useCallback((next: Selection) => {
    const params = new URLSearchParams(window.location.search);
    params.set("structure", next.structure);
    params.set("algo", next.algo);
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
  }, []);
  return <Workbench {...selection} onSelect={select} />;
}

export default function Visualizer() {
  return (
    // The entrance sits outside the boundary so it plays once, not again when
    // the prerendered default state is replaced by the one the URL asks for.
    <div className="vz in" style={{ animationDelay: ".08s" }}>
      <Suspense fallback={<Workbench {...DEFAULT} />}>
        <FromUrl />
      </Suspense>
    </div>
  );
}
