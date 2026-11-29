"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Slim amber bar that sweeps across the top on every route change (not on first
 * load). The sweep is one CSS animation (.route-progress in globals.css) restarted
 * by remounting on each navigation; at rest, and under reduced motion, it is invisible.
 */
export default function RouteProgress() {
  const pathname = usePathname();
  const [prevPath, setPrevPath] = useState(pathname);
  const [run, setRun] = useState(0);

  // Adjust state during render (the React-endorsed pattern): no bar on first load.
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setRun(n => n + 1);
  }

  if (run === 0) return null;
  return <div key={run} className="route-progress" aria-hidden="true" />;
}
