"use client";

import type { LessonFrame } from "@/lib/api";
import type { Studio } from "./useStudio";

type Props = Pick<Studio, "frame" | "hasLesson" | "idx" | "notes" | "cacheKey">;

/** Pointer positions and highlighted cells of a frame, as short readable tags. */
function stateChips(frame: LessonFrame): string[] {
  const vs = frame.visual_state ?? {};
  const out: string[] = [];
  for (const [name, at] of Object.entries(vs.pointers ?? {})) out.push(`${name} → ${at}`);
  if (Array.isArray(vs.highlight) && vs.highlight.length) out.push(`highlight [${vs.highlight.join(", ")}]`);
  return out;
}

/** "Teacher notes": the explanation of the current frame (POST /explain/current once asked for) and its state. */
export default function NotesPanel({ frame, hasLesson, idx, notes, cacheKey }: Props) {
  const chips = frame ? stateChips(frame) : [];

  return (
    <section className="rule lp-sec" aria-labelledby="notes-h">
      <div className="lp-head">
        <h2 id="notes-h" className="d lp-h">Teacher notes</h2>
        {frame && hasLesson && <span className="lab">frame {idx + 1}</span>}
      </div>
      {frame && hasLesson ? (
        <div key={`${cacheKey}-${idx}-${notes ? 1 : 0}`} className="lp-swap">
          <p style={{ margin: "10px 0 16px", whiteSpace: "pre-wrap" }}>{notes || frame.teacher_prompt || frame.narration}</p>
          <div className="lab" style={{ marginBottom: 8 }}>Current state</div>
          <div className="st-chips">
            {chips.length ? chips.map(c => <span key={c} className="lp-tag">{c}</span>) : <span className="lp-tag">no pointers on this frame</span>}
          </div>
          {frame.visual_state?.notes && <p className="mut" style={{ margin: "12px 0 0", fontSize: 15 }}>{frame.visual_state.notes}</p>}
          {frame.keywords && frame.keywords.length > 0 && (
            <div className="st-chips" style={{ marginTop: 12 }}>
              {frame.keywords.map(k => <span key={k} className="lp-tag mut">#{k}</span>)}
            </div>
          )}
        </div>
      ) : (
        <p className="mut" style={{ margin: "10px 0 0" }}>Notes, pointers and highlights for the current frame show up here.</p>
      )}
    </section>
  );
}
