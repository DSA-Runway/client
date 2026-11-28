"use client";

// Tutor chat wired to the DSA Runway backend: health, lesson grounding, /ask, /explain/current.
import { useEffect, useRef, useState } from "react";
import { ApiError, backend, describeApiError, getStoredSessionId, isFrame } from "@/lib/api";
import { AGENTS, INITIAL_MESSAGES, type AgentId, type Msg } from "./data";

export type LessonInfo = { topic: string; total: number; /** 0-based */ current: number; frameTitle?: string };
export type Health = { state: "checking" | "online" | "offline"; error?: string };
export type LessonStatus = "checking" | "ready" | "none";

const ORCH = { agent: "Orchestrator", agentColor: "var(--gt)" };
const studioHref = (topic?: string) => (topic ? `/lesson/visual?topic=${encodeURIComponent(topic)}` : "/lesson/visual");

export function useTutor(activeTopic: string) {
  const [messages, setMessages] = useState<Msg[]>(INITIAL_MESSAGES);
  const [isTyping, setIsTyping] = useState(false);
  const [health, setHealth] = useState<Health>({ state: "checking" });
  const [lesson, setLesson] = useState<LessonInfo | null>(null);
  const [lessonStatus, setLessonStatus] = useState<LessonStatus>("checking");
  const idRef = useRef(1000);
  const nextId = () => ++idRef.current;

  const push = (m: Omit<Msg, "id" | "timestamp">) =>
    setMessages(prev => [...prev, { ...m, id: nextId(), timestamp: "now" }]);
  const pushSystem = (text: string) => push({ role: "ai", kind: "system", content: text, agent: "System" });
  const pushNoLesson = () =>
    push({
      role: "ai", ...ORCH,
      content: "I need a visual lesson to ground my answers in, and this session doesn't have one yet. Generate one and I'll teach you step by step, frame by frame.",
      actions: [
        { label: `Generate a lesson on ${activeTopic}`, href: studioHref(activeTopic) },
        { label: "Open the studio", href: studioHref() },
      ],
    });

  // ── On mount: health check + does the stored session already have a lesson? ──
  useEffect(() => {
    let alive = true;
    backend.health()
      .then(() => { if (alive) setHealth({ state: "online" }); })
      .catch(e => { if (alive) setHealth({ state: "offline", error: describeApiError(e) }); });

    (async () => {
      // No stored session → no lesson; don't create a session just to find that out.
      if (!getStoredSessionId()) { if (alive) setLessonStatus("none"); return; }
      try {
        const info = await backend.sessionInfo();
        if (!info.has_director) { if (alive) setLessonStatus("none"); return; }
        const { frame, progress } = await backend.currentFrame();
        let topic = info.topic;
        if (!topic) topic = (await backend.lesson()).topic;
        if (!alive) return;
        setLesson({ topic: topic ?? "Visual lesson", total: progress.total_frames, current: progress.current_frame, frameTitle: isFrame(frame) ? frame.title : undefined });
        setLessonStatus("ready");
      } catch {
        if (alive) setLessonStatus("none");
      }
    })();
    return () => { alive = false; };
  }, []);

  const send = async (text: string, agentId: AgentId) => {
    const q = text.trim();
    if (!q || isTyping) return;
    const agent = AGENTS.find(a => a.id === agentId) ?? AGENTS[0];
    push({ role: "user", content: q });

    if (!lesson) { pushNoLesson(); return; }

    setIsTyping(true);
    try {
      const r = await backend.ask(agent.prefix + q);
      const base = { role: "ai" as const, agent: agent.label, agentColor: agent.color, content: r.reply };
      const frameTitle = isFrame(r.frame) ? r.frame.title : undefined;
      if (r.action === "JUMP_FRAME") {
        const step = (r.target_frame ?? r.progress.current_frame) + 1;
        push({ ...base, note: `(moved the visual lesson to step ${step})` });
      } else if (r.action === "REGENERATE_CONTENT") {
        const change = r.change_request ? ` (${r.change_request})` : "";
        push({ ...base, actions: [{ label: "Rebuild the visual lesson with this change", href: studioHref(lesson.topic + change) }] });
      } else {
        push(base);
      }
      if (r.progress?.total_frames) {
        setLesson(l => (l ? { ...l, total: r.progress.total_frames, current: r.progress.current_frame, frameTitle: frameTitle ?? l.frameTitle } : l));
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        // the session lost its lesson (expired / recreated)
        setLesson(null);
        setLessonStatus("none");
        pushNoLesson();
      } else {
        pushSystem(describeApiError(e));
      }
    } finally {
      setIsTyping(false);
    }
  };

  const explainCurrent = async () => {
    if (!lesson || isTyping) return;
    const teacher = AGENTS[0];
    setIsTyping(true);
    try {
      const r = await backend.explainCurrent();
      push({ role: "ai", agent: teacher.label, agentColor: teacher.color, content: r.explanation });
      if (r.progress?.total_frames) {
        setLesson(l => (l ? { ...l, total: r.progress.total_frames, current: r.progress.current_frame, frameTitle: isFrame(r.frame) ? r.frame.title : l.frameTitle } : l));
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) { setLesson(null); setLessonStatus("none"); pushNoLesson(); }
      else pushSystem(describeApiError(e));
    } finally {
      setIsTyping(false);
    }
  };

  return { messages, isTyping, health, lesson, lessonStatus, send, explainCurrent };
}
