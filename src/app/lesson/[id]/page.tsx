import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageShell from "@/components/layout/PageShell";
import { getSubtopicContent } from "@/content/registry";
import { CONTENT_IDS, hasContent } from "@/content/manifest";
import { SUBTOPICS } from "@/lib/subtopics";
import Md from "./Md";
import LessonBody, { type LessonRef } from "./LessonBody";
import { DsrPill, LessonFinder } from "./LessonHeader";
import "./lesson.css";

/** Dedupe the read between generateMetadata and the page within one request. */
const load = cache(getSubtopicContent);

type Props = { params: Promise<{ id: string }> };

const TITLES = new Map(Object.values(SUBTOPICS).flat().map(s => [s.id, s.title]));

const ref = (id: string): LessonRef => ({ id, title: TITLES.get(id) ?? id, linked: hasContent(id) });

const DIFF: Record<string, [string, string]> = {
  Easy: ["var(--gr)", "var(--tgr)"],
  Medium: ["var(--gt)", "var(--tgold)"],
  Hard: ["var(--rd)", "var(--tpk)"],
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const content = await load(id);
  if (!content) return { title: "Lesson not found · DSARunway" };
  return { title: `${content.title} · DSARunway lesson`, description: content.summary };
}

export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  const content = await load(id);
  if (!content) notFound();

  const words = content.title.split(" ");
  const head = words.length > 1 ? words.slice(0, -1).join(" ") + " " : "";
  const tail = words[words.length - 1];
  const [dc, dbg] = DIFF[content.difficulty] ?? DIFF.Easy;
  const prereqs = (content.prerequisites ?? []).map(ref);
  const related = (content.relatedIds ?? []).map(ref);
  const studioTopic = content.summary.length <= 120 ? `${content.title} — ${content.summary}` : content.title;
  const studioHref = `/lesson/visual?topic=${encodeURIComponent(studioTopic)}`;
  const finderOptions = CONTENT_IDS.map(cid => ({ id: cid, title: TITLES.get(cid) ?? cid }));

  return (
    <PageShell className="pg-lesson">
      <main className="wrap" style={{ paddingTop: 32, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 24 }}>
        <div data-reveal="up" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <nav aria-label="Breadcrumb" className="lbl" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Link href="/topics" style={{ color: "var(--mut)" }}>Topics</Link>
            <span aria-hidden="true">/</span>
            <span style={{ color: "var(--mut)" }}>{content.topic}</span>
            <span aria-hidden="true">/</span>
            <span style={{ color: "var(--gt)" }}>{content.title}</span>
          </nav>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center", justifyContent: "space-between" }}>
            <h1 className="h tight" style={{ fontSize: "clamp(32px,4vw,52px)", fontWeight: 800, lineHeight: 1.05 }}>
              {head}<span className="grad">{tail}</span>
            </h1>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span className="badge" style={{ background: dbg, color: dc }}>{content.difficulty}</span>
              <span className="badge count" style={{ background: "var(--well)", color: "var(--mut2)" }}>{content.approaches.length} approach{content.approaches.length === 1 ? "" : "es"}</span>
              <DsrPill />
            </div>
          </div>
          <p className="mut" style={{ maxWidth: "70ch" }}>{content.summary}</p>
        </div>

        <Link
          href={studioHref}
          className="card lift"
          data-reveal="scale"
          style={{ "--d": ".08s", padding: "16px 20px", display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", color: "var(--tx)", background: "linear-gradient(120deg,var(--tgold),var(--pan) 70%)", borderColor: "var(--bgold)" } as React.CSSProperties}
        >
          <span aria-hidden="true" style={{ width: 44, height: 44, flex: "none", borderRadius: 10, background: "#f59e0b", color: "#060913", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, animation: "pulse 2.6s infinite" }}>▶</span>
          <span style={{ flex: "1 1 280px" }}>
            <span className="h tight" style={{ display: "block", fontSize: 20, fontWeight: 700 }}>Watch it as a visual lesson</span>
            <span className="mut" style={{ fontSize: 14 }}>The AI teacher draws this algorithm step by step, then answers doubts about the frame you&apos;re on.</span>
          </span>
          <span className="btn">Open in the studio →</span>
        </Link>

        <LessonFinder options={finderOptions} currentId={content.id} />

        <LessonBody
          content={{ ...content, theory: "", intuition: undefined }}
          prereqs={prereqs}
          related={related}
          studioHref={studioHref}
          theory={<Md>{content.theory}</Md>}
          intuition={content.intuition ? <Md>{content.intuition}</Md> : null}
        />
      </main>
    </PageShell>
  );
}
