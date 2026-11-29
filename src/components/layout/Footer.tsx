"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isBareRoute } from "./Navbar";
import Wordmark from "./Wordmark";

const COLUMNS = [
  {
    title: "Learn",
    links: [
      { href: "/learn", label: "AI Tutor Session" },
      { href: "/visualizer", label: "Algorithm Visualizer" },
      { href: "/topics", label: "DSA Topics" },
      { href: "/sheets", label: "DSA Sheets" },
      { href: "/dashboard", label: "Progress Dashboard" },
    ],
  },
  {
    title: "DSARunway",
    links: [
      { href: "/", label: "Home" },
      { href: "/login", label: "Learner Login" },
      { href: "/signup", label: "Create Account" },
      { href: "/profile", label: "My Profile" },
    ],
  },
];

/** Link columns, the Thapar credit and the large faint wordmark. Night palette in both themes. */
export default function Footer() {
  const pathname = usePathname();
  if (isBareRoute(pathname)) return null;

  return (
    <footer className="foot" data-theme="dark">
      <div className="wrap foot-cols">
        <div>
          <Wordmark style={{ color: "#f2f3ee" }} />
          <p className="mut" style={{ fontSize: 14, margin: "12px 0 0", maxWidth: "42ch" }}>
            Learn DSA through Socratic AI tutoring, live visualizations, and personalized learning paths — built by the DSARunway team at Thapar Institute.
          </p>
        </div>
        {COLUMNS.map(col => (
          <nav key={col.title} className="foot-col" aria-label={col.title}>
            <div className="lab" style={{ marginBottom: 8 }}>{col.title}</div>
            {col.links.map(l => <Link key={l.label} href={l.href}>{l.label}</Link>)}
          </nav>
        ))}
        <div className="foot-col">
          <div className="lab" style={{ marginBottom: 8 }}>Capstone</div>
          <span style={{ padding: "8px 0" }}>Thapar Institute of Engineering &amp; Technology</span>
          <span className="mut" style={{ padding: "8px 0", fontSize: 14 }}>TIET–UQ Centre of Excellence in Data Science and AI</span>
        </div>
      </div>
      <div className="wrap m foot-legal">
        <span>© 2025–26 DSARunway. A capstone project at Thapar Institute of Engineering &amp; Technology, TIET–UQ Centre of Excellence in Data Science and AI.</span>
        <span>Sachin Goyal · Raghav Chhabra · Aksh Khurana · Prachi</span>
      </div>
      <div aria-hidden="true" className="foot-mark">DSA<span>Runway</span></div>
    </footer>
  );
}
