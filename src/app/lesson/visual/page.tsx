import type { Metadata } from "next";
import PageShell from "@/components/layout/PageShell";
import StudioClient from "./StudioClient";
import "./studio.css";

export const metadata: Metadata = {
  title: "Visual Lesson Studio · DSARunway",
  description: "Type any DSA topic and the AI teacher draws it frame by frame, then answers your doubts about the frame you are on.",
};

export default function VisualLessonPage() {
  return (
    <PageShell className="pg-studio">
      <StudioClient />
    </PageShell>
  );
}
