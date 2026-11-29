import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import { CURRICULUM, DONE_TOPICS, TOPIC_COUNT, categoryLessonCount, topicCoverage } from "@/lib/curriculum";
import { SUBTOPICS, groupSubtopics } from "@/lib/subtopics";
import { hasContent } from "@/content/manifest";
import TopicsView, { type Gate } from "./TopicsView";
import "./topics.css";

export const metadata: Metadata = {
  title: "Topics",
  description: "The whole DSA curriculum, gate by gate: every topic, its subtopics and the lessons written for them.",
};

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The view model is built here, on the server, so the client bundle carries the
// rows it renders and not the curriculum, subtopic and manifest modules.
const GATES: Gate[] = CURRICULUM.map(c => ({
  gate: c.gate,
  category: c.category,
  total: c.topics.length,
  done: c.topics.filter(x => x.score > 0).length,
  lessons: categoryLessonCount(c),
  topics: c.topics.map(x => {
    let n = 0;
    return {
      key: `${c.category}/${x.name}`,
      slug: slug(x.name),
      name: x.name,
      difficulty: x.difficulty,
      score: x.score,
      problems: x.problems,
      ...topicCoverage(x.name),
      groups: groupSubtopics(SUBTOPICS[x.name] ?? []).map(g => ({
        difficulty: g.difficulty,
        items: g.items.map(s => ({ n: ++n, id: s.id, title: s.title, lesson: hasContent(s.id) })),
      })),
    };
  }),
}));

const DONE = DONE_TOPICS.length;
const PCT = Math.round((DONE / TOPIC_COUNT) * 100);

// Opens on the first finished topic that has subtopics to show (falls back to the first topic).
const ALL = GATES.flatMap(g => g.topics);
const INITIAL_OPEN = (ALL.find(x => x.score > 0 && x.subtopics > 0) ?? ALL[0])?.key ?? null;

export default function TopicsPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Topics" }]}
        title="All topics"
        sub={`${TOPIC_COUNT} topics across ${CURRICULUM.length} gates. Open a topic to see its subtopics and authored lessons.`}
        actions={
          <div className="tp-prog">
            <div className="lab tp-prog-l">
              <span>{DONE} of {TOPIC_COUNT} topics completed</span>
              <span>{PCT}%</span>
            </div>
            <div className="dash" role="progressbar" aria-label="Topics completed" aria-valuemin={0} aria-valuemax={TOPIC_COUNT} aria-valuenow={DONE}>
              <i style={{ width: `${PCT}%` }} />
            </div>
          </div>
        }
      />
      <TopicsView gates={GATES} total={TOPIC_COUNT} initialOpen={INITIAL_OPEN} />
    </>
  );
}
