"use client";

import { langById } from "../lib/data";
import type { Playground } from "../lib/usePlayground";
import { Editor, TerminalPanel } from "./CodePane";
import { CompilerAside } from "./Sidebars";
import { Icon, ICONS } from "./Icons";

/** Compiler mode of the work panel: file tabs and run actions, then editor + terminal / run details. */
export function CompilerStage({ pg }: { pg: Playground }) {
  const { activeFile, running } = pg;
  return (
    <>
      <div className="panel-bar">
        <div>
          <span className="lab">File</span>
          <div className="lw-pills">
            <div className="lw-tabs" role="tablist" aria-label="Open files">
              {pg.openIds.map(id => {
                const f = pg.files.find(x => x.id === id);
                if (!f) return null;
                const on = pg.activeId === id;
                return (
                  <span key={id} role="presentation" className="lw-tab" data-on={on || undefined}>
                    <button type="button" role="tab" aria-selected={on} aria-controls="lw-editor" onClick={() => pg.selectTab(id)}>{f.name}</button>
                    <button type="button" aria-label={`Close ${f.name}`} title="Close" onClick={() => pg.closeTab(id)}>
                      <Icon d={ICONS.close} size={12} stroke={2.4} />
                    </button>
                  </span>
                );
              })}
            </div>
            {pg.newFileDraft === null ? (
              <button type="button" className="seg" aria-label="New file" title="New file" onClick={pg.startNewFile}>+</button>
            ) : (
              <input
                autoFocus
                aria-label="New file name"
                aria-invalid={pg.newFileError}
                aria-describedby={pg.newFileError ? "lw-newfile-err" : undefined}
                className="inp m lw-newfile"
                value={pg.newFileDraft}
                onChange={e => pg.editNewFile(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) pg.createFile(pg.newFileDraft ?? "");
                  if (e.key === "Escape") pg.cancelNewFile();
                }}
                onBlur={() => { if (!pg.newFileDraft?.trim()) pg.cancelNewFile(); }}
                placeholder="two-sum.py"
              />
            )}
          </div>
          {pg.newFileError && <p id="lw-newfile-err" role="alert" className="lw-newfile-err">Use a unique name ending in .cpp / .py / .java / .js</p>}
        </div>
        <div>
          {activeFile && <span className="m mut lw-cmd">$ {langById(activeFile.lang).runCmd(activeFile.name)}</span>}
          <button type="button" className="alt sm" title="Reset to starter code" disabled={!activeFile} onClick={pg.resetActiveFile}>Reset</button>
          <button type="button" className="go sm" title="Run (Ctrl + Enter)" disabled={running || !activeFile} onClick={() => void pg.run()}>
            {running ? <><i className="spin" /> Running...</> : <><span aria-hidden="true">▶</span> Run</>}
          </button>
        </div>
      </div>
      <div className="lw-stage lw-compiler">
        <div className="lw-work" data-theme="dark" id="lw-editor" role="tabpanel" aria-label={activeFile ? activeFile.name : "Editor"}>
          <Editor file={activeFile} onChange={pg.setContent} onKeyDown={pg.onEditorKey} />
          <TerminalPanel pg={pg} />
        </div>
        <CompilerAside pg={pg} />
      </div>
    </>
  );
}
