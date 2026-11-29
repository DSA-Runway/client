"use client";

// Tutor chat wired to the DSA Runway backend: health, lesson grounding, /ask, /explain/current.
import { useEffect, useRef, useState } from "react";
import { ApiError, backend, describeApiError, getStoredSessionId, isFrame } from "@/lib/api";
import { AGENTS, INITIAL_MESSAGES, type AgentId, type Msg } from "./data";

export type LessonInfo = { topic: string; total: number; /** 0-based */ current: number; frameTitle?: string };
export type Health = { state: "checking" | "online" | "offline"; error?: string };
export type LessonStatus = "checking" | "ready" | "none";
export type Tutor = ReturnType<typeof useTutor>;

const ORCH = "Orchestrator";
const studioHref = (topic?: string) => (topic ? `/lesson/visual?topic=${encodeURIComponent(topic)}` : "/lesson/visual");

/** Does the stored session already hold a visual lesson? Never creates a session just to find out. */
async function findLesson(): Promise<LessonInfo | null> {
  if (!getStoredSessionId()) return null;
  try {
    const info = await backend.sessionInfo();
    if (!info.has_director) return null;
    const { frame, progress } = await backend.currentFrame();
    const topic = info.topic ?? (await backend.lesson()).topic;
    return { topic: topic ?? "Visual lesson", total: progress.total_frames, current: progress.current_frame, frameTitle: isFrame(frame) ? frame.title : undefined };
  } catch {
    return null;
  }
}

export function useTutor(activeTopic: string) {
  const [messages, setMessages] = useState<Msg[]>(INITIAL_MESSAGES);
  const [isTyping, setIsTyping] = useState(false);
  const [health, setHealth] = useState<Health>({ state: "checking" });
  const [lesson, setLesson] = useState<LessonInfo | null>(null);
  const [lessonStatus, setLessonStatus] = useState<LessonStatus>("checking");
  const idRef = useRef(1000);
  // The lesson as the async flows below see it: first the mount check (still pending while the
  // backend wakes), afterwards whatever the last reply settled on.
  const groundRef = useRef<Promise<LessonInfo | null> | null>(null);
  const busyRef = useRef(false);

  const applyLesson = (next: LessonInfo | null) => {
    groundRef.current = Promise.resolve(next);
    setLesson(next);
    setLessonStatus(next ? "ready" : "none");
  };

  const push = (m: Omit<Msg, "id" | "at">) =>
    setMessages(prev => [...prev, { ...m, id: ++idRef.current, at: Date.now() }]);
  const pushSystem = (text: string) => push({ role: "ai", kind: "system", content: text, agent: "System" });
  const pushNoLesson = () =>
    push({
      role: "ai", agent: ORCH,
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

    const check = findLesson();
    groundRef.current = check;
    check.then(found => {
      if (!alive) return;
      setLesson(found);
      setLessonStatus(found ? "ready" : "none");
    });
    return () => { alive = false; };
  }, []);

  /** The session lost its lesson (expired / recreated): say so and offer to make one. */
  const onLessonLost = () => { applyLesson(null); pushNoLesson(); };

  /** One guarded round-trip to the backend, with the typing indicator around it. */
  const withTutor = async (run: (grounded: LessonInfo) => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setIsTyping(true);
    try {
      // A question sent while the mount check is still running (the free backend can take ~30 s
      // to wake) waits for it, instead of being told there is no lesson.
      const grounded = await groundRef.current;
      if (!grounded) { pushNoLesson(); return; }
      await run(grounded);
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) onLessonLost();
      else pushSystem(describeApiError(e));
    } finally {
      busyRef.current = false;
      setIsTyping(false);
    }
  };

  const ask = (question: string, agentId: AgentId) =>
    withTutor(async grounded => {
      const agent = AGENTS.find(a => a.id === agentId) ?? AGENTS[0];
      const r = await backend.ask(agent.prefix + question);
      const base = { role: "ai" as const, agent: agent.label, content: r.reply };
      const frameTitle = isFrame(r.frame) ? r.frame.title : undefined;
      if (r.action === "JUMP_FRAME") {
        const step = (r.target_frame ?? r.progress.current_frame) + 1;
        push({ ...base, note: `(moved the visual lesson to step ${step})` });
      } else if (r.action === "REGENERATE_CONTENT") {
        const change = r.change_request ? ` (${r.change_request})` : "";
        push({ ...base, actions: [{ label: "Rebuild the visual lesson with this change", href: studioHref(grounded.topic + change) }] });
      } else {
        push(base);
      }
      if (r.progress?.total_frames) {
        applyLesson({ ...grounded, total: r.progress.total_frames, current: r.progress.current_frame, frameTitle: frameTitle ?? grounded.frameTitle });
      }
    });

  /** `attached` is text from attached files: sent with the question, shown only as a note. */
  const send = (text: string, agentId: AgentId, attached?: { names: string[]; text: string }) => {
    const q = text.trim();
    if ((!q && !attached) || busyRef.current) return;
    const question = attached ? `${q || "Please look at the attached file."}\n\n${attached.text}` : q;
    push({
      role: "user",
      content: q || "Please look at the attached file.",
      note: attached ? `Attached: ${attached.names.join(", ")}` : undefined,
      ask: { question, agentId },
    });
    void ask(question, agentId);
  };

  /** Ask the question behind a reply again (same agent), replacing that reply. */
  const regenerate = (replyId: number) => {
    if (busyRef.current) return;
    const i = messages.findIndex(m => m.id === replyId);
    const asked = messages.slice(0, Math.max(i, 0)).reverse().find(m => m.ask)?.ask;
    if (i < 0 || !asked) return;
    setMessages(prev => prev.filter(m => m.id !== replyId));
    void ask(asked.question, asked.agentId);
  };

  const rate = (id: number, rating: "up" | "down") =>
    setMessages(prev => prev.map(m => (m.id === id ? { ...m, rating: m.rating === rating ? undefined : rating } : m)));

  const explainCurrent = () =>
    withTutor(async grounded => {
      const r = await backend.explainCurrent();
      push({ role: "ai", agent: AGENTS[0].label, content: r.explanation });
      if (r.progress?.total_frames) {
        applyLesson({ ...grounded, total: r.progress.total_frames, current: r.progress.current_frame, frameTitle: isFrame(r.frame) ? r.frame.title : grounded.frameTitle });
      }
    });

  return { messages, isTyping, health, lesson, lessonStatus, send, regenerate, rate, explainCurrent };
}
