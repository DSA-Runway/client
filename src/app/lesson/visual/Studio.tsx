"use client";

import AskPanel from "./AskPanel";
import GenerateBar from "./GenerateBar";
import LessonsList from "./LessonsList";
import NotesPanel from "./NotesPanel";
import PlayerPanel from "./PlayerPanel";
import StudioHeader from "./StudioHeader";
import { useStudio } from "./useStudio";

/**
 * The Visual Lesson Studio: the design's lesson page driven by the lesson
 * backend. State and backend calls live in useStudio; the panels render it.
 */
export default function Studio({ topic, session }: { topic?: string; session?: string }) {
  // The ref and the key handler belong to <main>; everything else is plain state for the panels.
  const { mainRef, onKeyDown, ...s } = useStudio(topic, session);

  return (
    <>
      <StudioHeader topic={s.overview?.topic} total={s.total} frameNo={s.hasLesson ? s.idx + 1 : undefined} dsr={s.dsr} />
      {/* tabIndex -1: focused when a lesson opens, so ← / → step frames without a click first. */}
      <main id="main" ref={mainRef} tabIndex={-1} onKeyDown={onKeyDown} className="wrap lp-main pg-studio">
        <GenerateBar {...s} />

        <div className="lp-row">
          <PlayerPanel {...s} />
          <AskPanel {...s} />
        </div>

        <div className="lp-grid">
          <NotesPanel {...s} />
          <LessonsList {...s} />
        </div>
      </main>
    </>
  );
}
