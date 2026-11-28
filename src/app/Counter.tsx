"use client";

import { useEffect, useRef } from "react";

/**
 * Counts from 0 to `to` the first time the element scrolls into view.
 * The final value is rendered on the server (and kept with reduced motion);
 * the count-up only rewrites the node's text, so it is purely decorative.
 */
export default function Counter({ to, duration = 1200, className, style }: {
  to: number;
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(to * eased));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    el.textContent = "0";
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); run(); }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); el.textContent = String(to); };
  }, [to, duration]);

  return <span ref={ref} className={className} style={style}>{to}</span>;
}
