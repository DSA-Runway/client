"use client";

import { useEffect, useRef, useState } from "react";
import { frameUrl, type LessonFrame } from "@/lib/api";
import { fmtElapsed } from "./GenerateBar";
import type { Studio } from "./useStudio";

type Props = Pick<Studio,
  "overview" | "frame" | "sid" | "cacheKey" | "total" | "idx" | "atEnd" | "hasLesson" | "dir" |
  "job" | "generating" | "elapsed" | "waking" | "loading" |
  "playing" | "navBusy" | "next" | "prev" | "goto" | "restart" | "jump" | "togglePlay" | "explaining" | "explain"
>;

/** Lets CSS fade an image in once it has arrived. An attribute React does not own, so re-renders leave it alone. */
const markLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => e.currentTarget.setAttribute("data-loaded", "");

/**
 * The player work panel: the backend's rendered frame in the stage, the
 * narration, Prev / Play / Next, one scrubber bar per frame, the concept jumps
 * and the storyboard rail.
 */
export default function PlayerPanel(s: Props) {
  const { overview, frame, sid, cacheKey, total, idx, atEnd, hasLesson, dir, job, generating, elapsed, waking, loading, playing, navBusy } = s;
  // Two layers, so the stage never goes blank between frames: `shown` is the
  // last picture that finished loading and `under` the one before it. While the
  // next frame loads, `shown` stays up; once it arrives it fades in over it.
  const [shown, setShown] = useState<string | null>(null);
  const [under, setUnder] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const railRef = useRef<HTMLDivElement>(null);

  const img = (f: LessonFrame) => (sid ? frameUrl(sid, f.image_path, cacheKey) : "");
  const cur = hasLesson && frame && sid ? img(frame) : null;
  const below = shown !== cur ? shown : under;
  const frames = overview?.frames ?? [];
  const concepts = overview ? Object.entries(overview.concepts) : [];
  const at = frame ? frames.findIndex(f => f.id === frame.id) : -1;
  const pct = total ? Math.round(((idx + 1) / total) * 100) : 0;
  const stageLabel = waking ? "Waking up the teacher" : job ? job.message : loading ? loading : "Working";

  // Keep the current card in view by scrolling the rail itself. scrollIntoView
  // would also scroll the page whenever the rail is below the fold.
  useEffect(() => {
    const rail = railRef.current;
    const card = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!rail || !card) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }, [at]);

  return (
    <section className="panel lp-player in" aria-label="Lesson player" style={{ animationDelay: ".16s" }}>
      <div data-theme="dark" className="lp-stage">
        <div className="m lp-top">
          <span>
            <span className={hasLesson ? "lp-on" : "mut"}>FRAME {hasLesson ? idx + 1 : "–"} / {total || "–"}</span>
            {frame?.algorithm_step ? ` · ${frame.algorithm_step}` : ""}
          </span>
          {frame?.concept && <span key={frame.concept} className="mut lp-swap">concept: {frame.concept}</span>}
        </div>

        <div className="st-frame">
          {cur && frame ? (
            <>
              {/* Keyed by role as well as URL: a picture that changes layer remounts, so its load event fires again. */}
              {below && below !== cur && (
                // eslint-disable-next-line @next/next/no-img-element -- remote backend PNG
                <img key={`under-${below}`} className="st-img" src={below} alt="" aria-hidden="true" width={1280} height={720} decoding="sync" data-loaded="" />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element -- remote backend PNG, cache-busted per lesson */}
              <img
                key={`top-${cur}`}
                className={`st-img from-${dir}`}
                src={cur}
                alt={`Frame ${idx + 1} of ${total}: ${frame.title || frame.narration}`}
                width={1280}
                height={720}
                onLoad={e => {
                  markLoaded(e);
                  setFailed(null);
                  if (shown !== cur) { setUnder(shown); setShown(cur); }
                }}
                onError={() => setFailed(cur)}
              />
              {failed === cur && <div className="st-note" role="alert">This frame&apos;s picture did not load. The narration below still describes it.</div>}
            </>
          ) : generating || loading ? (
            <div className="st-wait skel" role="status">
              <span className="lab" style={{ color: "#f7b23b" }}>{job ? `${job.pct}%` : "Stage"}</span>
              <span className="d" style={{ fontSize: 22 }}>{stageLabel}</span>
              <span className="mut" style={{ maxWidth: "46ch", fontSize: 14 }}>{generating ? `Frames appear here as soon as the render finishes · ${fmtElapsed(elapsed)}` : "One moment."}</span>
            </div>
          ) : (
            <div className="st-wait st-empty">
              <span className="d" style={{ fontSize: 22 }}>No lesson loaded</span>
              <span className="mut" style={{ maxWidth: "46ch", fontSize: 14 }}>Pick an example above or type a topic, and the teacher will draw it frame by frame.</span>
            </div>
          )}
        </div>

        {/* The live region stays mounted; the keyed child remounts, so each new frame is announced. */}
        <div aria-live="polite">
          {frame && hasLesson && (
            <div key={`${cacheKey}-${idx}`} className="lp-swap">
              <h2 className="d st-title">{frame.title || `Frame ${idx + 1}`}</h2>
              <p className="lp-narr" style={{ marginTop: 8 }}><span aria-hidden="true" className="lp-on">▸</span> {frame.narration}</p>
              {frame.why && <p className="lp-narr-sub mut"><b className="lp-on">Why:</b> {frame.why}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="lp-ctl">
        <button type="button" className="alt sm" onClick={s.prev} disabled={!hasLesson || navBusy || idx === 0} aria-label="Previous frame"><span aria-hidden="true">←</span> Prev</button>
        <button type="button" className="go sm" onClick={s.togglePlay} disabled={!hasLesson} style={{ minWidth: 104 }}>
          {playing ? "Pause" : <><span aria-hidden="true">{atEnd ? "↺" : "▶"}</span> {atEnd ? "Replay" : "Play"}</>}
        </button>
        <button type="button" className="alt sm" onClick={s.next} disabled={!hasLesson || navBusy || atEnd} aria-label="Next frame">Next <span aria-hidden="true">→</span></button>
        <div className="lp-scrub">
          {frames.length > 0 ? frames.map((f, i) => (
            <button
              key={f.id}
              type="button"
              onClick={() => s.goto(f.id)}
              disabled={navBusy}
              aria-label={`Go to frame ${i + 1}: ${f.title}`}
              aria-current={i === at ? "step" : undefined}
              data-seen={i < at ? "" : undefined}
            >
              <span />
            </button>
          )) : <button type="button" disabled aria-hidden="true" tabIndex={-1}><span /></button>}
        </div>
        <button type="button" className="alt sm" onClick={() => void s.explain()} disabled={!hasLesson || s.explaining}>{s.explaining ? "Explaining…" : "Explain this frame"}</button>
      </div>

      {concepts.length > 0 && (
        <div className="lp-ctl">
          <span className="lab" id="jump-concept">Jump to concept</span>
          <div className="lp-segs" role="group" aria-labelledby="jump-concept">
            {concepts.map(([c, n]) => {
              const on = frame?.concept?.trim().toLowerCase() === c;
              return (
                <button key={c} type="button" className="seg" aria-pressed={on} onClick={() => s.jump(c)} disabled={navBusy}>
                  {c} <span className="m" style={{ opacity: .7, fontSize: 12 }}>· {n}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {frames.length > 0 && sid && (
        <div className="st-board">
          <div className="lp-head">
            <span className="lab">Storyboard</span>
            <span className="lab">{frames.length} frames</span>
          </div>
          <div ref={railRef} className="st-rail">
            {frames.map((f, i) => (
              <button key={f.id} type="button" className="st-card" aria-current={i === at ? "step" : undefined} onClick={() => s.goto(f.id)} disabled={navBusy} aria-label={`Go to frame ${i + 1}: ${f.title}`}>
                <span className="st-thumb" data-theme="dark">
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote backend thumbnail */}
                  <img className="st-fade" src={img(f)} alt="" loading="lazy" decoding="async" width={160} height={90} onLoad={markLoaded} />
                </span>
                <span className="m st-card-meta">
                  <span>{i + 1}</span>
                  <span className="mut">{f.concept}</span>
                </span>
                <span className="st-card-t">{f.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="panel-foot">
        <span style={{ color: playing ? "var(--ambt)" : hasLesson && atEnd ? "var(--grn)" : "var(--mut)" }}>
          {!hasLesson ? "No lesson loaded" : playing ? "● Playing" : atEnd ? "● Last frame" : `Paused on frame ${idx + 1}`}
          {hasLesson && <span className="mut"> · {pct}%</span>}
        </span>
        <span className="st-foot-r">
          {hasLesson && <span className="mut">← / → step frames</span>}
          <button type="button" className="st-link" onClick={s.restart} disabled={!hasLesson || navBusy}>Restart</button>
        </span>
      </div>
    </section>
  );
}
