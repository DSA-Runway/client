"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { codeFor, LANGUAGE_LABELS, LANGUAGES, type CodeLanguage, type SubtopicContent } from "@/content/types";
import Md, { mdPlain, type MdHeading } from "./Md";

export type LessonRef = { id: string; title: string; linked: boolean };

/**
 * Everything under the player: theory with its in-page nav, then the design's
 * three columns (intuition / approaches / worked example, code, edge cases /
 * pitfalls / common doubts). Section headings carry stable ids.
 */
export default function LessonSections({
  content, theory, intuition, theoryToc, prereqs, related, ai, onPick,
}: {
  content: SubtopicContent;
  theory: ReactNode;
  intuition: ReactNode;
  theoryToc: MdHeading[];
  prereqs: LessonRef[];
  related: LessonRef[];
  ai: number;
  onPick: (approach: number) => void;
}) {
  const { approaches, examples } = content;
  const edgeCases = content.edgeCases ?? [];
  const pitfalls = content.pitfalls ?? [];
  const doubts = content.commonDoubts ?? [];
  const [lang, setLang] = useState<CodeLanguage>("python");
  const [ex, setEx] = useState(0);

  const approach = approaches[ai];
  const sample = approach ? codeFor(approach, lang) : null;
  const annotations = sample?.annotations ? Object.entries(sample.annotations).sort((a, b) => +a[0] - +b[0]) : [];
  const example = examples[Math.min(ex, examples.length - 1)];

  const sections = [
    approaches.some(a => a.steps.length > 0) && { id: "player", text: "Step through" },
    { id: "theory", text: "Theory" },
    intuition && { id: "intuition", text: "Intuition" },
    approaches.length > 0 && { id: "approaches", text: "Approaches" },
    example && { id: "worked-example", text: "Worked example" },
    approach && { id: "code", text: "Code" },
    edgeCases.length > 0 && { id: "edge-cases", text: "Edge cases" },
    pitfalls.length > 0 && { id: "pitfalls", text: "Pitfalls" },
    doubts.length > 0 && { id: "common-doubts", text: "Common doubts" },
  ].filter((s): s is MdHeading => !!s);

  return (
    <>
      <div className="rule ls-theory">
        <aside className="ls-side">
          <nav aria-labelledby="toc-h">
            <div id="toc-h" className="lab">On this page</div>
            <ul className="ls-toc">
              {sections.map(s => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.text}</a>
                  {s.id === "theory" && theoryToc.length > 0 && (
                    <ul>
                      {theoryToc.map(h => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          {prereqs.length > 0 && <RefList label="Before this" refs={prereqs} />}
          {related.length > 0 && <RefList label="Up next" refs={related} />}
        </aside>
        <section className="ls-article" aria-labelledby="theory">
          <h2 id="theory" className="d lp-h">Theory</h2>
          {theory}
        </section>
      </div>

      <div className="lp-grid">
        <section className="rule lp-sec" aria-label="Intuition, approaches and a worked example">
          {intuition && (
            <>
              <h2 id="intuition" className="d lp-h">Intuition</h2>
              <div className="ls-block">{intuition}</div>
            </>
          )}
          {approaches.length > 0 && (
            <>
              <h2 id="approaches" className="d lp-h">Approaches</h2>
              <p className="lab" style={{ margin: "8px 0 0" }}>Pick one to step through it and see its code.</p>
              <div className="ls-apps">
                {approaches.map((a, i) => {
                  const on = i === ai;
                  return (
                    <button key={i} type="button" className="ls-app" aria-pressed={on} onClick={() => onPick(i)}>
                      <span className="ls-app-top">
                        <b>{i + 1} · <Md inline>{a.name}</Md></b>
                        {a.complexity && <span className="m ls-cx"><Md inline>{`${a.complexity.time} · ${a.complexity.space}`}</Md></span>}
                      </span>
                      <span className="mut ls-app-idea"><Md inline>{a.idea}</Md></span>
                      {on && a.complexity?.note && <span className="ls-app-idea"><Md inline>{a.complexity.note}</Md></span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {example && (
            <>
              <div className="lp-head" style={{ marginTop: 22 }}>
                <h2 id="worked-example" className="d lp-h">Worked example</h2>
                {examples.length > 1 && (
                  <div className="lp-segs" role="group" aria-label="Choose an example">
                    {examples.map((_, i) => (
                      <button key={i} type="button" className="seg m" aria-pressed={i === ex} aria-label={`Example ${i + 1}`} onClick={() => setEx(i)}>{i + 1}</button>
                    ))}
                  </div>
                )}
              </div>
              <div key={ex} className="ls-ex lp-swap">
                <div className="m ls-io"><span className="mut">Input:</span> {example.input}</div>
                <div className="m ls-io"><span className="mut">Output:</span> {example.output}</div>
                {example.walkthrough.length > 0 && (
                  <ol className="mut ls-list">
                    {example.walkthrough.map((w, i) => <li key={i}><Md inline>{w}</Md></li>)}
                  </ol>
                )}
                {example.why && <p className="ls-why"><b>Why this one:</b> <Md inline>{example.why}</Md></p>}
              </div>
            </>
          )}
        </section>

        {approach && (
          <section className="rule lp-sec" aria-labelledby="code">
            <div className="lp-head">
              <h2 id="code" className="d lp-h">Code</h2>
              <div className="lp-segs" role="group" aria-label="Language">
                {LANGUAGES.map(l => (
                  <button key={l} type="button" className="seg" aria-pressed={l === lang} onClick={() => setLang(l)}>{LANGUAGE_LABELS[l]}</button>
                ))}
              </div>
            </div>
            <p className="lab" style={{ margin: "10px 0 0" }} aria-live="polite">
              <Md inline>{approach.name}</Md>
              {sample && sample.language !== lang && ` · no ${LANGUAGE_LABELS[lang]} sample, showing ${LANGUAGE_LABELS[sample.language]}`}
            </p>
            {sample ? (
              <pre key={`${ai}-${sample.language}`} data-theme="dark" className="m tar ls-code lp-swap" tabIndex={0} aria-label={`${mdPlain(approach.name)} in ${LANGUAGE_LABELS[sample.language]}`}>
                {/* One element per line: the gutter numbers are what the L-notes below point at. */}
                <code>{sample.code.split("\n").map((line, i) => <span key={i} className="ls-line">{line}{"\n"}</span>)}</code>
              </pre>
            ) : (
              <p className="mut" style={{ margin: "12px 0 0" }}>No code authored for this approach.</p>
            )}
            {annotations.length > 0 && (
              <ul key={`${ai}-${sample?.language}-notes`} className="ls-notes">
                {annotations.map(([line, note]) => (
                  <li key={line}><span className="m ls-n">L{line}</span><span className="mut"><Md inline>{note}</Md></span></li>
                ))}
              </ul>
            )}
            <Link className="go" href="/learn" style={{ marginTop: 16 }}>Practice in the compiler <span aria-hidden="true">→</span></Link>
          </section>
        )}

        {(edgeCases.length > 0 || pitfalls.length > 0 || doubts.length > 0) && (
          <section className="rule lp-sec" aria-label="Edge cases, pitfalls and common doubts">
            {edgeCases.length > 0 && (
              <>
                <h2 id="edge-cases" className="d lp-h">Edge cases</h2>
                <ul className="mut ls-list">{edgeCases.map((e, i) => <li key={i}><Md inline>{e}</Md></li>)}</ul>
              </>
            )}
            {pitfalls.length > 0 && (
              <>
                <h2 id="pitfalls" className="d lp-h">Pitfalls</h2>
                <ul className="mut ls-list">{pitfalls.map((p, i) => <li key={i}><Md inline>{p}</Md></li>)}</ul>
              </>
            )}
            {doubts.length > 0 && (
              <>
                <h2 id="common-doubts" className="d lp-h">Common doubts</h2>
                <div style={{ marginTop: 10 }}>
                  {doubts.map((d, i) => (
                    <details key={d.question} className="ls-doubt" open={i < 2}>
                      <summary><span><Md inline>{d.question}</Md></span></summary>
                      <Md>{d.answer}</Md>
                    </details>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function RefList({ label, refs }: { label: string; refs: LessonRef[] }) {
  return (
    <div>
      <div className="lab">{label} · {refs.length}</div>
      <div className="ls-chips">
        {refs.map(r =>
          r.linked ? (
            <Link key={r.id} href={`/lesson/${r.id}`} className="ls-chip">{r.title}</Link>
          ) : (
            <span key={r.id} className="ls-chip off" title="Lesson not authored yet">{r.title}<span className="sr-only"> (not authored yet)</span></span>
          ),
        )}
      </div>
    </div>
  );
}
