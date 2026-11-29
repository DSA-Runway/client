"use client";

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
];

/** Routes that render their own full-screen layout, without the shared shell. */
export const BARE_ROUTES = ["/login", "/signup", "/forgot-password"];
export const isBareRoute = (pathname: string) => BARE_ROUTES.some(r => pathname === r || pathname.startsWith(`${r}/`));

const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19";
const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";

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
 */
export default function Navbar() {
  const pathname = usePathname();
  const { isDark, toggleTheme } = useTheme();
  const { data: session, isGuest, status } = useSession();
  const { name } = useProfileName();

  if (isBareRoute(pathname)) return null;

  const displayName = name || session?.user?.name || "DSA Learner";
  // The landing page speaks to visitors: guests get Log in + Start learning there.
  const guestCta = pathname === "/" && (isGuest || status === "loading");

  return (
    <header className="nav-rail">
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
                <Link href="/login" className="nl" style={{ color: "var(--ink)" }}>Log in</Link>
                <Link href="/learn" className="go sm nav-cta" style={{ minHeight: 44 }}>Start learning</Link>
              </>
            ) : (
              <Link href="/profile" className="nav-avatar" aria-label={`Profile settings for ${displayName}`} title={displayName}>
                {initialsOf(displayName)}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
