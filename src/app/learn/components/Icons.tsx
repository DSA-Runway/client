// Inline SVG icons from the design + language badges.
import type { CSSProperties } from "react";

export const ICONS = {
  compiler: "M14 3H6v18h12V7zM14 3v4h4M10 12l-2 2 2 2M14 12l2 2-2 2",
  agents: "M5 9h14v10H5zM12 5v4M9 14h.01M15 14h.01M2 13v3M22 13v3",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  dashboard: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  attach: "M20 11l-8 8a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01",
  pdf: "M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  close: "M6 6l12 12M18 6L6 18",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  palette: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1-.8-1.3-.8-2.2 0-.8.7-1.3 1.5-1.3H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01",
} as const;

export function Icon({ d, size = 20, stroke = 1.8, style }: { d: string; size?: number; stroke?: number; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d={d} />
    </svg>
  );
}

const BADGES: Record<string, { bg: string; fg: string; text: string; pad: string }> = {
  cpp:        { bg: "#00599C", fg: "#FFF",    text: "C++", pad: "2px 4px" },
  python:     { bg: "#3776AB", fg: "#FFD43B", text: "PY",  pad: "2px 5px" },
  java:       { bg: "#E76F00", fg: "#060913", text: "JV",  pad: "2px 4px" },
  javascript: { bg: "#F7DF1E", fg: "#000",    text: "JS",  pad: "2px 5px" },
};

/** Small language monogram, as drawn in the design's file rows and tabs. */
export function LangBadge({ langId }: { langId: string }) {
  const b = BADGES[langId] ?? { bg: "#64748b", fg: "#fff", text: "?", pad: "2px 5px" };
  return (
    <b aria-hidden="true" style={{ fontSize: "9px", lineHeight: 1.3, padding: b.pad, borderRadius: "3px", background: b.bg, color: b.fg, flex: "none", fontFamily: "var(--font-mono), monospace" }}>
      {b.text}
    </b>
  );
}
