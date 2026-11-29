"use client";

import { useState } from "react";
import { AGENTS } from "../lib/data";
import type { Attachment } from "../lib/attachments";
import { useLearnParams, type Mode } from "../lib/useLearnParams";
import { usePlayground } from "../lib/usePlayground";
import { useTutor } from "../lib/useTutor";
import { CompilerStage } from "./CompilerStage";
import { TutorStage } from "./TutorStage";

const MODES: { id: Mode; label: string }[] = [
  { id: "tutor", label: "AI tutor" },
  { id: "compiler", label: "Compiler" },
];

/** The header band's action: the two modes of the work panel. The choice lives in the URL. */
export function ModeSwitch() {
  const { mode, setMode } = useLearnParams();
  return (
    <div role="group" aria-label="Workspace mode" style={{ display: "flex" }}>
      {MODES.map(m => (
        <button type="button" key={m.id} className="seg lw-mode" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>
      ))}
    </div>
  );
}

/**
 * The work panel. Tutor and compiler are two modes of it; both keep their state here, so a
 * conversation and the terminal scrollback survive switching between them.
 */
export default function Workspace() {
  const { mode, topic, agent: agentId, setMode, setTopic, setAgent } = useLearnParams();
  const tutor = useTutor(topic);
  const pg = usePlayground();
  // The chat draft lives here so it is still there after a look at the compiler.
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const agent = AGENTS.find(a => a.id === agentId) ?? AGENTS[0];
  const chat = mode === "tutor";
  const { health, lesson } = tutor;
  const chip = chat ? `${agent.label} agent` : (pg.lang ? `${pg.lang.label} playground` : "Playground");
  const status = chat
    ? (lesson ? `${lesson.topic} · frame ${lesson.current + 1}/${lesson.total}` : topic)
    : (pg.running ? "Running..." : "Ready");

  return (
    <section className="panel in lw" aria-label={chat ? "AI tutor" : "Compiler"}>
      {chat ? (
        <TutorStage
          tutor={tutor} agent={agent} onAgent={setAgent} topic={topic} onTopic={setTopic}
          files={pg.files} onFile={id => { pg.openFile(id); setMode("compiler"); }}
          input={input} setInput={setInput} attachments={attachments} setAttachments={setAttachments}
        />
      ) : (
        <CompilerStage pg={pg} />
      )}

      {/* Status row: a night strip in both themes, as in the design */}
      <div className="panel-foot lw-foot" data-theme="dark">
        <div role="status">
          <span className="lw-chip">{chip}</span>
          <span>{status}</span>
          {health.state === "checking" && <span className="mut">○ Connecting…</span>}
          {health.state === "online" && <span style={{ color: "var(--grn)" }} title="DSA Runway backend reachable">● Online</span>}
          {health.state === "offline" && <span className="lw-offline" title={health.error}>● Offline · {health.error}</span>}
        </div>
        <div>
          <span>{pg.lang?.label ?? "Plain text"}</span>
          <span>UTF-8</span>
          <span style={{ color: "var(--amb)" }}>DSARunway</span>
        </div>
      </div>
    </section>
  );
}
