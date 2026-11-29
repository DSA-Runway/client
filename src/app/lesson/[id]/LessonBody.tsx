"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { awardDaily } from "@/lib/dsr";
import type { SubtopicContent } from "@/content/types";
import type { MdHeading } from "./Md";
import { LESSON_DSR_EVENT, type LessonDsrDetail } from "./LessonHeader";
import LessonAsk, { type LessonMsg } from "./LessonAsk";
import LessonPlayer from "./LessonPlayer";
import LessonSections, { type LessonRef } from "./LessonSections";
import { extractSample, matchDoubt } from "./sample";

const FRAME_MS = 1700;

/**
 * The interactive body of an authored lesson. One piece of state ties the page
 * together: the chosen approach drives the player's frames, the highlighted
 * row under "Approaches" and the code that is shown.
 */
export default function LessonBody({
  content, prereqs, related, theory, intuition, theoryToc, studioHref,
}: {
  /** The lesson without its long Markdown fields; those arrive rendered, as `theory` and `intuition`. */
  content: SubtopicContent;
  prereqs: LessonRef[];
  related: LessonRef[];
  studioHref: string;
  theory: ReactNode;
  intuition: ReactNode;
  theoryToc: MdHeading[];
}) {
  const { approaches, visualization: viz } = content;
  const doubts = useMemo(() => content.commonDoubts ?? [], [content.commonDoubts]);

  // Default to the optimal approach: the last one named "Optimal…", else the last one.
  const optimalIdx = useMemo(() => {
    for (let i = approaches.length - 1; i >= 0; i--) if (/^optimal/i.test(approaches[i].name)) return i;
    return approaches.length - 1;
  }, [approaches]);

  const [ai, setAi] = useState(Math.max(0, optimalIdx));
  const [frameAt, setFrameAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [chat, setChat] = useState<LessonMsg[]>([
    { who: "Teacher", tone: "teacher", text: "Step through the frames, then ask anything. Answers come from this lesson's authored notes and common doubts." },
  ]);
  const rewarded = useRef(false);

  const approach = approaches[ai];
  const steps = approach?.steps ?? [];
  const count = steps.length;
  const frame = Math.min(frameAt, Math.max(0, count - 1));
  const highlight = viz.highlights && viz.highlights.length === count ? viz.highlights[frame] : null;
  const sample = useMemo(() => extractSample(viz.sampleInput, viz.kind === "linked-list"), [viz.sampleInput, viz.kind]);

  /** Reaching the last frame counts as watching the lesson (+10 DSR once a day). */
  const reached = useCallback((k: number) => {
    if (k < count - 1 || rewarded.current) return;
    rewarded.current = true;
    const { awarded } = awardDaily("lesson", 10, `Watched a lesson: ${content.title}`);
    window.dispatchEvent(new CustomEvent<LessonDsrDetail>(LESSON_DSR_EVENT, { detail: { awarded } }));
  }, [count, content.title]);

  const go = (k: number) => {
    setPlaying(false);
    const n = Math.max(0, Math.min(count - 1, k));
    setFrameAt(n);
    reached(n);
  };

  const toggle = () => {
    if (playing) { setPlaying(false); return; }
    if (count <= 1) { reached(0); return; }
    if (frame >= count - 1) setFrameAt(0);
    setPlaying(true);
  };

  // Playback: one timeout per frame, so pausing, jumping or unmounting cancels it cleanly.
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      const n = Math.min(count - 1, frame + 1);
      setFrameAt(n);
      if (n >= count - 1) { setPlaying(false); reached(n); }
    }, FRAME_MS);
    return () => clearTimeout(t);
  }, [playing, frame, count, reached]);

  // Nobody is watching a hidden tab: pause rather than play to the end unseen.
  useEffect(() => {
    if (!playing) return;
    const onVisibility = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing]);

  const pickApproach = (i: number) => { setPlaying(false); setAi(i); setFrameAt(0); };

  const say = (...m: LessonMsg[]) => setChat(c => [...c, ...m]);

  const explain = () => {
    if (!count) return;
    const extra = highlight ? ` On screen: ${highlight}` : "";
    say({ who: `Explainer · frame ${frame + 1}`, tone: "teacher", text: `${approach.name}, step ${frame + 1} of ${count}: ${steps[frame]}${extra}` });
  };

  const ask = (q: string) => {
    const hit = matchDoubt(doubts, q);
    const reply: LessonMsg = hit
      ? { who: hit.exact ? "Common doubt" : `Common doubt · “${hit.doubt.question.replace(/`/g, "")}”`, tone: "teacher", text: hit.doubt.answer }
      : {
          who: "Not covered",
          tone: "teacher",
          text: count
            ? `This lesson's notes don't answer that directly. Right now you're on frame ${frame + 1}: ${steps[frame]}`
            : `This lesson's notes don't answer that directly. In short: ${content.summary}`,
          href: studioHref,
        };
    say({ who: "You", tone: "you", text: q }, reply);
  };

  return (
    <>
      <div className="lp-row">
        {count > 0 && (
          <LessonPlayer
            approaches={approaches}
            ai={ai}
            frame={frame}
            playing={playing}
            sample={sample}
            highlight={highlight}
            onGo={go}
            onToggle={toggle}
            onPick={pickApproach}
            onExplain={explain}
          />
        )}
        <LessonAsk chat={chat} doubts={doubts} frame={frame} hasFrames={count > 0} onAsk={ask} />
      </div>

      <LessonSections
        content={content}
        theory={theory}
        intuition={intuition}
        theoryToc={theoryToc}
        prereqs={prereqs}
        related={related}
        ai={ai}
        onPick={pickApproach}
      />
    </>
  );
}
