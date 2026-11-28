"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Adds `data-in` to every `[data-reveal]` element once it scrolls into view
 * (one-shot), including elements rendered later (lists that load, tabs that
 * open). Styles live in globals.css. Mount once per page tree; PageShell does.
 */
export default function RevealObserver({ root }: { root?: React.RefObject<HTMLElement | null> } = {}) {
  const pathname = usePathname();
  useEffect(() => {
    const scope: ParentNode = root?.current ?? document;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The marker is a data attribute, not a class: React re-applies `className`
    // during hydration of streamed/suspended subtrees and would flag a class we
    // added early as a mismatch; an attribute React doesn't own is left alone.
    const show = (el: Element) => el.setAttribute("data-in", "");
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    // No layout reads here: IntersectionObserver reports already-visible targets
    // asynchronously, after the hidden state has painted, so the transition runs.
    const arm = (el: Element) => {
      if (el.hasAttribute("data-in")) return;
      if (reduce) show(el); else io.observe(el);
    };
    scope.querySelectorAll("[data-reveal]").forEach(arm);

    // Elements rendered later (lists that load, cards that expand): batch per frame.
    let pending: Element[] = [];
    let raf = 0;
    const flush = () => { raf = 0; const batch = pending; pending = []; batch.forEach(arm); };
    const mo = new MutationObserver(muts => {
      for (const m of muts) m.addedNodes.forEach(n => {
        if (!(n instanceof Element)) return;
        if (n.hasAttribute("data-reveal")) pending.push(n);
        n.querySelectorAll?.("[data-reveal]").forEach(el => pending.push(el));
      });
      if (pending.length && !raf) raf = requestAnimationFrame(flush);
    });
    mo.observe(scope === document ? document.body : (scope as Element), { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [pathname, root]);
  return null;
}

/** Marks an <img>/<video> as loaded so `.img-load` can fade it in. */
export function onMediaLoad(e: React.SyntheticEvent<HTMLElement>) {
  e.currentTarget.classList.add("img-in");
}
