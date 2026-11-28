"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts a number up from 0 (or from its previous value) when it first scrolls
 * into view and whenever `value` changes. Renders tabular digits so the tile
 * width never jitters. Honours prefers-reduced-motion.
 */
export default function Counter({
  value,
  duration = 1100,
  format = (n: number) => Math.round(n).toLocaleString(),
  className,
  style,
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  const [armed, setArmed] = useState(false);

  // Start once the element is on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) { setArmed(true); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setArmed(true); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!armed) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (reduce || start === value) { from.current = value; setShown(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const v = start + (value - start) * ease(p);
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [armed, value, duration]);

  return <span ref={ref} className={["count", className].filter(Boolean).join(" ")} style={style}>{format(shown)}</span>;
}
