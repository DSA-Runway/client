"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useSession } from "@/lib/auth";
import { useProfileName } from "@/lib/useProfileName";
import Wordmark from "./Wordmark";

export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/learn", label: "Learn" },
  { href: "/visualizer", label: "Visualizer" },
  { href: "/topics", label: "Topics" },
  { href: "/sheets", label: "Sheets" },
  { href: "/team", label: "Team" },
];

/** Routes that render their own full-screen layout, without the shared shell. */
export const BARE_ROUTES = ["/login", "/signup", "/forgot-password"];
export const isBareRoute = (pathname: string) => BARE_ROUTES.some(r => pathname === r || pathname.startsWith(`${r}/`));

const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19";
const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";
const BARS = "M4 7h16M4 12h16M4 17h16";
const CROSS = "M6 6l12 12M18 6L6 18";

export function initialsOf(name: string) {
  return name.split(" ").filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
}

function isActive(href: string, pathname: string) {
  if (href === "/") return pathname === "/";
  // Lessons are reached from Topics, so they keep Topics lit.
  if (href === "/topics" && pathname.startsWith("/lesson")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The floating glass pill. Mounted once in the root layout so it persists across
 * navigations; it sits over the hero film or the page header band (see .nav-rail).
 * Below 860px the links move into a menu that drops under the pill.
 */
export default function Navbar() {
  const pathname = usePathname();
  const { isDark, toggleTheme } = useTheme();
  const { data: session, status } = useSession();
  const { name } = useProfileName();
  const rail = useRef<HTMLElement>(null);
  // The route the menu was opened on: navigating anywhere closes it without an effect.
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const menuOpen = menuAt === pathname;

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuAt(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const onDown = (e: PointerEvent) => { if (!rail.current?.contains(e.target as Node)) close(); };
    // The menu only exists on a phone: turning the device or widening the window puts the links back in the pill.
    const wide = window.matchMedia("(min-width: 861px)");
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    wide.addEventListener("change", close);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      wide.removeEventListener("change", close);
    };
  }, [menuOpen]);

  if (isBareRoute(pathname)) return null;

  const displayName = name || session?.user?.name || "DSA Learner";
  // Signed out: Log in + Start learning. The avatar is for an account, or a visitor who chose guest mode.
  // While the session is still loading the pill shows neither, except on the landing page, which speaks to visitors.
  const guestCta = status === "unauthenticated" || (status === "loading" && pathname === "/");
  const signedIn = status === "authenticated";
  const closeMenu = () => setMenuAt(null);

  return (
    <header className="nav-rail" ref={rail}>
      <div>
        <div className="navp in">
          <Wordmark style={{ padding: "10px 0" }} />
          <nav className="navl" aria-label="Main">
            {NAV_ITEMS.map(item => {
              const on = isActive(item.href, pathname);
              return (
                <Link key={item.href} href={item.href} className={on ? "nl on" : "nl"} aria-current={on ? "page" : undefined}>
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="nav-tools">
            <button
              type="button"
              className="nav-theme"
              onClick={toggleTheme}
              aria-label="Switch between day and night theme"
              aria-pressed={!isDark}
              title={isDark ? "Switch to day" : "Switch to night"}
            >
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={isDark ? SUN : MOON} />
              </svg>
            </button>
            {guestCta ? (
              <>
                <Link href="/login" className="nl hide-m nav-login" style={{ color: "var(--ink)" }}>Log in</Link>
                <Link href="/learn" className="go sm hide-m" style={{ minHeight: 44 }}>Start learning</Link>
              </>
            ) : signedIn && (
              <Link href="/profile" className="nav-avatar" aria-label={`Profile settings for ${displayName}`} title={displayName}>
                {initialsOf(displayName)}
              </Link>
            )}
            <button
              type="button"
              className="nav-menu-btn"
              onClick={() => setMenuAt(menuOpen ? null : pathname)}
              aria-label={menuOpen ? "Close the menu" : "Open the menu"}
              aria-expanded={menuOpen}
              aria-controls="nav-menu"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d={menuOpen ? CROSS : BARS} />
              </svg>
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav id="nav-menu" className="mmenu" aria-label="Menu">
            {NAV_ITEMS.map(item => {
              const on = isActive(item.href, pathname);
              return (
                <Link key={item.href} href={item.href} className={on ? "ml on" : "ml"} aria-current={on ? "page" : undefined} onClick={closeMenu}>
                  {item.label}<span aria-hidden="true">→</span>
                </Link>
              );
            })}
            {guestCta && (
              <div className="mmenu-cta">
                <Link href="/login" className="alt" onClick={closeMenu}>Log in</Link>
                <Link href="/learn" className="go" onClick={closeMenu}>Start learning</Link>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
