import type { Metadata } from "next";
import { cache } from "react";
import Form from "next/form";
import { notFound } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import { getSubtopicContent } from "@/content/registry";
import { CONTENT_IDS, hasContent } from "@/content/manifest";
import { categoryOf } from "@/lib/curriculum";
import { SUBTOPICS } from "@/lib/subtopics";
import Md, { mdHeadings, mdPlain } from "./Md";
import LessonBody from "./LessonBody";
import { DsrPill, LessonFinder } from "./LessonHeader";
import type { LessonRef } from "./LessonSections";
import "../player.css";
import "./lesson.css";

/** Dedupe the read between generateMetadata and the page within one request. */
const load = cache(getSubtopicContent);

type Props = { params: Promise<{ id: string }> };

const TITLES = new Map(Object.values(SUBTOPICS).flat().map(s => [s.id, s.title]));

const ref = (id: string): LessonRef => ({ id, title: TITLES.get(id) ?? id, linked: hasContent(id) });

const PIP = { Easy: "pE", Medium: "pM", Hard: "pH" } as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const content = await load(id);
  if (!content) return { title: "Lesson not found" };
  return { title: content.title, description: mdPlain(content.summary) };
}

export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  const content = await load(id);
  if (!content) notFound();

  const prereqs = (content.prerequisites ?? []).map(ref);
  const related = (content.relatedIds ?? []).map(ref);
  const summary = mdPlain(content.summary);
  const studioTopic = summary.length <= 120 ? `${content.title} — ${summary}` : content.title;
  const studioHref = `/lesson/visual?topic=${encodeURIComponent(studioTopic)}`;
  const finderOptions = CONTENT_IDS.map(cid => ({ id: cid, title: TITLES.get(cid) ?? cid }));
  const category = categoryOf(content.topic);
  const approaches = content.approaches.length;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Topics", href: "/topics" },
          ...(category ? [{ label: `Gate ${category.gate} · ${category.category}` }] : []),
          { label: content.topic },
        ]}
        title={content.title}
        sub={<Md inline>{content.summary}</Md>}
        actions={
          <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
            <span className="lab" style={{ color: "var(--ink2)" }}>
              <i className={`pip ${PIP[content.difficulty] ?? "pE"}`} aria-hidden="true" />
              {content.difficulty} · {approaches} approach{approaches === 1 ? "" : "es"}
            </span>
            <DsrPill />
          </div>
        }
      />
      <main id="main" className="wrap lp-main pg-lesson">
        {/* A plain GET form: the studio reads ?topic= and starts generating. */}
        <Form action="/lesson/visual" className="box lp-gen in" style={{ animationDelay: ".08s" }}>
          <label htmlFor="gen" className="lab">Generate a visual lesson</label>
          <input id="gen" name="topic" className="inp" defaultValue={studioTopic} placeholder="Any DSA topic or problem" required autoComplete="off" />
          <button type="submit" className="go">Generate lesson</button>
          <p className="lab lp-gen-wide" style={{ margin: 0 }}>
            Opens the Visual Lesson Studio: the AI teacher draws this topic frame by frame, then answers doubts about the frame you are on.
          </p>
        </Form>

        <LessonBody
          content={{ ...content, theory: "", intuition: undefined }}
          prereqs={prereqs}
          related={related}
          studioHref={studioHref}
          theory={<Md idPrefix="theory">{content.theory}</Md>}
          intuition={content.intuition ? <Md>{content.intuition}</Md> : null}
          theoryToc={mdHeadings(content.theory, "theory")}
        />

        <LessonFinder options={finderOptions} currentId={content.id} />
      </main>
    </>
  );
}
