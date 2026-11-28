"use client";

import dynamic from "next/dynamic";

/**
 * The studio is entirely client-driven (backend session in localStorage,
 * speech APIs, WebSocket), so it renders client-only. This also keeps the
 * scroll-reveal observer from touching streamed-but-not-yet-hydrated markup,
 * which React would otherwise report as a hydration mismatch in dev.
 */
const Studio = dynamic(() => import("./Studio"), {
  ssr: false,
  loading: () => (
    <main className="wrap" style={{ paddingTop: 44, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 24 }} aria-busy="true">
      <div className="skel" style={{ height: 14, width: 220 }} />
      <div className="skel" style={{ height: 56, width: 520, maxWidth: "100%" }} />
      <div className="skel" style={{ height: 118 }} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 24 }}>
        <div className="skel" style={{ aspectRatio: "16 / 9" }} />
        <div className="skel" style={{ height: 320 }} />
      </div>
    </main>
  ),
});

export default function StudioClient() {
  return <Studio />;
}
