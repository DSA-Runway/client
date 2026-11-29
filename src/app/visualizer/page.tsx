import type { Metadata } from "next";
import { connection } from "next/server";
import PageHeader from "@/components/layout/PageHeader";
import Visualizer from "./Visualizer";
import "./visualizer.css";

export const metadata: Metadata = { title: "Visualizer" };

const REFERENCE: { title: string; lines: string[] }[] = [
  { title: "Linked list", lines: ["Insert Head: O(1)", "Insert Tail: O(n)", "Delete: O(n)", "Access: O(n)"] },
  { title: "Graph (BFS)", lines: ["Time: O(V + E)", "Space: O(V)", "Uses: Queue", "Finds: Shortest path"] },
  { title: "Binary tree", lines: ["Insert: O(log n)", "Search: O(log n)", "Inorder = sorted", "Height: O(log n)"] },
  { title: "Bubble sort", lines: ["Best: O(n)", "Avg: O(n²)", "Worst: O(n²)", "Space: O(1) in-place"] },
];

export default async function VisualizerPage() {
  // The tab comes from the query string (/visualizer?structure=graph&algo=bfs). Rendering per
  // request puts the linked tab in the first HTML instead of the default one that then swaps.
  await connection();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Visualizer" }]}
        title="DSA visualizer"
        sub="Watch algorithms run step-by-step. Play it, or press Step and predict the next move."
        actions={<span className="sign">Interactive</span>}
      />
      <main id="main" className="wrap" style={{ paddingTop: 36, paddingBottom: 80, display: "flex", flexDirection: "column", gap: 24 }}>
        <Visualizer />

        <section className="vz-ref" aria-labelledby="vz-ref-title">
          <h2 id="vz-ref-title" className="sr-only">Complexity reference</h2>
          {REFERENCE.map(block => (
            <div key={block.title} className="rule">
              <h3 className="d">{block.title}</h3>
              <ul className="m mut">
                {block.lines.map(line => <li key={line}>{line}</li>)}
              </ul>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
