"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CURRICULUM, categoryOf } from "@/lib/curriculum";
import { SUBTOPICS } from "@/lib/subtopics";
import { CONTENT_IDS } from "@/content/manifest";
import type { LastRun, PlayFile } from "../lib/data";
import type { Tutor } from "../lib/useTutor";
import type { Playground } from "../lib/usePlayground";
import { estimateComplexity } from "../lib/complexity";
import { highlightCode } from "../lib/highlight";
import { Icon, ICONS } from "./Icons";

// ─── Tutor, left: the curriculum by gate, with search over topics and playground files ──
export function TopicSidebar({ topic, onTopic, files, onFile }: {
  topic: string;
  onTopic: (name: string) => void;
  files: PlayFile[];
  onFile: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  // The open gate is remembered per topic, so a topic chosen elsewhere (a link, the URL) opens its own gate.
  const [open, setOpen] = useState<{ topic: string; gate: string | null }>({ topic: "", gate: null });
  // On phones the tree folds into one row that names the current topic.
  const [picking, setPicking] = useState(false);

  const home = categoryOf(topic);
  const openGate = open.topic === topic ? open.gate : (home?.gate ?? null);
  const q = query.trim().toLowerCase();
  const groups = CURRICULUM
    .map(c => ({ ...c, shown: q ? c.topics.filter(t => t.name.toLowerCase().includes(q)) : c.topics }))
    .filter(c => !q || c.shown.length > 0);
  const fileHits = q ? files.filter(f => f.name.toLowerCase().includes(q) || f.content.toLowerCase().includes(q)) : [];

  const pick = (name: string) => { onTopic(name); setQuery(""); setPicking(false); };

  return (
    <aside className="lw-side" aria-label="Topics">
      <button type="button" className="lw-row lw-pick" aria-expanded={picking} aria-controls="lw-tree" onClick={() => setPicking(p => !p)}>
        <span className="m" aria-hidden="true" style={{ width: 12 }}>{picking ? "−" : "+"}</span>
        <span className="lab">Topic</span>
        <b>{topic}</b>
        {home && <span className="lab" style={{ marginLeft: "auto" }}>Gate {home.gate}</span>}
      </button>

      <div id="lw-tree" className="lw-tree" data-open={picking || undefined}>
        <div style={{ padding: "12px 14px" }}>
          <label htmlFor="lw-q" className="sr-only">Search topics and playground files</label>
          <input id="lw-q" type="search" className="inp" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search topics..." style={{ minHeight: 40 }} />
        </div>

        {groups.map(c => {
          const isOpen = q ? true : openGate === c.gate;
          return (
            <div key={c.gate}>
              <button type="button" className="lw-row lw-gate" aria-expanded={isOpen} disabled={!!q}
                onClick={() => setOpen({ topic, gate: isOpen ? null : c.gate })}>
                <span aria-hidden="true" style={{ width: 12 }}>{isOpen ? "−" : "+"}</span>
                Gate {c.gate} · {c.category}
              </button>
              {isOpen && c.shown.map(t => {
                const on = t.name === topic;
                return (
                  <button type="button" key={t.name} className="lw-row lw-topic" aria-current={on ? "true" : undefined} onClick={() => pick(t.name)}>
                    <span className="lw-sq" aria-hidden="true" />
                    {t.name}
                  </button>
                );
              })}
            </div>
          );
        })}

        {fileHits.length > 0 && (
          <div>
            <div className="lw-row lw-gate" style={{ color: "var(--mut)" }}>Playground files · {fileHits.length}</div>
            {fileHits.map(f => (
              <button type="button" key={f.id} className="lw-row lw-topic m" onClick={() => { onFile(f.id); setQuery(""); setPicking(false); }}>
                <span className="lw-sq" aria-hidden="true" />
                {f.name}
              </button>
            ))}
          </div>
        )}

        {q && groups.length === 0 && fileHits.length === 0 && (
          <p className="mut" style={{ fontSize: 14, margin: 0, padding: "4px 14px 14px" }}>No topic or file matches “{query.trim()}”.</p>
        )}
      </div>
    </aside>
  );
}

// ─── Tutor, right: grounding, outline, and the linked-list reference ─────────
const AUTHORED = new Set<string>(CONTENT_IDS);
const OUTLINE_ROWS = 5;
const LL_COMPLEXITY = [["Access", "O(n)", "O(1)"], ["Search", "O(n)", "O(1)"], ["Insert (head)", "O(1)", "O(1)"], ["Insert (tail)", "O(n)", "O(1)"], ["Delete", "O(n)", "O(1)"]];
const LL_SKELETON = "class Node:\n    def __init__(self, val):\n        self.val = val\n        self.next = None";

export function OutlinePanel({ tutor, topic }: { tutor: Tutor; topic: string }) {
  const { lesson, lessonStatus } = tutor;
  const subs = SUBTOPICS[topic] ?? [];
  const studio = `/lesson/visual?topic=${encodeURIComponent(lesson?.topic ?? topic)}`;

  return (
    <aside className="lw-aside" aria-label="Outline">
      <div className="lw-card" data-tone={lesson ? "ok" : undefined}>
        <div className="lab">Grounding</div>
        {lessonStatus === "checking" ? (
          <p className="mut"><i className="spin" style={{ marginRight: 8 }} />Checking for a visual lesson…</p>
        ) : lesson ? (
          <>
            <p><b>{lesson.topic}</b> · frame {lesson.current + 1}/{lesson.total}</p>
            {lesson.frameTitle && <p className="mut">{lesson.frameTitle}</p>}
            <div className="lw-card-acts">
              <button type="button" className="alt sm" onClick={() => void tutor.explainCurrent()} disabled={tutor.isTyping}>Explain this step</button>
              <Link href={studio} className="lw-link">Open studio <span aria-hidden="true">→</span></Link>
            </div>
          </>
        ) : (
          <>
            <p className="mut">No visual lesson in this session yet. The tutor needs one to ground its answers.</p>
            <Link href={studio} className="lw-link">Generate a lesson on {topic} <span aria-hidden="true">→</span></Link>
          </>
        )}
      </div>

      <div>
        <div className="lab">Outline · {topic}</div>
        {subs.length > 0 ? (
          <>
            <ul className="lw-outline">
              {subs.slice(0, OUTLINE_ROWS).map(s => (
                <li key={s.id}>{AUTHORED.has(s.id) ? <Link href={`/lesson/${s.id}`}>{s.title}</Link> : s.title}</li>
              ))}
            </ul>
            {subs.length > OUTLINE_ROWS && (
              <Link href="/topics" className="lw-link">All {subs.length} lessons in Topics <span aria-hidden="true">→</span></Link>
            )}
          </>
        ) : (
          <p className="mut" style={{ margin: "8px 0 0" }}>The lesson list for this topic is still being written.</p>
        )}
      </div>

      {/* A worked reference that exists for linked lists only; other topics do not show it. */}
      {topic === "Linked Lists" && (
        <>
          <div>
            <div className="lab" id="lw-cx">Complexity · time / space</div>
            <table className="m lw-cx" aria-labelledby="lw-cx">
              <thead className="sr-only"><tr><th>Operation</th><th>Time</th><th>Space</th></tr></thead>
              <tbody>
                {LL_COMPLEXITY.map(([op, time, space]) => (
                  <tr key={op}><th scope="row">{op}</th><td>{time}</td><td className="mut">{space}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <div className="lab">Code skeleton</div>
            <pre data-theme="dark" className="m tar lw-skeleton">{highlightCode(LL_SKELETON, "python")}</pre>
          </div>
          <div className="lw-tip"><b>Pro tip</b><br />Draw the linked list on paper while coding. Visualizing pointer changes prevents bugs.</div>
        </>
      )}
    </aside>
  );
}

// ─── Compiler, right: files, last run, complexity estimate, program input, shortcuts ──
function LastRunCard({ lastRun }: { lastRun: LastRun | null }) {
  return (
    <div className="lw-card lw-run" data-tone={lastRun ? (lastRun.ok ? "ok" : "bad") : undefined} aria-live="polite">
      <div className="lab">Last run</div>
      <div key={lastRun ? `${lastRun.fileName}-${lastRun.ms}-${lastRun.exitCode}` : "none"} className="in">
        <b className="lw-run-status">{lastRun ? (lastRun.ok ? "✓ Success" : `✗ Exit ${lastRun.exitCode}`) : "No runs yet"}</b>
        <div className="m mut" style={{ fontSize: 13, marginTop: 4, overflowWrap: "anywhere" }}>
          {lastRun
            ? <>Runtime: {lastRun.ms} ms<br />File: {lastRun.fileName}<br />Runner: wandbox vm</>
            : "Run a file to see runtime and exit status here."}
        </div>
      </div>
    </div>
  );
}

export function CompilerAside({ pg }: { pg: Playground }) {
  const content = pg.activeFile?.content;
  const cx = useMemo(() => (content !== undefined ? estimateComplexity(content) : null), [content]);

  return (
    <aside className="lw-aside lw-aside-code" aria-label="Playground">
      <LastRunCard lastRun={pg.lastRun} />

      {cx && (
        <div className="lw-card">
          <div className="lab">Complexity · static estimate</div>
          <dl className="m lw-kv">
            <dt>Time</dt><dd style={{ color: "var(--ambt)" }}>{cx.time}</dd>
            <dt>Space</dt><dd>{cx.space}</dd>
          </dl>
          {cx.hints.length > 0 && <div className="mut" style={{ fontSize: 13, marginTop: 8 }}>{cx.hints.join(" · ")}</div>}
        </div>
      )}

      <div>
        <div className="lab">Playground files</div>
        <ul className="lw-files">
          {pg.files.map(f => {
            const on = pg.activeId === f.id && pg.openIds.includes(f.id);
            return (
              <li key={f.id}>
                <button type="button" className="lw-row m" aria-current={on ? "true" : undefined} onClick={() => pg.openFile(f.id)}>{f.name}</button>
                <button type="button" className="ic" aria-label={`Delete ${f.name}`} title={`Delete ${f.name}`} onClick={() => pg.deleteFile(f.id)}>
                  <Icon d={ICONS.trash} size={15} />
                </button>
              </li>
            );
          })}
          {pg.files.length === 0 && <li className="mut" style={{ fontSize: 13, padding: "8px 0" }}>No files. Create one with the + button.</li>}
        </ul>
      </div>

      <div>
        <label className="lab" htmlFor="lw-stdin">Program input · stdin</label>
        <textarea id="lw-stdin" className="inp m lw-stdin" rows={2} value={pg.stdin} onChange={e => pg.setStdin(e.target.value)}
          placeholder="Piped to your program on run" spellCheck={false} />
      </div>

      <div>
        <div className="lab">Shortcuts</div>
        <div className="m mut" style={{ fontSize: 13, marginTop: 8, lineHeight: 1.8 }}>
          Ctrl + Enter · run the open file<br />Tab · indent 4 spaces<br />↑ / ↓ · command history
        </div>
      </div>
    </aside>
  );
}
