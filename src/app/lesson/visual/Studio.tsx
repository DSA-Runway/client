"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ApiError, backend, describeApiError, frameUrl, getStoredSessionId, isFrame, waitForJob,
  type FramePayload, type LessonFrame, type LessonOverview, type Progress, type SavedSession,
} from "@/lib/api";
import { awardDaily } from "@/lib/dsr";
import { onMediaLoad } from "@/components/motion/RevealObserver";
import { useSpeechSupport, useVoiceTeacher } from "./useVoiceTeacher";

const PLAY_MS = 2400;
const DEFAULT_TOPIC = "Explain BFS traversal on a graph";
const EXAMPLES = ["Binary search", "Dijkstra's algorithm", "BFS traversal on a graph", "Reversing a linked list", "Bubble sort", "Kadane's algorithm"];

type Msg = { id: number; who: string; text: string; tone?: "you" | "teacher" | "system" | "error" };
type NewMsg = Omit<Msg, "id">;
type JobView = { pct: number; message: string; startedAt: number };
type Dir = "next" | "prev";

const pad2 = (n: number) => String(n + 1).padStart(2, "0");
const fmtElapsed = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const dstyle = (d: number) => ({ "--d": `${d}s` } as React.CSSProperties);

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Errors that usually mean the free Render instance is still waking up. */
const isWakeError = (e: unknown) => e instanceof TypeError || (e instanceof ApiError && [502, 503, 504].includes(e.status));

function stateChips(frame: LessonFrame): string[] {
  const vs = frame.visual_state ?? {};
  const out: string[] = [];
  for (const [name, idx] of Object.entries(vs.pointers ?? {})) out.push(`${name} → ${idx}`);
  if (Array.isArray(vs.highlight) && vs.highlight.length) out.push(`highlight [${vs.highlight.join(", ")}]`);
  return out;
}

