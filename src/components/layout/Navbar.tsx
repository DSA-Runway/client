"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useSession } from "@/lib/fakeAuth";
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

/** Floating glass pill header shared by every content page (not /learn or auth). */
export default function Navbar() {
  const pathname = usePathname();
  const { isDark, toggleTheme } = useTheme();
  const { data: session } = useSession();
  const { name } = useProfileName();
  const displayName = name || session?.user?.name || "DSA Learner";

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className="wrap"
      style={{
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 24px",
        marginTop: 14, paddingTop: 4, paddingBottom: 4, maxWidth: 1200,
        border: "1px solid var(--bd)", borderRadius: 28, background: "var(--glass)",
        backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
        position: "sticky", top: 14, zIndex: 40,
      }}
    >
      <Link href="/" className="serif" style={{ fontWeight: 700, fontSize: 17, color: "var(--tx)", padding: "12px 0" }}>
        DSA<span style={{ color: "#f59e0b" }}>Runway</span>
      </Link>
      <nav aria-label="Main" style={{ display: "flex", flexWrap: "wrap", gap: "4px 20px", flex: "1 1 auto", justifyContent: "center" }}>
        {NAV_ITEMS.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="nav"
            aria-current={isActive(item.href) ? "page" : undefined}
            style={isActive(item.href) ? { color: "var(--gt)" } : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <button
        onClick={toggleTheme}
        aria-label="Switch between dark and light theme"
        title="Switch theme"
        style={{
          width: 40, height: 40, flex: "none", borderRadius: "50%", border: "1px solid var(--bd2)",
          background: "transparent", color: "var(--tx)", display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={isDark ? SUN : MOON} />
        </svg>
      </button>
      <Link
        href="/profile"
        aria-label="Profile settings"
        style={{
          width: 40, height: 40, borderRadius: "50%", background: "#f59e0b", color: "#060913",
          fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        {initialsOf(displayName)}
      </Link>
    </header>
  );
}
