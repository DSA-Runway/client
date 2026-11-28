import type { Metadata } from "next";
import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import Studio from "./Studio";
import "./studio.css";

export const metadata: Metadata = {
  title: "Visual Lesson Studio · DSARunway",
  description: "Type any DSA topic and the AI teacher draws it frame by frame, then answers your doubts about the frame you are on.",
};

export default function VisualLessonPage() {
  return (
    <PageShell className="pg-studio">
      {/* useSearchParams needs a Suspense boundary for static rendering. */}
      <Suspense fallback={null}>
        <Studio />
      </Suspense>
    </PageShell>
  );
}
