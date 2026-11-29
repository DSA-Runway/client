import { isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * "The canonical loop" -> "the-canonical-loop". Emphasis and code markers are
 * dropped rather than turned into dashes, so the raw Markdown of a heading and
 * its rendered text give the same slug.
 */
const slug = (text: string) => text.toLowerCase().replace(/[`*_~]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Hands out `prefix-slug`, numbering repeats, so ids stay unique within one document. */
function idMaker(prefix: string) {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = `${prefix}-${slug(text) || "section"}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** Authored one-liners (summaries, approach names, complexity) carry inline Markdown; this is their text for attributes and metadata. */
export const mdPlain = (text: string) => text.replace(/\*\*|__|`/g, "").replace(/\*(\S[^*]*)\*/g, "$1");

export type MdHeading = { id: string; text: string };

/**
 * The `##` headings of an authored document, with the ids <Md idPrefix> gives
 * them, for an in-page nav. Fenced code is skipped, and inline markup is
 * stripped the same way rendering strips it, so the two always agree.
 */
export function mdHeadings(markdown: string, idPrefix: string): MdHeading[] {
  const nextId = idMaker(idPrefix);
  const out: MdHeading[] = [];
  let fence: string | null = null;
  for (const line of markdown.split("\n")) {
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) { fence = fence ? (f[1][0] === fence ? null : fence) : f[1][0]; continue; }
    if (fence) continue;
    const h = line.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/);
    if (!h) continue;
    const text = h[2].replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*~]/g, "");
    // Every heading takes an id (so numbering of repeats matches), only `##` is listed.
    const id = nextId(text);
    if (h[1].length <= 2) out.push({ id, text });
  }
  return out;
}

/**
 * Renders authored lesson Markdown. No "use client": usable from the server page
 * and from the client player alike.
 *
 * - `inline` renders phrasing content only (a span, paragraphs unwrapped) so a
 *   one-line step or answer can sit inside a button, a list item or a heading.
 * - Headings are demoted one level: the page owns h1 and each section's h2.
 * - `idPrefix` gives headings stable ids (see mdHeadings).
 * - Tables scroll inside their own box; code blocks are night surfaces.
 */
export default function Md({ children, inline = false, idPrefix }: { children: string; inline?: boolean; idPrefix?: string }) {
  const nextId = idPrefix ? idMaker(idPrefix) : null;
  const idFor = (c: ReactNode) => nextId?.(textOf(c));

  const components: Components = {
    a: ({ href, children: c }) => (
      <a href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel={href?.startsWith("http") ? "noreferrer" : undefined}>{c}</a>
    ),
    h1: ({ children: c }) => <h3 id={idFor(c)}>{c}</h3>,
    h2: ({ children: c }) => <h3 id={idFor(c)}>{c}</h3>,
    h3: ({ children: c }) => <h4 id={idFor(c)}>{c}</h4>,
    h4: ({ children: c }) => <h5 id={idFor(c)}>{c}</h5>,
    // tabIndex: a scrollable region has to be reachable from the keyboard
    table: ({ children: c }) => <div className="md-scroll" tabIndex={0} role="region" aria-label="Table"><table>{c}</table></div>,
    pre: ({ children: c }) => <pre data-theme="dark" tabIndex={0}>{c}</pre>,
    ...(inline ? { p: ({ children: c }) => <span>{c}</span> } : null),
  };

  const body = <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{children}</ReactMarkdown>;
  return inline ? <span className="md md-inline">{body}</span> : <div className="md">{body}</div>;
}
