"use client";

import { useEffect, useRef } from "react";

/**
 * Counts from 0 up to `to` the first time the element scrolls into view, and
 * again from the previous value whenever `to` changes. The final value is what
 * the server renders (and what reduced-motion users see), so the count-up is
 * purely decorative: it only rewrites the node's text, never React state, so
 * the parent never re-renders per frame.
 */
export default function Counter({
  to,
  duration = 1200,
  format = (n: number) => Math.round(n).toLocaleString(),
  className,
  style,
}: {
  to: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const armed = useRef(false);
  const fmt = useRef(format);

  useEffect(() => {
    fmt.current = format;
  }, [format]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.current = to;
      el.textContent = fmt.current(to);
      return;
    }

    let raf = 0;
    const run = () => {
      const from = shown.current;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        shown.current = from + (to - from) * eased;
        el.textContent = fmt.current(shown.current);
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    if (armed.current) { run(); return () => cancelAnimationFrame(raf); }

    el.textContent = fmt.current(0);
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); armed.current = true; run(); }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to, duration]);

  return <span ref={ref} className={["count", className].filter(Boolean).join(" ")} style={style}>{format(to)}</span>;
}
