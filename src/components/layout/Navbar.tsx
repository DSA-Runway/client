"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useSession } from "@/lib/auth";
import { useProfileName } from "@/lib/useProfileName";

export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/learn", label: "Learn" },
  { href: "/visualizer", label: "Visualizer" },
  { href: "/topics", label: "Topics" },
  { href: "/sheets", label: "Sheets" },
];

const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19";
const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";

export function initialsOf(name: string) {
  return name.split(" ").filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
}

/* The slide-down entrance plays once per session, not on every route change. */
let seenNav = false;

/* Pill geometry: 56px tall, inner gutter 24px (matches .wrap), so its outer edge sits
   exactly on the page's .wrap edge at every width. Active item = 2px amber underline. */
const CSS = `
.wrap.nb { display: flex; flex-wrap: wrap; align-items: center; gap: 0 20px; height: 56px; margin-top: 6px;
  border: 1px solid var(--bd); border-radius: 14px; background: var(--glass);
  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); position: sticky; top: 6px; z-index: 40; }
.nb-in { animation: nb-in .6s cubic-bezier(.2, .7, .2, 1) both; }
.nb-brand { display: inline-flex; align-items: center; height: 100%; font-weight: 700; font-size: 17px; color: var(--tx); flex: none; }
.nb-brand:hover { color: var(--tx); }
.nb-nav { display: flex; align-items: center; gap: 4px; flex: 1 1 auto; justify-content: center; height: 100%; min-width: 0; }
.nb-item { position: relative; display: inline-flex; align-items: center; height: 100%; padding: 0 10px; font-size: 14px; font-weight: 500; color: var(--mut); white-space: nowrap; border-radius: 8px; transition: color .18s; }
.nb-item:hover { color: var(--tx); }
.nb-item::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 1px; background: var(--gt); transform: scaleX(0); transform-origin: left; transition: transform .25s cubic-bezier(.2, .7, .2, 1); }
.nb-item[aria-current="page"] { color: var(--tx); }
.nb-item[aria-current="page"]::after { transform: scaleX(1); }
.nb-item:focus-visible { outline: 2px solid var(--cy); outline-offset: -4px; }
.nb-tools { display: flex; align-items: center; gap: 8px; margin-left: auto; flex: none; }
.nb-btn { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--bd2); background: transparent; color: var(--tx);
  display: inline-flex; align-items: center; justify-content: center; flex: none; transition: border-color .18s, background .18s; }
.nb-btn:hover { border-color: var(--gt); color: var(--tx); }
.nb-avatar { background: var(--gt); color: #060913; border-color: transparent; font-weight: 700; font-size: 12px; font-family: var(--font-mono); }
.nb-avatar:hover { color: #060913; filter: brightness(1.08); }
@media (max-width: 820px) {
  .wrap.nb { height: auto; padding-bottom: 0; row-gap: 0; }
  .nb-brand, .nb-tools { height: 52px; }
  .nb-nav { order: 3; flex: 1 1 100%; height: 44px; justify-content: flex-start; border-top: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  .nb-nav::-webkit-scrollbar { display: none; }
  .nb-item::after { bottom: 0; }
}
@keyframes nb-in { from { opacity: 0; transform: translateY(-12px); } }
`;

/** Floating glass pill header shared by every content page (not /learn or auth). */
export default function Navbar() {
  const pathname = usePathname();
  const { isDark, toggleTheme } = useTheme();
  const { data: session } = useSession();
  const { name } = useProfileName();
  const displayName = name || session?.user?.name || "DSA Learner";
  const [first] = useState(() => !seenNav);
  useEffect(() => { seenNav = true; }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className={`wrap nb${first ? " nb-in" : ""}`}>
      <style href="dsr-navbar" precedence="default">{CSS}</style>
      <Link href="/" className="serif nb-brand">
        DSA<span style={{ color: "#f59e0b" }}>Runway</span>
      </Link>
      <nav aria-label="Main" className="nb-nav">
        {NAV_ITEMS.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="nb-item"
            aria-current={isActive(item.href) ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="nb-tools">
        <button
          type="button"
          className="nb-btn"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          title="Switch theme"
        >
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
            <path d={isDark ? SUN : MOON} />
          </svg>
        </button>
        <Link href="/profile" aria-label="Profile settings" className="nb-btn nb-avatar">
          {initialsOf(displayName)}
        </Link>
      </div>
    </header>
  );
}
