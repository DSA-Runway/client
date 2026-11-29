import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Page not found" };

const PLACES = [
  { href: "/learn", title: "Learn", note: "Ask the tutor, or write and run code" },
  { href: "/visualizer", title: "Visualizer", note: "Watch an algorithm run step by step" },
  { href: "/topics", title: "Topics", note: "The curriculum, gate by gate" },
  { href: "/sheets", title: "Sheets", note: "Curated problem sheets" },
];

export default function NotFound() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "404" }]}
        title={<>This runway is <span className="acc">closed</span></>}
        sub="There is no page at this address. It may have moved, or the link may be mistyped."
        actions={<Link className="go" href="/">Back to home <span aria-hidden="true">→</span></Link>}
      />
      <main id="main" className="wrap" style={{ paddingTop: 36, paddingBottom: 80 }}>
        <div className="lab" style={{ marginBottom: 12 }}>Clear for departure</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: 12 }}>
          {PLACES.map(p => (
            <Link key={p.href} href={p.href} className="box hov" style={{ display: "block", padding: "18px 20px" }}>
              <span className="d" style={{ display: "block", fontSize: 24 }}>{p.title}</span>
              <span className="mut" style={{ display: "block", fontSize: 14, marginTop: 6 }}>{p.note}</span>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
