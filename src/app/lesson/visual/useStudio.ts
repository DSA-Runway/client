"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ApiError, backend, describeApiError, getStoredSessionId, isFrame, waitForJob,
  type FramePayload, type LessonFrame, type LessonOverview, type Progress, type SavedSession,
} from "@/lib/api";
import { awardDaily } from "@/lib/dsr";
import type { DsrState } from "./StudioHeader";
import { useSpeechSupport, useVoiceTeacher } from "./useVoiceTeacher";

const PLAY_MS = 2400;
const DEFAULT_TOPIC = "Explain BFS traversal on a graph";

export type Tone = "you" | "teacher" | "system" | "error";
export type Msg = { id: number; who: string; text: string; tone: Tone };
type NewMsg = Omit<Msg, "id">;
export type JobView = { pct: number; message: string; startedAt: number };
export type Dir = "next" | "prev";

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Errors that usually mean the free Render instance is still waking up. */
const isWakeError = (e: unknown) => e instanceof TypeError || (e instanceof ApiError && [502, 503, 504].includes(e.status));

/**
 * All of the studio's state and its conversation with the lesson backend:
 * generate and job polling, restore / resume, frame navigation and playback,
 * explain, ask, the voice teacher and the saved-lessons list.
 *
 * `qTopic` and `qSession` are the page's ?topic= and ?session= on arrival.
 */
