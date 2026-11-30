"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, ReactNode } from "react";

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({ isDark: true, toggleTheme: () => {} });

/* The theme lives on <html data-theme>; the inline script in layout.tsx sets it
   before paint. React reads it through an external store, so the first client
   render already matches the real theme (no sun/moon flash) while hydration
   still uses the server snapshot ("dark"). */
function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
const getSnapshot = () => document.documentElement.getAttribute("data-theme") !== "light";
const getServerSnapshot = () => true;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    const next = getSnapshot() ? "light" : "dark";
    try { localStorage.setItem("dsa-theme", next); } catch {}

    // While the palette changes, every element's own colour transition is off (see
    // html[data-theme-switch] in globals.css): otherwise buttons and chips fade over
    // a quarter second while the page around them has already changed.
    const done = () => root.removeAttribute("data-theme-switch");
    root.setAttribute("data-theme-switch", "");
    const apply = () => root.setAttribute("data-theme", next);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && typeof document.startViewTransition === "function") {
      // The whole page cross-fades as one picture.
      document.startViewTransition(apply).finished.then(done, done);
    } else {
      apply();
      requestAnimationFrame(() => requestAnimationFrame(done));
    }
  }, []);

  // The browser's own chrome (the phone address bar) takes the page colour of the chosen
  // theme, not of the system setting the server-rendered tags are keyed on.
  useEffect(() => {
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(m => {
      m.removeAttribute("media");
      m.content = isDark ? "#0a0b0d" : "#f4f4f1";
    });
  }, [isDark]);

  const value = useMemo(() => ({ isDark, toggleTheme }), [isDark, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
