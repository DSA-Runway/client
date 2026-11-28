"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({ isDark: true, toggleTheme: () => {} });

/**
 * Theme lives on <html data-theme="dark|light">; every colour in globals.css
 * reads from CSS variables keyed off that attribute. layout.tsx applies the
 * saved value before paint; this provider keeps React state in sync with it.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setIsDark(document.documentElement.getAttribute("data-theme") !== "light");
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    try { localStorage.setItem("dsa-theme", next ? "dark" : "light"); } catch {}
    document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
  };

  return <ThemeContext.Provider value={{ isDark, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
