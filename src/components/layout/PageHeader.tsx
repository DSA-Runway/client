import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";

export type Crumb = { label: string; href?: string };

/**
 * The page header band: breadcrumb, title, one line of description and the
 * page's main action, over the runway-at-night still with a dark scrim. Every
 * page except the landing page and auth opens with it. Its top padding
 * (.undernav) leaves room for the floating navbar. Night palette in both themes.
 *
 *   <PageHeader
 *     crumbs={[{ label: "Home", href: "/" }, { label: "Dashboard" }]}
 *     title={<>Welcome back, <mark>Ada</mark></>}
 *     sub="Continue your DSA journey."
 *     actions={<Link className="go" href="/learn">Resume learning</Link>}
 *   />
 */
export default function PageHeader({
  crumbs,
  title,
  sub,
  actions,
  children,
}: {
  crumbs: Crumb[];
  title: React.ReactNode;
  sub?: React.ReactNode;
  actions?: React.ReactNode;
  /** Extra content under the description, inside the band (chips, meta rows). */
  children?: React.ReactNode;
}) {
  return (
    <section className="band" data-theme="dark">
      <Image className="band-img" src="/media/posters/runway-night.jpg" alt="" fill priority sizes="100vw" />
      <div className="band-scrim" />
      <div className="wrap undernav band-in in">
        <div style={{ minWidth: 0 }}>
          <nav aria-label="Breadcrumb" className="band-crumbs">
            {crumbs.map((c, i) => (
              <Fragment key={`${c.label}-${i}`}>
                {i > 0 && <span aria-hidden="true">/</span>}
                {c.href && i < crumbs.length - 1
                  ? <Link href={c.href}>{c.label}</Link>
                  : <span aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>}
              </Fragment>
            ))}
          </nav>
          <h1 className="d band-title">{title}</h1>
          {sub && <p className="band-sub">{sub}</p>}
          {children}
        </div>
        {actions && <div className="band-actions">{actions}</div>}
      </div>
    </section>
  );
}
