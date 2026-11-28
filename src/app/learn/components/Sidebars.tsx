"use client";

import { AGENTS, TOPICS_SIDEBAR, toSlug, type AgentId, type LastRun, type PlayFile } from "../lib/data";
import { estimateComplexity } from "../lib/complexity";
import { Icon, ICONS, LangBadge } from "./Icons";

// ─── Compiler: playground files + Last run + Complexity cards ────────────────
export function CompilerSidebar({ files, activeId, openIds, activeFile, lastRun, onOpen, onDelete, newFileDraft, setNewFileDraft, newFileError, setNewFileError, onCreate }: {
  files: PlayFile[];
  activeId: string;
  openIds: string[];
  activeFile: PlayFile | null;
  lastRun: LastRun | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  newFileDraft: string | null;
  setNewFileDraft: (v: string | null) => void;
  newFileError: boolean;
  setNewFileError: (v: boolean) => void;
  onCreate: (name: string) => void;
}) {
  const cx = activeFile ? estimateComplexity(activeFile.content) : null;
  const runTone = lastRun ? (lastRun.ok ? " ok" : " bad") : "";
  const runCol = lastRun ? (lastRun.ok ? "var(--gr)" : "var(--rd)") : "var(--mut)";

  return (
    <>
      <div className="lab" style={{ color: "var(--mut2)" }}>Compiler</div>
      <div className="lab" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        Playground
        <button aria-label="New file" title="New file" onClick={() => { setNewFileDraft(""); setNewFileError(false); }}
          style={{ color: "var(--gt)", fontSize: "16px", lineHeight: 1, padding: "0 6px" }}>+</button>
      </div>

      {files.map(f => {
        const on = activeId === f.id && openIds.includes(f.id);
        return (
          <div key={f.id} className="row" role="button" tabIndex={0} aria-current={on ? "true" : undefined}
            onClick={() => onOpen(f.id)}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(f.id); } }}
            style={{ cursor: "pointer", ...(on ? { background: "var(--sel)", color: "var(--tx)" } : {}) }}>
            <LangBadge langId={f.lang} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
            <button className="row-del" title={`Delete ${f.name}`} aria-label={`Delete ${f.name}`}
              onClick={e => { e.stopPropagation(); onDelete(f.id); }}>
              <Icon d={ICONS.trash} size={13} />
            </button>
          </div>
        );
      })}

      {newFileDraft !== null && (
        <div className="row" style={{ background: "transparent" }}>
          <Icon d={ICONS.compiler} size={14} />
          <input
            autoFocus
            aria-label="New file name"
            className={`new-file${newFileError ? " err" : ""}`}
            value={newFileDraft}
            onChange={e => { setNewFileDraft(e.target.value); setNewFileError(false); }}
            onKeyDown={e => {
              if (e.key === "Enter") onCreate(newFileDraft);
              if (e.key === "Escape") { setNewFileDraft(null); setNewFileError(false); }
            }}
            onBlur={() => { if (!newFileDraft.trim()) { setNewFileDraft(null); setNewFileError(false); } }}
            placeholder="two-sum.py"
          />
        </div>
      )}
      {newFileError && (
        <p role="alert" style={{ fontSize: "11px", color: "var(--rd)", padding: "2px 14px 0" }}>Use a unique name ending in .cpp / .py / .java / .js</p>
      )}

      <div className={`side-card${runTone}`} style={{ marginTop: "14px" }}>
        <div className="lab">Last run</div>
        <div key={lastRun ? `${lastRun.fileName}-${lastRun.ms}-${lastRun.exitCode}` : "none"} className="in">
          <div style={{ color: runCol, fontWeight: 600, display: "flex", alignItems: "center", gap: "6px", height: "22px" }}>
            {lastRun?.ok && (
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="check-draw" d="M4 12.5l5 5L20 7" /></svg>
            )}
            {lastRun ? (lastRun.ok ? "Success" : `✗ Exit ${lastRun.exitCode}`) : "No runs yet"}
          </div>
          {lastRun ? (
            <>
              <div className="kv"><span style={{ color: "var(--mut)" }}>Runtime</span><b style={{ color: "var(--tx)" }}>{lastRun.ms} ms</b></div>
              <div className="kv"><span style={{ color: "var(--mut)" }}>File</span><b style={{ color: "var(--tx)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lastRun.fileName}</b></div>
              <div className="kv"><span style={{ color: "var(--mut)" }}>Runner</span><b style={{ color: "var(--tx)" }}>wandbox vm</b></div>
            </>
          ) : (
            <div style={{ color: "var(--mut)" }}>Run a file to see runtime and exit status here.</div>
          )}
        </div>
      </div>

      {cx && (
        <div className="side-card gold">
          <div className="lab">Complexity · static estimate</div>
          <div className="kv">Time <b style={{ color: "var(--gt)" }}>{cx.time}</b></div>
          <div className="kv">Space <b style={{ color: "var(--vi)" }}>{cx.space}</b></div>
          {cx.hints.length > 0 && (
            <div style={{ color: "var(--mut)", marginTop: "6px" }}>
              {cx.hints.map(h => <div key={h}>· {h}</div>)}
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ─── Agents + curriculum tree ────────────────────────────────────────────────
export function AgentsSidebar({ selectedAgent, setSelectedAgent, activeTopic, setActiveTopic, expandedCategory, setExpandedCategory }: {
  selectedAgent: AgentId;
  setSelectedAgent: (id: AgentId) => void;
  activeTopic: string;
  setActiveTopic: (t: string) => void;
  expandedCategory: string | null;
  setExpandedCategory: (c: string | null) => void;
}) {
  return (
    <>
      <div className="lab" style={{ color: "var(--mut2)" }}>Agents</div>
      <div className="lab">Active agents</div>
      {AGENTS.map(a => {
        const on = a.id === selectedAgent;
        return (
          <button key={a.id} className="row" aria-pressed={on} onClick={() => setSelectedAgent(a.id)}
            style={{ background: on ? "var(--well)" : "transparent" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: a.color, boxShadow: `0 0 10px ${a.color}`, flex: "none" }} />
            <span style={{ color: on ? "var(--tx)" : "var(--mut)", fontWeight: 600 }}>{a.label}</span>
            <span style={{ color: "var(--mut)", fontSize: "11px", marginLeft: "auto" }}>{a.desc}</span>
          </button>
        );
      })}

      <div className="lab" style={{ marginTop: "8px", borderTop: "1px solid var(--line)", height: "36px", paddingTop: "4px" }}>dsa-curriculum</div>
      {TOPICS_SIDEBAR.map(cat => {
        const open = expandedCategory === cat.category;
        return (
          <div key={cat.category}>
            <button className="row" aria-expanded={open} onClick={() => setExpandedCategory(open ? null : cat.category)} style={{ color: "#dcb67a" }}>
              {open ? "▾" : "▸"} {toSlug(cat.category)}
            </button>
            {open && cat.items.map(item => {
              const on = item === activeTopic;
              return (
                <button key={item} className="row in" aria-current={on ? "true" : undefined} onClick={() => setActiveTopic(item)}
                  style={{ paddingLeft: "32px", ...(on ? { background: "var(--sel)", color: "var(--tx)" } : {}) }}>
                  <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: cat.color, flex: "none" }} />
                  {toSlug(item)}.dsa
                </button>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

// ─── Search across topics + playground files ─────────────────────────────────
export function SearchSidebar({ query, setQuery, files, onTopic, onFile }: {
  query: string;
  setQuery: (q: string) => void;
  files: PlayFile[];
  onTopic: (category: string, item: string) => void;
  onFile: (id: string) => void;
}) {
  const q = query.trim().toLowerCase();
  const topicHits = q ? TOPICS_SIDEBAR.flatMap(cat => cat.items.filter(i => i.toLowerCase().includes(q)).map(i => ({ cat, item: i }))) : [];
  const fileHits = q ? files.filter(f => f.name.toLowerCase().includes(q) || f.content.toLowerCase().includes(q)) : [];
  return (
    <>
      <div className="lab" style={{ color: "var(--mut2)" }}>Search</div>
      <div className="search-box">
        <Icon d={ICONS.search} size={14} />
        <input autoFocus aria-label="Search topics and files" placeholder="Search topics & files..." value={query} onChange={e => setQuery(e.target.value)} />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery("")} style={{ display: "flex", color: "var(--mut)" }}>
            <Icon d={ICONS.close} size={13} />
          </button>
        )}
      </div>

      {!q && <p style={{ fontSize: "12px", textAlign: "center", marginTop: "16px", color: "var(--mut)", padding: "0 14px" }}>Search across DSA topics and playground files</p>}

      {topicHits.length > 0 && (
        <>
          <div className="lab">Topics · {topicHits.length}</div>
          {topicHits.map(({ cat, item }) => (
            <button key={item} className="row" onClick={() => onTopic(cat.category, item)}>
              <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: cat.color, flex: "none" }} />
              <span>{toSlug(item)}.dsa</span>
              <span style={{ marginLeft: "auto", fontSize: "10px", color: "var(--faint)" }}>{cat.category}</span>
            </button>
          ))}
        </>
      )}

      {fileHits.length > 0 && (
        <>
          <div className="lab">Playground · {fileHits.length}</div>
          {fileHits.map(f => (
            <button key={f.id} className="row" onClick={() => onFile(f.id)}>
              <LangBadge langId={f.lang} />
              <span>{f.name}</span>
            </button>
          ))}
        </>
      )}

      {q && topicHits.length === 0 && fileHits.length === 0 && (
        <p style={{ fontSize: "12px", textAlign: "center", marginTop: "16px", color: "var(--mut)", padding: "0 14px" }}>No matches for &quot;{query}&quot;</p>
      )}
    </>
  );
}
