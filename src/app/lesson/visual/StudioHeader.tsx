import PageHeader from "@/components/layout/PageHeader";

export type DsrState = "idle" | "earned" | "already";

const DSR_TEXT: Record<DsrState, string> = {
  idle: "Finish a lesson +10 DSR",
  earned: "+10 DSR earned",
  already: "Lesson DSR already earned today",
};

/** The studio's header band: the lesson's topic once one is open, its frame count and the DSR reward. */
export default function StudioHeader({ topic, total = 0, frameNo, dsr = "idle" }: { topic?: string; total?: number; frameNo?: number; dsr?: DsrState }) {
  return (
    <PageHeader
      crumbs={[{ label: "Home", href: "/" }, { label: "Topics", href: "/topics" }, { label: "Visual lesson studio" }]}
      title={topic || <>Visual lesson <span className="acc">studio</span></>}
      sub="Type any DSA topic. The AI teacher storyboards it, renders every frame, and answers doubts about the exact frame you're on."
      actions={
        <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
          {total > 0 && <span className="lab" style={{ color: "var(--ink2)" }}>{total} frames{frameNo ? ` · frame ${frameNo} / ${total}` : ""}</span>}
          {/* Green once earned: done */}
          <span className="sign" aria-live="polite" style={dsr === "earned" ? { background: "var(--grns)", color: "var(--grn)", borderColor: "transparent" } : undefined}>{DSR_TEXT[dsr]}</span>
        </div>
      }
    />
  );
}
