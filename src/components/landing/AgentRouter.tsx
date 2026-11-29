"use client";

import { useEffect, useState } from "react";
import { useStageClock } from "./useStageClock";

/** The four agents the orchestrator routes to, each with a question it would receive. */
const AGENTS = [
  { name: "Teacher", role: "Delivers DSA content", ask: "Explain linked lists with an example" },
  { name: "Assessment", role: "Evaluates understanding", ask: "Quiz me on binary trees" },
  { name: "Feedback", role: "Explains mistakes", ask: "Why does my BFS visit a node twice?" },
  { name: "Learning Path", role: "Recommends next topics", ask: "What should I study after stacks?" },
];
const ROUTE_MS = 2000;

const dashes = (colour: string) => `repeating-linear-gradient(90deg,${colour} 0 8px,transparent 8px 14px)`;

/**
 * "5 AI agents, one goal": a question arrives, the orchestrator routes it, and a
 * packet travels to the agent that takes it. A new question every two seconds;
 * under reduced motion it rests on the first route.
 */
export default function AgentRouter() {
  const { ref, reduced, awake } = useStageClock<HTMLDivElement>();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reduced || !awake) return;
    const id = window.setInterval(() => setActive(i => (i + 1) % AGENTS.length), ROUTE_MS);
    return () => window.clearInterval(id);
  }, [reduced, awake]);

  return (
    <div ref={ref}>
      <div className="lab">Incoming question</div>
      <p className="d ld-query">“{AGENTS[active].ask}”</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "stretch" }}>
        <div className="ld-pulse ld-orchestrator">
          <div className="d" style={{ fontSize: 22 }}>Orchestrator</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>Routes &amp; coordinates all agents</div>
        </div>
        <ul className="ld-agents">
          {AGENTS.map((a, i) => {
            const on = i === active;
            return (
              <li key={a.name}>
                <div aria-hidden="true" className="ld-route" style={{ background: dashes(on ? "var(--amb)" : "var(--bd2)") }}>
                  {on && <i className="ld-pk" />}
                </div>
                <div
                  className="mv ld-agent"
                  style={{
                    borderColor: on ? "var(--amb)" : "var(--hair)",
                    background: on ? "var(--ambs)" : "transparent",
                    transform: on ? "translateX(6px)" : "none",
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{a.name} Agent</div>
                  <div className="mut" style={{ fontSize: 14 }}>{a.role}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