export function useStudio(qTopic?: string, qSession?: string) {
  const router = useRouter();

  const [topic, setTopic] = useState(qTopic ?? DEFAULT_TOPIC);
  const [overview, setOverview] = useState<LessonOverview | null>(null);
  const [frame, setFrame] = useState<LessonFrame | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [sid, setSid] = useState<string | null>(null);
  const [cacheKey, setCacheKey] = useState("0");

  const [job, setJob] = useState<JobView | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [lastTopic, setLastTopic] = useState<string | null>(null);
  const [waking, setWaking] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [navBusy, setNavBusy] = useState(false);
  const [notes, setNotes] = useState<string | null>(null);
  const [chat, setChat] = useState<Msg[]>([
    { id: 0, who: "Teacher", text: "Generate a lesson, step through the frames, then ask anything. I answer from the frame you are looking at.", tone: "teacher" },
  ]);
  const [asking, setAsking] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);

  const [saved, setSaved] = useState<SavedSession[] | null>(null);
  const [savedErr, setSavedErr] = useState<string | null>(null);
  const [regen, setRegen] = useState<{ topic: string | null } | null>(null);
  const [dsr, setDsr] = useState<DsrState>("idle");
  const [dir, setDir] = useState<Dir>("next");
  // Elapsed generation time, derived: the job carries its start instant and a ticking clock lives in state.
  const [now, setNow] = useState(0);
  const elapsed = job ? Math.max(0, Math.floor((now - job.startedAt) / 1000)) : 0;

  const abort = useRef<AbortController | null>(null);
  const rewarded = useRef(false);
  const resumeCount = useRef(0);
  const mainRef = useRef<HTMLElement>(null);
  const started = useRef(false);
  const idxRef = useRef(0);
  const msgId = useRef(1);

  const speech = useSpeechSupport();
  const say = useCallback((...m: NewMsg[]) => {
    const withIds = m.map(x => ({ ...x, id: msgId.current++ }));
    setChat(c => [...c, ...withIds]);
  }, []);

  const total = progress?.total_frames ?? overview?.total_frames ?? 0;
  const idx = progress?.current_frame ?? frame?.id ?? 0;
  const atEnd = total > 0 && idx >= total - 1;
  const hasLesson = !!overview && !!frame;
  const generating = job !== null;

  /** Apply a frame payload from any endpoint; reaching the last frame earns the daily lesson DSR. */
  const apply = useCallback((p: FramePayload | { frame?: FramePayload["frame"]; progress?: Progress | null }) => {
    if (isFrame(p.frame)) setFrame(p.frame);
    if (p.progress) {
      setProgress(p.progress);
      const pr = p.progress;
      setDir(pr.current_frame >= idxRef.current ? "next" : "prev");
      if (pr.total_frames > 0 && pr.current_frame >= pr.total_frames - 1) {
        setPlaying(false);
        if (!rewarded.current) {
          rewarded.current = true;
          const { awarded } = awardDaily("lesson", 10, "Daily lesson — finished a visual lesson");
          setDsr(awarded ? "earned" : "already");
        }
      }
    }
  }, []);

  const voice = useVoiceTeacher({
    onTeacherText: (text, fp) => {
      say({ who: "Voice teacher", text, tone: "teacher" });
      if (fp) apply(fp);
    },
    onHeard: (text, final) => setHeard(final ? null : text),
    onError: message => say({ who: "Voice", text: message, tone: "error" }),
  });
  const { setSession: setVoiceSession, reset: resetVoice } = voice;
  useEffect(() => { setVoiceSession(sid); }, [sid, setVoiceSession]);

  /** Run a request, retrying while the free backend wakes up. */
  const withWake = useCallback(async <T,>(fn: () => Promise<T>, attempts = 5): Promise<T> => {
    const slow = setTimeout(() => setWaking(true), 5000);
    try {
      for (let i = 0; ; i++) {
        try { return await fn(); }
        catch (e) {
          if (i >= attempts - 1 || !isWakeError(e)) throw e;
          setWaking(true);
          await sleep(5000);
        }
      }
    } finally {
      clearTimeout(slow);
      setWaking(false);
    }
  }, []);

  /** Background list: retries quietly while the backend wakes, without the full-stage "waking up" state. */
  const loadSaved = useCallback(async () => {
    try {
      let sessions: SavedSession[] = [];
      for (let i = 0; ; i++) {
        try { sessions = (await backend.listSavedLessons()).sessions; break; }
        catch (e) {
          if (i >= 2 || !isWakeError(e)) throw e;
          await sleep(5000);
        }
      }
      setSaved(sessions.filter(s => s.topic !== null).sort((a, b) => b.last_accessed - a.last_accessed));
      setSavedErr(null);
    } catch (e) {
      setSavedErr(describeApiError(e));
    }
  }, []);

  const showLesson = useCallback((ov: LessonOverview, fp: FramePayload, key: string) => {
    // Opening a lesson that already sits on its last frame doesn't count as finishing it.
    rewarded.current = fp.progress.total_frames > 0 && fp.progress.current_frame >= fp.progress.total_frames - 1;
    setDsr("idle");
    // The voice socket is bound to the lesson that existed when it connected.
    resetVoice();
    setOverview(ov);
    setNotes(null);
    setRegen(null);
    setSid(getStoredSessionId());
    setCacheKey(key);
    setTopic(ov.topic || "");
    apply(fp);
    // Focus the page region so ← / → step frames straight away.
    mainRef.current?.focus({ preventScroll: true });
  }, [apply, resetVoice]);

  const generate = useCallback(async (t: string) => {
    const text = t.trim();
    if (!text) { setGenError("Type a topic first."); return; }
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setPlaying(false);
    setGenError(null);
    setLastTopic(text);
    setRegen(null);
    setNow(Date.now());
    setJob({ pct: 0, message: "Sending your topic to the teacher…", startedAt: Date.now() });
    try {
      const { job_id } = await withWake(() => backend.generate(text));
      if (ac.signal.aborted) return;
      const done = await waitForJob(job_id, j => setJob(prev => ({ pct: j.progress, message: j.message || "Working…", startedAt: prev?.startedAt ?? Date.now() })), { signal: ac.signal });
      if (done.status === "failed" || !done.result) throw new Error(done.error || "Generation failed.");
      if (ac.signal.aborted) return;
      const fp = await backend.currentFrame();
      if (ac.signal.aborted) return;
      showLesson(done.result.overview, fp, job_id);
      say({ who: "System", text: `Lesson ready: “${done.result.topic}” in ${done.result.total_frames} frames.`, tone: "system" });
      void loadSaved();
    } catch (e) {
      // A cancelled or superseded run says nothing: cancel() / the newer run own the UI now.
      if (!ac.signal.aborted) setGenError(describeApiError(e));
    } finally {
      // Only the controller for THIS run may clear the job state.
      if (abort.current === ac) {
        abort.current = null;
        setJob(null);
      }
    }
  }, [withWake, showLesson, say, loadSaved]);

  /** Stop waiting for the current job and hand the controls back immediately. */
  const cancel = useCallback(() => {
    const ac = abort.current;
    if (!ac) return;
    abort.current = null;
    ac.abort();
    setJob(null);
    setGenError("Cancelled. The server may still finish it in the background.");
  }, []);

  const resume = useCallback(async (sessionId: string) => {
    setPlaying(false);
    setLoading("Resuming lesson");
    try {
      const r = await withWake(() => backend.resumeSession(sessionId));
      setSid(getStoredSessionId());
      if (r.needs_regenerate) {
        setOverview(null);
        setFrame(null);
        setProgress(null);
        setRegen({ topic: r.topic });
        if (r.topic) setTopic(r.topic);
        return;
      }
      const fp = await backend.currentFrame();
      resumeCount.current += 1;
      showLesson(r.overview, fp, `${sessionId}-${resumeCount.current}`);
      say({ who: "System", text: `${r.topic ? `Resumed “${r.topic}”` : "Resumed lesson"} (${r.total_frames} frames).`, tone: "system" });
    } catch (e) {
      say({ who: "System", text: `Couldn't resume: ${describeApiError(e)}`, tone: "error" });
    } finally {
      setLoading(null);
    }
  }, [withWake, showLesson, say]);

  // ─── First load: ?topic → generate; ?session → resume; stored session → restore ─
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      // Yield first: in development React runs effects twice, and the unmount
      // between the two runs must not abort a request that has already started.
      await Promise.resolve();
      void loadSaved();
      // ?topic= always wins (it's the "rebuild this" path from other pages); strip it so a reload doesn't regenerate.
      if (qTopic) {
        router.replace("/lesson/visual");
        void generate(qTopic);
        return;
      }
      if (qSession) { await resume(qSession); return; }
      if (getStoredSessionId()) {
        setLoading("Restoring your last lesson");
        try {
          const info = await withWake(() => backend.sessionInfo());
          if (info.has_director) {
            const ov = await backend.lesson();
            const fp = await backend.currentFrame();
            showLesson(ov, fp, `restore-${info.last_accessed}`);
            return;
          }
        } catch { /* no lesson to restore */ }
        finally { setLoading(null); }
      }
    })();
  }, [qSession, qTopic, router, resume, generate, withWake, showLesson, loadSaved]);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { idxRef.current = idx; }, [idx]);
  // Elapsed-time counter while a lesson is being generated.
  useEffect(() => {
    if (!generating) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [generating]);

  // ─── Navigation ────────────────────────────────────────────────────────────
  const nav = useCallback(async (fn: () => Promise<FramePayload>) => {
    setNavBusy(true);
    try { apply(await fn()); }
    catch (e) { setPlaying(false); say({ who: "System", text: describeApiError(e), tone: "error" }); }
    finally { setNavBusy(false); }
  }, [apply, say]);

  const firstFrameId = overview?.frames[0]?.id ?? 0;
  const next = () => { setPlaying(false); if (!atEnd) void nav(backend.nextFrame); };
  const prev = () => { setPlaying(false); if (idx > 0) void nav(backend.prevFrame); };
  const goto = (id: number) => { setPlaying(false); void nav(() => backend.gotoFrame(id)); };
  const restart = () => goto(firstFrameId);
  const jump = (concept: string) => { setPlaying(false); void nav(() => backend.jumpToConcept(concept)); };
  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (atEnd) void nav(() => backend.gotoFrame(firstFrameId));
    setPlaying(true);
  };

  // Auto-advance while playing; apply() stops playback on the last frame.
  useEffect(() => {
    if (!playing || navBusy || !hasLesson || atEnd) return;
    const t = setTimeout(() => { void nav(backend.nextFrame); }, PLAY_MS);
    return () => clearTimeout(t);
  }, [playing, navBusy, hasLesson, atEnd, idx, nav]);

  // Every advance is a backend call: pause when the tab is hidden instead of playing on unseen.
  useEffect(() => {
    if (!playing) return;
    const onVisibility = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing]);

  /** ← / → step frames from anywhere on the page except while typing. */
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select, [contenteditable='true']")) return;
    if (!hasLesson || navBusy) return;
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  };

  // ─── Doubts ────────────────────────────────────────────────────────────────
  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || asking) return;
    say({ who: "You", text: q, tone: "you" });
    if (!hasLesson) { say({ who: "Teacher", text: "Generate a lesson first, then I can answer from its frames.", tone: "teacher" }); return; }
    setAsking(true);
    try {
      const r = await backend.ask(q);
      // The backend's three kinds of reply: stay and clarify, navigate, or rebuild for a what-if.
      if (r.action === "JUMP_FRAME") {
        apply({ frame: r.frame, progress: r.progress });
        say({ who: `Navigation · frame ${(r.progress?.current_frame ?? 0) + 1}`, text: r.reply, tone: "teacher" });
      } else if (r.action === "REGENERATE_CONTENT") {
        say({ who: "What-if · rebuilding the lesson", text: r.reply, tone: "teacher" });
        const base = overview?.topic || lastTopic || topic;
        void generate(`${base} (${r.change_request || q})`);
      } else {
        say({ who: `Clarification · frame ${idx + 1}`, text: r.reply, tone: "teacher" });
      }
    } catch (e) {
      say({ who: "Teacher", text: describeApiError(e), tone: "error" });
    } finally {
      setAsking(false);
    }
  };

  const explain = async () => {
    if (!hasLesson || explaining) return;
    setExplaining(true);
    try {
      const r = await backend.explainCurrent();
      setNotes(r.explanation);
      apply({ frame: r.frame, progress: r.progress });
      say({ who: `Explainer · frame ${idx + 1}`, text: r.explanation, tone: "teacher" });
    } catch (e) {
      say({ who: "Explainer", text: describeApiError(e), tone: "error" });
    } finally {
      setExplaining(false);
    }
  };

  const deleteCurrent = async () => {
    try {
      await backend.deleteSession();
      setPlaying(false);
      setOverview(null); setFrame(null); setProgress(null); setNotes(null); setSid(null);
      setRegen(null); setLastTopic(null); setDsr("idle");
      rewarded.current = false;
      resetVoice();
      say({ who: "System", text: "Deleted the current lesson.", tone: "system" });
      void loadSaved();
    } catch (e) {
      say({ who: "System", text: describeApiError(e), tone: "error" });
    }
  };

  return {
    mainRef, onKeyDown,
    topic, setTopic, overview, frame, sid, cacheKey, total, idx, atEnd, hasLesson, dir, dsr,
    job, generating, elapsed, waking, loading, genError, lastTopic, regen, generate, cancel,
    playing, navBusy, next, prev, goto, restart, jump, togglePlay,
    notes, explaining, explain,
    chat, asking, ask, heard, speech, voice,
    saved, savedErr, loadSaved, resume, deleteCurrent,
  };
}

export type Studio = ReturnType<typeof useStudio>;
