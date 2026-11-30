import type { CSSProperties, ReactNode } from "react";
import Film from "@/components/media/Film";
import { DONE_TOPICS } from "@/lib/curriculum";

/* The six "Why DSARunway" tiles. Each has a small looping picture of the feature
   on a stage surface (theme tokens, so it reads in both themes) and
   the copy below it. The pictures are illustrations, hidden from screen readers. */

const ORBITERS: CSSProperties[] = [
  { left: "50%", top: -7, marginLeft: -7, background: "var(--ink)" },
  { top: "50%", right: -7, marginTop: -7, background: "#86a8ff" },
  { left: "50%", bottom: -7, marginLeft: -7, background: "#45d18f" },
  { top: "50%", left: -7, marginTop: -7, background: "var(--ink)" },
];

const INPUTS = ["Handwriting", "Diagram", "PDF", "Voice"];
/** Phase offsets that make the 22 waveform bars look unsynchronised. */
const WAVE = Array.from({ length: 22 }, (_, i) => -((i * 37) % 90) / 100);

const SOURCES = ["arrays / two-sum.md", "stacks / min-stack.md", "queues / lru-cache.md"];

/** The learner-profile picture uses the same sample mastery scores as the dashboard. */
const MASTERY = DONE_TOPICS.slice(0, 4);

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });
const reveal = (i: number) => ({ "--d": `${(i % 3) * 0.08}s` } as CSSProperties);

function Tile({ index, title, text, children }: { index: number; title: string; text: string; children: ReactNode }) {
  return (
    <article className="box hov" data-reveal style={{ overflow: "hidden", ...reveal(index) }}>
      {children}
      <div style={{ padding: "22px 24px 26px" }}>
        <h3 className="d" style={{ fontSize: 23 }}>{title}</h3>
        <p className="mut" style={{ margin: "10px 0 0" }}>{text}</p>
      </div>
    </article>
  );
}

export default function FeatureTiles() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(350px,100%),1fr))", gap: 18 }}>
      <Tile index={0} title="Multi-agent AI architecture" text="5 specialized agents — Teacher, Assessment, Feedback, Learning Path & Orchestrator — collaborate to deliver structured DSA tutoring.">
        <div className="ld-vis" aria-hidden="true">
          <div style={{ position: "relative", width: 150, height: 150 }}>
            <div className="ld-orb" style={{ position: "absolute", inset: 0, border: "1px dashed var(--line2)", borderRadius: "50%" }}>
              {ORBITERS.map((o, i) => <i key={i} style={{ position: "absolute", width: 14, height: 14, borderRadius: "50%", ...o }} />)}
            </div>
            <div className="ld-orb2" style={{ position: "absolute", inset: 26, border: "1px solid var(--line1)", borderRadius: "50%" }}>
              <i style={{ position: "absolute", left: "50%", top: -5, marginLeft: -5, width: 10, height: 10, borderRadius: "50%", background: "var(--amb)", boxShadow: "0 0 12px var(--amb)" }} />
            </div>
            <div className="ld-pulse" style={{ position: "absolute", left: "50%", top: "50%", width: 48, height: 48, margin: "-24px 0 0 -24px", borderRadius: "50%", background: "var(--amb)" }} />
          </div>
        </div>
      </Tile>

      <Tile index={1} title="Live DSA visualizations" text="Watch algorithms execute step-by-step with animated linked lists, trees, graphs, and sorting algorithms.">
        <div className="ld-vis">
          <Film name="graph-bfs" label="A graph being searched node by node" style={{ objectPosition: "30% 55%" }} />
        </div>
      </Tile>

      <Tile index={2} title="Multimodal input" text="Upload handwritten solutions, diagrams, PDFs. Talk to your tutor via voice. Get instant structured feedback.">
        <div className="ld-vis" aria-hidden="true" style={{ flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", padding: "0 16px" }}>
            {INPUTS.map((label, i) => (
              <span key={label} className="ld-chipx" style={{ ...delay(i * -1.2), ...(label === "Voice" ? { borderColor: "var(--amb)", color: "var(--ambt)" } : null) }}>{label}</span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "center", height: 44 }}>
            {WAVE.map((offset, i) => <i key={i} className="ld-eq" style={delay(offset)} />)}
          </div>
        </div>
      </Tile>

      <Tile index={3} title="RAG-powered accuracy" text="Retrieval-Augmented Generation keeps every response grounded in your DSA syllabus and its authored lessons.">
        <div className="ld-vis" aria-hidden="true" style={{ flexDirection: "column", alignItems: "stretch", padding: "0 26px", gap: 8 }}>
          {SOURCES.map((file, i) => (
            <div key={file} className="ld-src m" style={delay(i * 1.5)}>
              <span>{file}</span><span style={{ color: "var(--grn)" }}>grounded</span>
            </div>
          ))}
        </div>
      </Tile>

      <Tile index={4} title="Persistent learner profile" text="Tracks mastery levels, recurring mistakes, and conceptual gaps across sessions for true personalization.">
        <div className="ld-vis" aria-hidden="true" style={{ flexDirection: "column", alignItems: "stretch", padding: "0 28px", gap: 14 }}>
          {MASTERY.map((topic, i) => (
            <div key={topic.name}>
              <div className="m" style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 6 }}>
                <span>{topic.name}</span><span className="mut">{topic.score}%</span>
              </div>
              <div style={{ height: 8, borderRadius: 99, background: "var(--stage-line)" }}>
                <div style={{ width: `${topic.score}%`, height: "100%" }}><div className="ld-mbf" style={delay(i * 0.25)} /></div>
              </div>
            </div>
          ))}
        </div>
      </Tile>

      <Tile index={5} title="Socratic teaching style" text="Guides with questions instead of giving answers. Encourages deep reasoning and problem-solving skills.">
        <div className="ld-vis" aria-hidden="true" style={{ flexDirection: "column", alignItems: "stretch", padding: "0 24px", gap: 8, fontSize: 13.5 }}>
          <div style={{ alignSelf: "flex-start", maxWidth: "86%", padding: "9px 13px", borderRadius: "16px 14px 14px 14px", background: "var(--sf2)" }}>What breaks if the array is not sorted?</div>
          <div style={{ alignSelf: "flex-end", maxWidth: "86%", padding: "9px 13px", borderRadius: "14px 4px 14px 14px", background: "var(--ambs)", border: "1px solid rgba(245,158,11,.4)" }}>We can&apos;t discard half each step?</div>
          <div style={{ alignSelf: "flex-start", padding: "12px 14px", borderRadius: "16px 14px 14px 14px", background: "var(--sf2)", display: "flex", gap: 5 }}>
            <i className="dot3" /><i className="dot3" /><i className="dot3" />
          </div>
        </div>
      </Tile>
    </div>
  );
}
