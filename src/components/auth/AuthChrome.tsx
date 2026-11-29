"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/context/ThemeContext";

const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19";
const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";

/* The card rises in on the first auth screen of a visit only. Moving between
   login, signup and forgot-password is a route change, and the per-route fade
   (template.tsx) is enough there; replaying the rise would make the card jump. */
let seenAuth = false;

export function AuthCard({ children }: { children: React.ReactNode }) {
  const [first] = useState(() => !seenAuth);
  useEffect(() => { seenAuth = true; }, []);
  return <div className={first ? "au-card in" : "au-card"}>{children}</div>;
}

/** The auth screens have no navbar, so they carry their own theme button. */
export function AuthThemeButton() {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className="nav-theme au-theme"
      onClick={toggleTheme}
      aria-label="Switch between day and night theme"
      aria-pressed={!isDark}
      title={isDark ? "Switch to day" : "Switch to night"}
    >
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={isDark ? SUN : MOON} />
      </svg>
    </button>
  );
}
