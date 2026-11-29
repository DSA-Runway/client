"use client";

// The workspace's place in the URL, so a view can be linked to:
//   /learn?mode=compiler            the compiler
//   /learn?topic=binary-trees       the tutor on a topic (slug or name)
//   /learn?agent=hint               with an agent chosen
// The URL is the single source of truth; defaults are left out of it.
import { useSearchParams } from "next/navigation";
import { TOPIC_NAMES } from "@/lib/curriculum";
import { AGENTS, toSlug, type AgentId } from "./data";

export type Mode = "tutor" | "compiler";
export const DEFAULT_TOPIC = "Linked Lists";

const topicFrom = (raw: string | null) => {
  if (!raw) return DEFAULT_TOPIC;
  const key = toSlug(raw);
  return TOPIC_NAMES.find(n => toSlug(n) === key) ?? DEFAULT_TOPIC;
};
const agentFrom = (raw: string | null): AgentId => {
  const key = (raw ?? "").toLowerCase();
  return (AGENTS.find(a => a.id === key || a.label.toLowerCase() === key) ?? AGENTS[0]).id;
};

/** Rewrites the query in place. Next's router picks up replaceState, so useSearchParams follows. */
function setParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function useLearnParams() {
  const sp = useSearchParams();
  const rawMode = sp.get("mode");
  return {
    mode: (rawMode === "compiler" || rawMode === "code" ? "compiler" : "tutor") as Mode,
    topic: topicFrom(sp.get("topic")),
    agent: agentFrom(sp.get("agent")),
    setMode: (m: Mode) => setParam("mode", m === "compiler" ? "compiler" : null),
    setTopic: (t: string) => setParam("topic", t === DEFAULT_TOPIC ? null : toSlug(t)),
    setAgent: (a: AgentId) => setParam("agent", a === AGENTS[0].id ? null : a),
  };
}
