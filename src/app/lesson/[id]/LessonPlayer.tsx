"use client";

import { Fragment } from "react";
import type { Approach } from "@/content/types";
import Md from "./Md";
import type { Sample } from "./sample";

/**
 * The step-through player of an authored lesson: every step of the chosen
 * approach is one frame. Presentational; LessonBody owns the state.
 */
export default function LessonPlayer({
  approaches, ai, frame, playing, sample, highlight, onGo, onToggle, onPick, onExplain,
}: {
  approaches: Approach[];
  ai: number;
  frame: number;
  playing: boolean;
  sample: Sample | null;
  /** What to look at on this frame, when the lesson authored one per step. */
  highlight: string | null;
  onGo: (frame: number) => void;
  onToggle: () => void;
  onPick: (approach: number) => void;
  onExplain: () => void;
}) {
  const approach = approaches[ai];
  const steps = approach.steps;
  const count = steps.length;
  const last = frame >= count - 1;

  return (
    <section id="player" className="panel lp-player in" aria-label="Step-through player" style={{ animationDelay: ".16s" }}>
      <div data-theme="dark" className="lp-stage">
        <div className="m lp-top">
          <span><span className="lp-on">FRAME {frame + 1} / {count}</span> · <Md inline>{approach.name}</Md></span>
          {approach.complexity && <span className="mut"><Md inline>{`${approach.complexity.time} · ${approach.complexity.space}`}</Md></span>}
        </div>

        <Strip sample={sample} count={count} frame={frame} />

        {/* The live region stays mounted; only the keyed child remounts, so the new frame is announced. */}
        <div aria-live="polite">
          <div key={`${ai}-${frame}`} className="lp-swap">
            <p className="lp-narr"><span aria-hidden="true" className="lp-on">▸</span> <Md inline>{steps[frame]}</Md></p>
            {highlight && <p className="lp-narr-sub mut"><Md inline>{highlight}</Md></p>}
          </div>
        </div>
      </div>

      <div className="lp-ctl">
        <button type="button" className="alt sm" onClick={() => onGo(frame - 1)} disabled={frame === 0}><span aria-hidden="true">←</span> Prev</button>
        <button type="button" className="go sm" onClick={onToggle} style={{ minWidth: 96 }}>
          {playing ? "Pause" : <><span aria-hidden="true">▶</span> {last && count > 1 ? "Replay" : "Play"}</>}
        </button>
        <button type="button" className="alt sm" onClick={() => onGo(frame + 1)} disabled={last}>Next <span aria-hidden="true">→</span></button>
        <div className="lp-scrub">
          {steps.map((_, k) => (
            <button key={k} type="button" onClick={() => onGo(k)} aria-label={`Go to frame ${k + 1}`} aria-current={k === frame ? "step" : undefined} data-seen={k < frame ? "" : undefined}>
              <span />
            </button>
          ))}
        </div>
        <button type="button" className="alt sm" onClick={onExplain}>Explain this frame</button>
      </div>

      {approaches.length > 1 && (
        <div className="lp-ctl">
          <span className="lab" id="jump-approach">Jump to approach</span>
          <div className="lp-segs" role="group" aria-labelledby="jump-approach">
            {approaches.map((a, i) => (
              <button key={i} type="button" className="seg" aria-pressed={i === ai} onClick={() => onPick(i)}><Md inline>{a.name}</Md></button>
            ))}
          </div>
        </div>
      )}

      <div className="ls-stepbox">
        <div className="lp-head">
          <span className="lab">Steps · <Md inline>{approach.name}</Md></span>
          <span className="lab">{count} step{count === 1 ? "" : "s"}</span>
        </div>
        <ol key={ai} className="ls-steps">
          {steps.map((st, k) => (
            <li key={k}>
              <button type="button" onClick={() => onGo(k)} aria-current={k === frame ? "step" : undefined}>
                <span className="m ls-n">{k + 1}</span>
                <span><Md inline>{st}</Md></span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="panel-foot">
        <span className="mut">{sample ? `Sample input · ${sample.path}` : "One frame per step of the approach"}</span>
        <span style={{ color: playing ? "var(--ambt)" : last ? "var(--grn)" : "var(--mut)" }}>
          {playing ? "● Playing" : last ? "● Last frame" : `Paused on frame ${frame + 1}`}
        </span>
      </div>
    </section>
  );
}

/**
 * The stage drawing. Authored content carries a sample input but no per-frame
 * pointer positions, so the sample is drawn as it is; with no drawable sample
 * the strip shows the frames themselves, the current one lit.
 */
function Strip({ sample, count, frame }: { sample: Sample | null; count: number; frame: number }) {
  if (sample?.kind === "chain") {
    return (
      <div className="ls-chain m" role="img" aria-label={`Sample linked list: ${sample.values.join(" to ")}, then null`}>
        <span className="lp-on">head</span>
        <span className="ls-arrow">→</span>
        {sample.values.map((v, k) => (
          <Fragment key={k}>
            <span className="ls-cell">{v}</span>
            <span className="ls-arrow">→</span>
          </Fragment>
        ))}
        <span className="mut">null</span>
      </div>
    );
  }

  const values = sample ? sample.values : Array.from({ length: count }, (_, k) => String(k + 1));
  const small = values.some(v => v.length > 3);
  return (
    <div
      className="ls-strip"
      style={{ "--n": values.length } as React.CSSProperties}
      role="img"
      aria-label={sample ? `Sample input ${sample.path}: ${sample.values.join(", ")}` : `Frame ${frame + 1} of ${count}`}
    >
      <div className="ls-centre" />
      <div className="ls-strip-row">
        <div className="ls-thresh" />
        <div className="ls-cells">
          {values.map((v, k) => (
            <div key={k} className="ls-cellcol">
              <div className={`ls-cell m mv${small ? " small" : ""}${sample ? "" : k === frame ? " on" : k > frame ? " off" : ""}`}>{v}</div>
              {sample && <span className="m mut ls-idx">{k}</span>}
            </div>
          ))}
        </div>
        <div className="ls-thresh" />
      </div>
    </div>
  );
}
