"use client";

import { categoryOf } from "@/lib/curriculum";
import { AGENTS, toSlug, type Agent, type AgentId, type PlayFile } from "../lib/data";
import type { Attachment } from "../lib/attachments";
import type { Tutor } from "../lib/useTutor";
import { ChatPane } from "./ChatPane";
import { OutlinePanel, TopicSidebar } from "./Sidebars";

/** Tutor mode of the work panel: agent pills and breadcrumb, then topics / chat / outline. */
export function TutorStage({ tutor, agent, onAgent, topic, onTopic, files, onFile, input, setInput, attachments, setAttachments }: {
  tutor: Tutor;
  agent: Agent;
  onAgent: (id: AgentId) => void;
  topic: string;
  onTopic: (name: string) => void;
  files: PlayFile[];
  onFile: (id: string) => void;
  input: string;
  setInput: (v: string) => void;
  attachments: Attachment[];
  setAttachments: (list: Attachment[]) => void;
}) {
  return (
    <>
      <div className="panel-bar">
        <div>
          <span className="lab" id="lw-agent">Agent</span>
          <div className="lw-pills" role="group" aria-labelledby="lw-agent">
            {AGENTS.map(a => (
              <button type="button" key={a.id} className="seg" title={a.desc} aria-pressed={a.id === agent.id} onClick={() => onAgent(a.id)}>{a.label}</button>
            ))}
          </div>
        </div>
        <div className="m mut lw-crumb">
          DSA / {categoryOf(topic)?.category ?? "Topics"} / <span>{toSlug(topic)}.dsa</span>
        </div>
      </div>
      <div className="lw-stage lw-tutor">
        <TopicSidebar topic={topic} onTopic={onTopic} files={files} onFile={onFile} />
        <ChatPane tutor={tutor} agent={agent} topic={topic} input={input} setInput={setInput} attachments={attachments} setAttachments={setAttachments} />
        <OutlinePanel tutor={tutor} topic={topic} />
      </div>
    </>
  );
}
