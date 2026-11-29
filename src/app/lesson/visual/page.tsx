import type { Metadata } from "next";
import Studio from "./Studio";
import "../player.css";
import "./studio.css";

export const metadata: Metadata = {
  title: "Visual lesson",
  description: "Type any DSA topic and the AI teacher draws it frame by frame, then answers your doubts about the frame you are on.",
};

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/**
 * ?topic= generates that topic on arrival (the links from lessons, Learn and
 * the dashboard); ?session= resumes a saved lesson. Reading them here lets the
 * studio render on the server instead of waiting behind a client-only fallback.
 */
export default async function VisualLessonPage({ searchParams }: Props) {
  const q = await searchParams;
  return <Studio topic={first(q.topic)} session={first(q.session)} />;
}
