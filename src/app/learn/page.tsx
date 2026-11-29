import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import PageHeader from "@/components/layout/PageHeader";
import Workspace, { ModeSwitch } from "./components/Workspace";
import "./learn.css";

export const metadata: Metadata = { title: "Learn" };

export default async function LearnPage() {
  // The mode, topic and agent come from the query string (/learn?mode=compiler). Rendering per
  // request puts the linked view in the first HTML instead of a fallback that then swaps.
  await connection();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Learn" }]}
        title="Tutor & compiler"
        sub="Ask the tutor a question, or write and run code. One workspace, same layout as the visualizer."
        actions={<Suspense fallback={null}><ModeSwitch /></Suspense>}
      />
      <main id="main" className="wrap" style={{ paddingTop: 36, paddingBottom: 80 }}>
        <Suspense fallback={<div className="panel lw lw-loading" aria-busy="true" aria-label="Loading the workspace" />}>
          <Workspace />
        </Suspense>
      </main>
    </>
  );
}
