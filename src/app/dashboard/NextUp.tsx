import Link from "next/link";
import { ALL_TOPICS, categoryOf, topicCoverage } from "@/lib/curriculum";
import { SUBTOPICS } from "@/lib/subtopics";
import SampleTag from "./SampleTag";
import { LOCKED, RECOMMENDED } from "./data";

/** The first topic in syllabus order that is not done yet, with its category's progress. */
function nextOnPath() {
  const topic = ALL_TOPICS.find(t => t.score <= 0);
  if (!topic) return null;
  const category = categoryOf(topic.name);
  const { subtopics } = topicCoverage(topic.name);
  const first = SUBTOPICS[topic.name]?.[0]?.title;
  const total = category?.topics.length ?? 0;
  const done = category?.topics.filter(t => t.score > 0).length ?? 0;
  const about = [
    category?.category,
    subtopics > 0 ? `${subtopics} ${subtopics === 1 ? "subtopic" : "subtopics"}` : "subtopics in progress",
    first && `starts with “${first}”`,
  ].filter(Boolean).join(" · ");
  return { name: topic.name, category: category?.category ?? "", about, done, total };
}

/** "Next on your path": the stage card. A night surface in both themes. */
export default function NextUp() {
  const next = nextOnPath();
  return (
    <section className="tar db-next" data-theme="dark" aria-labelledby="db-next-h">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 32px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ minWidth: 0 }}>
          <div className="lab" style={{ color: "#f59e0b" }}>Next on your path</div>
          <h2 id="db-next-h" className="d db-next-h">{next ? next.name : "Path complete"}</h2>
          <p className="mut" style={{ margin: "8px 0 0" }}>{next ? next.about : "Every topic on the path is done. Revisit any of them from Topics."}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {next
            ? <Link className="go" href="/learn">Start</Link>
            : <Link className="go" href="/topics">Review topics</Link>}
          <Link className="alt" href="/lesson/visual">Watch a lesson</Link>
        </div>
      </div>

      {next && next.total > 0 && (
        <div>
          <div className="lab" style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
            <span>{next.category}</span>
            <span>{next.done} of {next.total} topics</span>
          </div>
          <div className="dash" aria-hidden="true"><i style={{ width: `${(next.done / next.total) * 100}%` }} /></div>
        </div>
      )}

      <div className="db-recs-wrap">
        <div className="lab" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 6 }}>
          AI recommends <SampleTag what="AI recommendations" />
        </div>
        <ul className="db-recs">
          {RECOMMENDED.map(r => (
            <li key={r.topic}>
              <Link href={`/lesson/visual?topic=${encodeURIComponent(r.topic)}`}>
                <b>{r.topic}</b><span className="m mut">{r.meta}</span>
              </Link>
            </li>
          ))}
          {LOCKED.map(r => (
            <li key={r.topic}>
              <div className="mut"><span>{r.topic}</span><span className="m">{r.meta}</span></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
