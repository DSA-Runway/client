import Navbar from "./Navbar";
import RevealObserver from "@/components/motion/RevealObserver";

export type Blob = { color: string; size: number | [number, number]; style: React.CSSProperties; opacity: number };

/** The default pair of drifting background blobs used on most content pages. */
export const DEFAULT_BLOBS: Blob[] = [
  { color: "#6d4dff", size: 520, opacity: 0.22, style: { right: -200, top: -140 } },
  { color: "#f59e0b", size: 480, opacity: 0.16, style: { left: -220, top: 260 } },
];

/**
 * Page frame for every content page: themed background, drifting blobs,
 * the floating navbar, scroll-reveal observer, then the page. Pass `className`
 * to scope page-specific CSS (e.g. ".pg-dashboard .card { … }").
 */
export default function PageShell({
  children,
  blobs = DEFAULT_BLOBS,
  className,
  navbar = true,
}: {
  children: React.ReactNode;
  blobs?: Blob[];
  className?: string;
  navbar?: boolean;
}) {
  return (
    <div className={className} style={{ background: "var(--bg)", position: "relative", overflow: "clip", minHeight: "100vh" }}>
      {blobs.map((b, i) => {
        const [w, h] = Array.isArray(b.size) ? b.size : [b.size, b.size];
        return (
          <div key={i} aria-hidden="true" className="blob" style={{ width: w, height: h, background: b.color, opacity: b.opacity, ...b.style }} />
        );
      })}
      {navbar && <Navbar />}
      <RevealObserver />
      {children}
    </div>
  );
}