export default function Studio() {
  const params = useSearchParams();
  const router = useRouter();
  const qTopic = params.get("topic");
  const qSession = params.get("session");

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
    { id: 0, who: "TEACHER", text: "Generate a lesson, step through the frames, then ask anything. I answer from the frame you're looking at.", tone: "teacher" },
  ]);
  const [doubt, setDoubt] = useState("");
  const [asking, setAsking] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);

  const [saved, setSaved] = useState<SavedSession[] | null>(null);
  const [savedErr, setSavedErr] = useState<string | null>(null);
  const [regen, setRegen] = useState<{ topic: string | null } | null>(null);
  const [dsr, setDsr] = useState<"idle" | "earned" | "already">("idle");
  const [dir, setDir] = useState<Dir>("next");
  /** The last frame image that finished loading; stays underneath while the next one fades in. */
  const [shown, setShown] = useState<string | null>(null);
  // Elapsed generation time, derived: the job carries its start instant and a ticking clock lives in state.
  const [now, setNow] = useState(0);
  const elapsed = job ? Math.max(0, Math.floor((now - job.startedAt) / 1000)) : 0;

  const abort = useRef<AbortController | null>(null);
  const rewarded = useRef(false);
  const resumeCount = useRef(0);
  const mainRef = useRef<HTMLElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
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
      say({ who: "VOICE TEACHER", text, tone: "teacher" });
      if (fp) apply(fp);
    },
    onHeard: (text, final) => setHeard(final ? null : text),
    onError: message => say({ who: "VOICE", text: message, tone: "error" }),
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
      say({ who: "SYSTEM", text: `Lesson ready: “${done.result.topic}” in ${done.result.total_frames} frames.`, tone: "system" });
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
      say({ who: "SYSTEM", text: `${r.topic ? `Resumed “${r.topic}”` : "Resumed lesson"} (${r.total_frames} frames).`, tone: "system" });
    } catch (e) {
      say({ who: "SYSTEM", text: `Couldn't resume: ${describeApiError(e)}`, tone: "error" });
    } finally {
      setLoading(null);
    }
  }, [withWake, showLesson, say]);

  // ─── First load: ?session → resume; stored session → restore; ?topic → generate ─
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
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
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "nearest" }); }, [chat]);
  useEffect(() => {
    railRef.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [idx]);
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
    catch (e) { setPlaying(false); say({ who: "SYSTEM", text: describeApiError(e), tone: "error" }); }
    finally { setNavBusy(false); }
  }, [apply, say]);

  const next = () => { if (!atEnd) void nav(backend.nextFrame); };
  const prev = () => { if (idx > 0) void nav(backend.prevFrame); };
  const goto = (id: number) => { setPlaying(false); void nav(() => backend.gotoFrame(id)); };
  const restart = () => { setPlaying(false); void nav(() => backend.gotoFrame(overview?.frames[0]?.id ?? 0)); };
  const jump = (concept: string) => { setPlaying(false); void nav(() => backend.jumpToConcept(concept)); };
  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (atEnd) void nav(() => backend.gotoFrame(overview?.frames[0]?.id ?? 0));
    setPlaying(true);
  };

  // Auto-advance while playing; apply() stops playback on the last frame.
  useEffect(() => {
    if (!playing || navBusy || !hasLesson || atEnd) return;
    const t = setTimeout(() => { void nav(backend.nextFrame); }, PLAY_MS);
    return () => clearTimeout(t);
  }, [playing, navBusy, hasLesson, atEnd, idx, nav]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select, [contenteditable='true']")) return;
    if (!hasLesson || navBusy) return;
    if (e.key === "ArrowRight") { e.preventDefault(); setPlaying(false); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setPlaying(false); prev(); }
  };

  // ─── Doubts ────────────────────────────────────────────────────────────────
  const ask = async (txt?: string) => {
    const q = (txt ?? doubt).trim();
    if (!q || asking) return;
    setDoubt("");
    say({ who: "YOU", text: q, tone: "you" });
    if (!hasLesson) { say({ who: "TEACHER", text: "Generate a lesson first, then I can answer from its frames.", tone: "teacher" }); return; }
    setAsking(true);
    try {
      const r = await backend.ask(q);
      if (r.action === "JUMP_FRAME") {
        apply({ frame: r.frame, progress: r.progress });
        say({ who: `NAVIGATION · FRAME ${(r.progress?.current_frame ?? 0) + 1}`, text: r.reply, tone: "teacher" });
      } else if (r.action === "REGENERATE_CONTENT") {
        say({ who: "REBUILD", text: r.reply, tone: "teacher" });
        const base = overview?.topic || lastTopic || topic;
        void generate(`${base} (${r.change_request || q})`);
      } else {
        say({ who: `TEACHER · FRAME ${idx + 1}`, text: r.reply, tone: "teacher" });
      }
    } catch (e) {
      say({ who: "TEACHER", text: describeApiError(e), tone: "error" });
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
      say({ who: `EXPLAINER · FRAME ${idx + 1}`, text: r.explanation, tone: "teacher" });
    } catch (e) {
      say({ who: "EXPLAINER", text: describeApiError(e), tone: "error" });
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
      say({ who: "SYSTEM", text: "Deleted the current lesson.", tone: "system" });
      void loadSaved();
    } catch (e) {
      say({ who: "SYSTEM", text: describeApiError(e), tone: "error" });
    }
  };


  const concepts = overview ? Object.entries(overview.concepts) : [];
  const chips = frame ? stateChips(frame) : [];
  const pct = total ? Math.round(((idx + 1) / total) * 100) : 0;
  const img = (f: LessonFrame) => (sid ? frameUrl(sid, f.image_path, cacheKey) : "");
  const voiceReady = hasLesson && !!sid;
  const cur = hasLesson && frame && sid ? img(frame) : null;
  const stageLabel = waking ? "Waking up the teacher" : job ? job.message : loading ? loading : "Working";

  return (
    <main ref={mainRef} tabIndex={-1} onKeyDown={onKeyDown} className="wrap" style={{ paddingTop: 32, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 24 }}>
      {/* ─── Header ───────────────────────────────────────────────────────── */}
      <div data-reveal="up" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <nav aria-label="Breadcrumb" className="lbl" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Link href="/topics" style={{ color: "var(--mut)" }}>Topics</Link><span aria-hidden="true">/</span><span style={{ color: "var(--gt)" }}>Visual Lesson Studio</span>
        </nav>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center", justifyContent: "space-between" }}>
          <h1 className="h tight" style={{ fontSize: "clamp(32px,4vw,52px)", fontWeight: 800, lineHeight: 1.05 }}>
            {overview?.topic ? <>{overview.topic}</> : <>Visual Lesson <span className="grad">Studio</span></>}
          </h1>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {total > 0 && <span className="badge count" style={{ background: "var(--tcy)", color: "var(--cy)" }}>{total} frames</span>}
            {hasLesson && <span className="badge count" style={{ background: "var(--well)", color: "var(--mut2)" }}>frame {idx + 1} / {total}</span>}
            <span className="badge" aria-live="polite" style={{ background: dsr === "earned" ? "var(--tgr)" : "var(--tgold)", color: dsr === "earned" ? "var(--gr)" : "var(--gt)" }}>
              {dsr === "earned" ? "+10 DSR earned" : dsr === "already" ? "Lesson DSR already earned today" : "Finish a lesson +10 DSR"}
            </span>
          </div>
        </div>
        <p className="mut" style={{ maxWidth: "70ch" }}>
          Type any DSA topic. The AI teacher storyboards it, renders every frame, and answers doubts about the exact frame you&apos;re on.
        </p>
      </div>

      {/* ─── Generate ─────────────────────────────────────────────────────── */}
      <div className="card" data-reveal="up" style={{ ...dstyle(.06), padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
          <label htmlFor="gen" className="lbl" style={{ flex: "none" }}>01 · Generate</label>
          <input
            id="gen"
            className="inp"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing && !generating) void generate(topic); }}
            placeholder="Any DSA topic or problem, e.g. Explain Dijkstra's algorithm"
            style={{ flex: "1 1 280px" }}
            disabled={generating}
          />
          {generating ? (
            <button className="ghost" onClick={cancel}>Cancel</button>
          ) : (
            <button className="btn" onClick={() => void generate(topic)}>{hasLesson ? "Generate new lesson" : "Generate lesson"}</button>
          )}
        </div>
        <div className="stagger" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <span className="lbl" data-reveal="fade" style={{ marginRight: 6 }}>Try</span>
          {EXAMPLES.map(x => (
            <button
              key={x}
              className="ctl sm"
              data-reveal="fade"
              disabled={generating}
              onClick={() => { const t = `Explain ${x} with a visual example`; setTopic(t); void generate(t); }}
            >
              {x}
            </button>
          ))}
        </div>
        {(generating || waking || loading) && (
          <div role="status" aria-live="polite" className="swap" style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4, borderTop: "1px solid var(--line)" }}>
            <div className="mono" style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12, alignItems: "center" }}>
              <span style={{ color: "var(--gt)", minWidth: 0 }}>
                <span className="lbl" style={{ color: "var(--faint)", marginRight: 8 }}>Stage</span>
                {waking ? <span className="busy-dots">Waking up the teacher (the free server sleeps when idle, this can take ~30s)</span>
                  : job ? job.message : <span className="busy-dots">{loading}</span>}
              </span>
              <span className="count" style={{ display: "flex", gap: 14, flex: "none", color: "var(--mut)" }}>
                {generating && <span><span className="lbl" style={{ marginRight: 6 }}>Elapsed</span>{fmtElapsed(elapsed)}</span>}
                {job && <span style={{ color: "var(--tx)", minWidth: "4ch", textAlign: "right", display: "inline-block" }}>{job.pct}%</span>}
              </span>
            </div>
            {job && (
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={job.pct} aria-label="Generation progress" style={{ height: 6, borderRadius: 3, background: "var(--line)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${Math.max(2, job.pct)}%`, borderRadius: 3, background: "linear-gradient(90deg,#f59e0b,#ff8a3d)", transition: "width .5s cubic-bezier(.2,.7,.2,1)" }} />
              </div>
            )}
            {job && <div className="mono mut" style={{ fontSize: 11 }}>Storyboard → render frames (with self-repair) → index concepts. Usually 30–90s.</div>}
          </div>
        )}
        {genError && !generating && (
          <div role="alert" className="swap" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 10, background: "var(--tpk)", color: "var(--rd)", fontSize: 14 }}>
            <span style={{ flex: "1 1 240px" }}>{genError}</span>
            {lastTopic && <button className="ctl sm" onClick={() => void generate(lastTopic)} style={{ color: "var(--tx)" }}>Retry</button>}
          </div>
        )}
      </div>

      {regen && (
        <div role="status" className="card swap" style={{ padding: 16, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", background: "var(--tgold)", borderColor: "var(--bgold)" }}>
          <span style={{ flex: "1 1 280px" }}>
            <b>Frames expired.</b> <span className="mut">The saved lesson{regen.topic ? ` “${regen.topic}”` : ""} is still listed, but its frames are gone. Regenerate to continue.</span>
          </span>
          {regen.topic && <button className="btn" onClick={() => void generate(regen.topic!)} disabled={generating}>Regenerate</button>}
        </div>
      )}

      {/* ─── Player + chat ────────────────────────────────────────────────── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <section className="card" data-reveal="up" aria-label="Lesson player" style={{ ...dstyle(.12), flex: "999 1 620px", padding: 0, overflow: "hidden" }}>
          <div data-theme="dark" style={{ position: "relative", background: "radial-gradient(90% 110% at 50% 100%,#17214a,#05070f 70%)", padding: 16, color: "var(--tx)" }}>
            <div className="mono" style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12, color: "var(--mut)", height: 24, alignItems: "center", marginBottom: 12 }}>
              <span className="count" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                <span style={{ color: hasLesson ? "var(--gr)" : "var(--faint)" }}>●</span> FRAME {hasLesson ? pad2(idx) : "00"} / {String(total).padStart(2, "0")}{frame?.algorithm_step ? ` · ${frame.algorithm_step}` : ""}
              </span>
              {frame?.concept && <span key={frame.concept} className="badge swap" style={{ background: "var(--tvi)", color: "var(--vi)" }}>{frame.concept}</span>}
            </div>

            {cur && frame ? (
              <div className="stage">
                {/* Previous frame stays visible until the next one has loaded. */}
                {shown && shown !== cur && (
                  // eslint-disable-next-line @next/next/no-img-element -- remote backend PNG
                  <img className="stage-img" src={shown} alt="" aria-hidden="true" width={1280} height={720} />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element -- remote backend PNG, cache-busted per lesson */}
                <img
                  key={`${cacheKey}-${frame.id}`}
                  className={`stage-img img-load from-${dir}`}
                  src={cur}
                  alt={`Frame ${idx + 1}: ${frame.title}`}
                  width={1280}
                  height={720}
                  onLoad={e => { onMediaLoad(e); setShown(cur); }}
                />
              </div>
            ) : generating || loading ? (
              <div className="stage-skel skel" role="status">
                <span className="lbl" style={{ color: "var(--gt)" }}>{job ? `${job.pct}%` : "Stage"}</span>
                <span className="h" style={{ fontSize: 20, color: "var(--tx)" }}>{stageLabel}</span>
                <span style={{ maxWidth: "46ch", fontSize: 13 }}>{generating ? `Frames appear here as soon as the render finishes · ${fmtElapsed(elapsed)}` : "One moment."}</span>
              </div>
            ) : (
              <div className="stage-empty">
                <span className="h" style={{ fontSize: 20, color: "var(--tx)" }}>No lesson loaded</span>
                <span style={{ maxWidth: "46ch", fontSize: 13 }}>Pick an example above or type a topic, and the teacher will draw it frame by frame.</span>
              </div>
            )}

            {frame && hasLesson && (
              <div key={`${cacheKey}-${idx}`} className="swap" style={{ marginTop: 16, display: "flex", gap: 12 }}>
                <span className="num" style={{ paddingTop: 6 }}>{pad2(idx)}</span>
                <div style={{ minWidth: 0 }}>
                  <h2 className="h tight" style={{ fontSize: 22, fontWeight: 700 }}>{frame.title || `Frame ${idx + 1}`}</h2>
                  <p style={{ margin: "6px 0 0", fontSize: 16 }}>{frame.narration}</p>
                  {frame.why && <p className="mut" style={{ margin: "6px 0 0", fontSize: 14 }}><b style={{ color: "var(--gt)" }}>Why:</b> {frame.why}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Control bar — one 44px line */}
          <div style={{ padding: "12px 16px", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", borderTop: "1px solid var(--bd)" }}>
            <button className="ctl" onClick={() => { setPlaying(false); prev(); }} disabled={!hasLesson || navBusy || idx === 0} aria-label="Previous frame">◀ Prev</button>
            <button className="btn" onClick={togglePlay} disabled={!hasLesson} style={{ minWidth: 112 }} aria-pressed={playing}>{playing ? "❚❚ Pause" : atEnd ? "↺ Replay" : "▶ Play"}</button>
            <button className="ctl" onClick={() => { setPlaying(false); next(); }} disabled={!hasLesson || navBusy || atEnd} aria-label="Next frame">Next ▶</button>
            <button className="ctl" onClick={restart} disabled={!hasLesson || navBusy}>Restart</button>
            <div style={{ flex: "1 1 160px", height: 44, display: "flex", alignItems: "center", gap: 12, padding: "0 4px" }}>
              <div role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ flex: 1, height: 4, borderRadius: 2, background: "var(--line)", overflow: "hidden" }}>
                <div className="sm" style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#f59e0b,#34c98a)" }} />
              </div>
              <span className="mono mut count" style={{ fontSize: 11, flex: "none", minWidth: "9ch", textAlign: "right" }}>{hasLesson ? `${pct}% · ←/→` : "—"}</span>
            </div>
            <button className="ctl" onClick={() => void explain()} disabled={!hasLesson || explaining}>{explaining ? "Explaining…" : "Explain this frame"}</button>
          </div>

          {concepts.length > 0 && (
            <div style={{ padding: "0 16px 12px", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }} className="stagger">
              <span className="lbl" data-reveal="fade" style={{ marginRight: 6 }}>Jump to concept</span>
              {concepts.map(([c, n]) => {
                const on = frame?.concept?.trim().toLowerCase() === c;
                return (
                  <button key={c} className={`ctl sm${on ? " on" : ""}`} data-reveal="fade" aria-pressed={on} onClick={() => jump(c)} disabled={navBusy}>
                    {c} <span className="count" style={{ opacity: .7, fontSize: 11 }}>· {n}</span>
                  </button>
                );
              })}
            </div>
          )}

          {overview && overview.frames.length > 0 && sid && (
            <div style={{ padding: "12px 16px 12px", borderTop: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24, marginBottom: 8 }}>
                <span className="lbl">Storyboard</span>
                <span className="lbl count">{overview.frames.length} frames</span>
              </div>
              <div ref={railRef} className="rail stagger">
                {overview.frames.map((f, i) => (
                  <button key={f.id} className="rail-card" data-reveal="up" aria-current={f.id === frame?.id ? "step" : undefined} onClick={() => goto(f.id)} aria-label={`Go to frame ${i + 1}: ${f.title}`}>
                    <span className="rail-thumb">
                      {/* eslint-disable-next-line @next/next/no-img-element -- remote backend thumbnail */}
                      <img className="img-load" src={img(f)} alt="" loading="lazy" decoding="async" width={160} height={90} onLoad={onMediaLoad} />
                    </span>
                    <span className="mono" style={{ display: "flex", justifyContent: "space-between", gap: 6, fontSize: 11, color: "var(--gt)", marginTop: 8, height: 16 }}>
                      <span className="count">{pad2(i)}</span>
                      <span style={{ color: "var(--mut)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.concept}</span>
                    </span>
                    <span className="rail-t">{f.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="card" data-reveal="up" style={{ ...dstyle(.18), flex: "1 1 340px", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, height: 24 }}>
            <h2 className="h tight" style={{ fontSize: 20, fontWeight: 700 }}>Ask the teacher</h2>
            <span className="lbl" style={{ color: hasLesson ? "var(--gr)" : "var(--faint)" }}>● {hasLesson ? `frame ${pad2(idx)}` : "no lesson"}</span>
          </div>
          <div className="hr" />
          <div aria-live="polite" aria-label="Conversation" className="stagger" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 360, overflowY: "auto", paddingRight: 2 }}>
            {chat.map(m => (
              <div key={m.id} data-reveal="up" className={`msg${m.tone === "you" ? " you" : m.tone === "error" ? " err" : m.tone === "system" ? " sys" : ""}`}>
                <div className="who">{m.who}</div>
                {m.text}
              </div>
            ))}
            {(asking || voice.busy) && <div className="mono mut busy-dots" style={{ fontSize: 12 }}>Teacher is thinking</div>}
            <div ref={chatEnd} />
          </div>
          {hasLesson && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {["Why is this step needed?", "What changed from the last frame?", "Go back to the start"].map(t => (
                <button key={t} className="ctl sm" onClick={() => void ask(t)} disabled={asking} style={{ fontWeight: 500 }}>{t}</button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label htmlFor="doubt" className="sr-only">Your doubt</label>
            <input id="doubt" className="inp" value={doubt} onChange={e => setDoubt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) void ask(); }} placeholder={hasLesson ? "Ask about this frame, or “use [5, 2, 8] and rebuild”" : "Generate a lesson first"} />
            <button className="btn" onClick={() => void ask()} disabled={asking} style={{ padding: "0 16px" }}>Ask</button>
          </div>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {speech.recognition && (
              <button
                className={`ctl sm${voice.micOn ? " on" : ""}`}
                onClick={() => (voice.micOn ? voice.stopMic() : void voice.startMic())}
                disabled={!voiceReady}
                aria-pressed={voice.micOn}
              >
                {voice.micOn ? (
                  <span aria-hidden="true" style={{ display: "inline-flex", gap: 3, alignItems: "center", height: 20 }}>
                    <i className="eq" style={{ background: "#060913" }} /><i className="eq" style={{ animationDelay: ".2s", background: "#060913" }} /><i className="eq" style={{ animationDelay: ".4s", background: "#060913" }} />
                  </span>
                ) : (
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                )}
                {voice.micOn ? "Stop Voice" : "Start Voice"}
              </button>
            )}
            <button className="ctl sm" onClick={() => void voice.send({ type: "sync_frame" })} disabled={!voiceReady || voice.busy}>Read this frame</button>
            <p className="mut mono" role="status" style={{ fontSize: 11, margin: 0, flex: "1 1 100%" }}>
              {heard ? `Heard: ${heard}` : voice.speaking ? "Teacher is speaking…" : speech.recognition ? voice.status : speech.synthesis ? "Voice questions need Chrome or Edge; replies are still read aloud." : "Voice isn't supported in this browser."}
            </p>
          </div>
        </aside>
      </div>

      {/* ─── Notes + saved lessons ─────────────────────────────────────────── */}
      <div className="grid-cards stagger" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 24 }}>
        <section className="card card-col" data-reveal="up" style={{ padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 24 }}>
            <div className="eyebrow">Teacher notes</div>
            {frame && hasLesson && <span className="lbl count">frame {pad2(idx)}</span>}
          </div>
          <div className="hr" style={{ margin: "12px 0" }} />
          {frame && hasLesson ? (
            <div key={`${cacheKey}-${idx}-${notes ? 1 : 0}`} className="swap">
              <p style={{ margin: "0 0 12px", whiteSpace: "pre-wrap" }}>{notes ?? frame.teacher_prompt ?? frame.narration}</p>
              <div className="lbl" style={{ marginBottom: 6 }}>Current state</div>
              <div className="stagger" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {chips.length ? chips.map(c => <span key={c} className="chip" data-reveal="fade">{c}</span>) : <span className="chip" data-reveal="fade">no pointers on this frame</span>}
              </div>
              {frame.visual_state?.notes && <p className="mut" style={{ margin: "10px 0 0", fontSize: 14 }}>{frame.visual_state.notes}</p>}
              {frame.keywords && frame.keywords.length > 0 && (
                <div className="stagger" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {frame.keywords.map(k => <span key={k} className="chip" data-reveal="fade" style={{ color: "var(--cy)" }}>#{k}</span>)}
                </div>
              )}
            </div>
          ) : (
            <p className="mut">Notes, pointers and highlights for the current frame show up here.</p>
          )}
        </section>

        <section className="card card-col" data-reveal="up" style={{ padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, height: 24 }}>
            <div className="eyebrow">My lessons{saved && saved.length > 0 ? <span className="count" style={{ color: "var(--faint)", marginLeft: 8 }}>{saved.length}</span> : null}</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="ctl sm" onClick={() => void loadSaved()} style={{ height: 24, minHeight: 24, padding: "0 10px", fontSize: 11 }}>Refresh</button>
              {sid && (hasLesson || regen) && <button className="ctl sm" onClick={() => void deleteCurrent()} style={{ height: 24, minHeight: 24, padding: "0 10px", fontSize: 11, color: "var(--rd)" }}>Delete current</button>}
            </div>
          </div>
          <div className="hr" style={{ margin: "12px 0 0" }} />
          {savedErr ? (
            <p className="mut" style={{ margin: "12px 0 0", fontSize: 14 }}>{savedErr}</p>
          ) : saved === null ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }} aria-busy="true">
              {[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 36 }} />)}
            </div>
          ) : saved.length === 0 ? (
            <p className="mut" style={{ margin: "12px 0 0", fontSize: 14 }}>No saved lessons yet. Generated lessons are kept here so you can come back to them.</p>
          ) : (
            <div style={{ maxHeight: 340, overflowY: "auto" }}>
              <table className="table" style={{ fontSize: 13, width: "100%" }}>
                <thead>
                  <tr><th>#</th><th>Topic</th><th>Status</th><th>Frames</th><th>Opened</th><th>Action</th></tr>
                </thead>
                <tbody className="stagger">
                  {saved.map((s, i) => {
                    const current = s.session_id === sid;
                    const ready = s.status === "ready" || s.total_frames > 0;
                    return (
                      <tr key={s.session_id} className="row-hover" data-reveal="fade">
                        <td className="num">{pad2(i)}</td>
                        {/* width:100% + maxWidth:0 lets the topic column absorb all spare width and clamp, so the other columns keep their natural size */}
                        <td style={{ fontWeight: 600, width: "100%", maxWidth: 0 }}>
                          <span title={s.topic ?? ""} style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{s.topic}</span>
                        </td>
                        <td>
                          <span className="badge" style={{ background: ready ? "var(--tgr)" : "var(--tgold)", color: ready ? "var(--gr)" : "var(--gt)" }}>{current && hasLesson ? "open" : ready ? "ready" : s.status}</span>
                        </td>
                        <td className="mono mut count" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{s.total_frames ? `${Math.min(s.current_frame + 1, s.total_frames)} / ${s.total_frames}` : "—"}</td>
                        <td className="mono mut count" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{new Date(s.last_accessed * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {new Date(s.last_accessed * 1000).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</td>
                        <td>
                          {current && hasLesson ? (
                            <span className="lbl" style={{ color: "var(--gr)" }}>● open</span>
                          ) : (
                            <button className="ctl sm" onClick={() => void resume(s.session_id)} disabled={!!loading || generating} style={{ height: 28, minHeight: 28 }}>Resume</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
