"use client";

import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import { ALLOWED_DOMAIN, useSession } from "@/lib/auth";
import "./gate.css";

/**
 * Wraps a personal page (dashboard, profile). Signed in, the page renders;
 * signed out, it is replaced by an invitation to sign in. Nothing redirects: a
 * saved session that turns up late (the backend can take a minute to wake)
 * opens the page by itself.
 */
export default function AuthGate({ page, what, children }: {
  /** The page's name, for the breadcrumb and the header: "Dashboard". */
  page: string;
  /** What signing in gives here: "your progress, streak and DSR points". */
  what: string;
  children: React.ReactNode;
}) {
  const { status, available, error } = useSession();

  if (status === "authenticated") return children;

  const crumbs = [{ label: "Home", href: "/" }, { label: page }];

  if (status === "loading") {
    return (
      <>
        <PageHeader crumbs={crumbs} title={page} />
        <main id="main" className="wrap gate" role="status" aria-busy="true" aria-label={`Loading ${page.toLowerCase()}`}>
          <div className="skel" style={{ height: 220, borderRadius: 18 }} />
        </main>
      </>
    );
  }

  return (
    <>
      <PageHeader crumbs={crumbs} title={page} sub={`Sign in to see ${what}.`} />
      <main id="main" className="wrap gate">
        <section className="box in gate-card" aria-labelledby="gate-h">
          <span className="sign">Sign in required</span>
          <h2 id="gate-h" className="d">You are not signed in</h2>
          {/* Google sends people back to the page they were heading for, so a refused account is told here */}
          {error && <p role="alert" className="gate-err">{error}</p>}
          <p className="mut">
            This page belongs to an account. Sign in with your @{ALLOWED_DOMAIN} Google account to pick up where you left off.
          </p>
          {!error && available === null && (
            <p className="lab gate-note" role="status">
              <span className="spin" aria-hidden="true" /> Checking for a saved sign-in. If you are already signed in, this page opens by itself.
            </p>
          )}
          {available === false && (
            <p className="lab gate-note" role="status">Sign-in is not available on this server right now.</p>
          )}
          <div className="gate-acts">
            <Link className="go" href="/login">Sign in with Google <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
    </>
  );
}
