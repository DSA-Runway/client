"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ApiError, backend, describeApiError, frameUrl, getStoredSessionId, isFrame, waitForJob,
  type FramePayload, type LessonFrame, type LessonOverview, type Progress, type SavedSession,
} from "@/lib/api";
import { awardDaily } from "@/lib/dsr";
import { useSpeechSupport, useVoiceTeacher } from "./useVoiceTeacher";

const PLAY_MS = 2400;
const DEFAULT_TOPIC = "Explain BFS traversal on a graph";
const EXAMPLES = ["Binary search", "Dijkstra's algorithm", "BFS traversal on a graph", "Reversing a linked list", "Bubble sort", "Kadane's algorithm"];

type Msg = { who: string; text: string; tone?: "you" | "teacher" | "system" | "error" };
type JobView = { pct: number; message: string };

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
    { who: "TEACHER", text: "Generate a lesson, step through the frames, then ask anything. I answer from the frame you're looking at.", tone: "teacher" },
  ]);
  const [doubt, setDoubt] = useState("");
  const [asking, setAsking] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);

  const [saved, setSaved] = useState<SavedSession[] | null>(null);
  const [savedErr, setSavedErr] = useState<string | null>(null);
  const [regen, setRegen] = useState<{ topic: string | null } | null>(null);
  const [dsr, setDsr] = useState<"idle" | "earned" | "already">("idle");

  const abort = useRef<AbortController | null>(null);
  const rewarded = useRef(false);
  const resumeCount = useRef(0);
  const mainRef = useRef<HTMLElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const speech = useSpeechSupport();
  const say = useCallback((...m: Msg[]) => setChat(c => [...c, ...m]), []);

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
  const { setSession: setVoiceSession } = voice;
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

  const loadSaved = useCallback(async () => {
    try {
      const { sessions } = await withWake(() => backend.listSavedLessons(), 3);
      setSaved(sessions.filter(s => s.topic !== null).sort((a, b) => b.last_accessed - a.last_accessed));
      setSavedErr(null);
    } catch (e) {
      // /user/sessions is called without the session header, so a 401 means "not signed in", not an expired session.
      setSavedErr(e instanceof ApiError && (e.status === 401 || e.status === 403) ? "Sign in to see your saved lessons." : describeApiError(e));
    }
  }, [withWake]);

  const showLesson = useCallback((ov: LessonOverview, fp: FramePayload, key: string) => {
    // Opening a lesson that already sits on its last frame doesn't count as finishing it.
    rewarded.current = fp.progress.total_frames > 0 && fp.progress.current_frame >= fp.progress.total_frames - 1;
    setDsr("idle");
    setOverview(ov);
    setNotes(null);
    setRegen(null);
    setSid(getStoredSessionId());
    setCacheKey(key);
    setTopic(ov.topic || "");
    apply(fp);
    mainRef.current?.focus({ preventScroll: true });
  }, [apply]);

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
    setJob({ pct: 0, message: "Sending your topic to the teacher…" });
    try {
      const { job_id } = await withWake(() => backend.generate(text));
      const done = await waitForJob(job_id, j => setJob({ pct: j.progress, message: j.message || "Working…" }), { signal: ac.signal });
      if (done.status === "failed" || !done.result) throw new Error(done.error || "Generation failed.");
      const fp = await backend.currentFrame();
      showLesson(done.result.overview, fp, job_id);
      say({ who: "SYSTEM", text: `Lesson ready: “${done.result.topic}” in ${done.result.total_frames} frames.`, tone: "system" });
      void loadSaved();
    } catch (e) {
      if (ac.signal.aborted) setGenError("Cancelled. The server may still finish it in the background.");
      else setGenError(describeApiError(e));
    } finally {
      if (abort.current === ac) abort.current = null;
      setJob(null);
    }
  }, [withWake, showLesson, say, loadSaved]);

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
      say({ who: "SYSTEM", text: `Resumed “${r.topic}” (${r.total_frames} frames).`, tone: "system" });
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
      if (qTopic) void generate(qTopic);
    })();
  }, [qSession, qTopic, resume, generate, withWake, showLesson, loadSaved]);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "nearest" }); }, [chat]);
  useEffect(() => {
    railRef.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [idx]);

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
      say({ who: "SYSTEM", text: "Deleted the current lesson.", tone: "system" });
      void loadSaved();
    } catch (e) {
      say({ who: "SYSTEM", text: describeApiError(e), tone: "error" });
    }
  };

  const pill = (on: boolean) => ({ background: on ? "#f59e0b" : "transparent", color: on ? "#060913" : "var(--tx)", borderColor: on ? "#f59e0b" : "var(--bd2)" });
  const concepts = overview ? Object.entries(overview.concepts) : [];
  const chips = frame ? stateChips(frame) : [];
  const pct = total ? Math.round(((idx + 1) / total) * 100) : 0;
  const img = (f: LessonFrame) => (sid ? frameUrl(sid, f.image_path, cacheKey) : "");
  const voiceReady = hasLesson && !!sid;

  return (
    <main ref={mainRef} tabIndex={-1} onKeyDown={onKeyDown} className="wrap" style={{ paddingTop: 36, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="rise">
        <nav aria-label="Breadcrumb" className="mono mut" style={{ fontSize: 13 }}>
          <Link href="/topics">Topics</Link> › Visual Lesson Studio
        </nav>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", marginTop: 6 }}>
          <h1 className="h" style={{ fontSize: "clamp(34px,4.4vw,58px)", fontWeight: 800 }}>
            {overview?.topic ? <>{overview.topic}</> : <>Visual Lesson <span className="grad">Studio</span></>}
          </h1>
          {total > 0 && <span className="mono" style={{ fontSize: 12, padding: "4px 12px", borderRadius: 99, background: "var(--tcy)", color: "var(--cy)" }}>{total} frames</span>}
          <span className="mono" aria-live="polite" style={{ fontSize: 12, padding: "4px 12px", borderRadius: 99, background: dsr === "earned" ? "var(--tgr)" : "var(--tgold)", color: dsr === "earned" ? "var(--gr)" : "var(--gt)" }}>
            {dsr === "earned" ? "+10 DSR earned" : dsr === "already" ? "Lesson DSR already earned today" : "Finish a lesson +10 DSR"}
          </span>
        </div>
        <p className="mut" style={{ margin: "8px 0 0", maxWidth: "70ch" }}>
          Type any DSA topic. The AI teacher storyboards it, renders every frame, and answers doubts about the exact frame you&apos;re on.
        </p>
      </div>

      {/* ─── Generate ─────────────────────────────────────────────────────── */}
      <div className="card rise" style={{ padding: 16, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", animationDelay: ".08s" }}>
        <label htmlFor="gen" className="mono mut" style={{ fontSize: 12 }}>GENERATE A VISUAL LESSON</label>
        <input
          id="gen"
          className="inp"
          value={topic}
          onChange={e => setTopic(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !generating) void generate(topic); }}
          placeholder="Any DSA topic or problem, e.g. Explain Dijkstra's algorithm"
          style={{ flex: "1 1 280px" }}
          disabled={generating}
        />
        {generating ? (
          <button className="ghost" onClick={() => abort.current?.abort()}>Cancel</button>
        ) : (
          <button className="btn" onClick={() => void generate(topic)}>{hasLesson ? "Generate new lesson" : "Generate lesson"}</button>
        )}
        <div style={{ flex: "1 1 100%", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <span className="mono mut" style={{ fontSize: 12 }}>TRY</span>
          {EXAMPLES.map(x => (
            <button
              key={x}
              className="pill"
              disabled={generating}
              onClick={() => { const t = `Explain ${x} with a visual example`; setTopic(t); void generate(t); }}
              style={{ minHeight: 32, fontSize: 12 }}
            >
              {x}
            </button>
          ))}
        </div>
        {(generating || waking || loading) && (
          <div role="status" aria-live="polite" style={{ flex: "1 1 100%" }}>
            <div className="mono" style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12 }}>
              <span style={{ color: "var(--gt)" }}>
                {waking ? <span className="busy-dots">Waking up the teacher (the free server sleeps when idle, this can take ~30s)</span>
                  : job ? job.message : <span className="busy-dots">{loading}</span>}
              </span>
              {job && <span>{job.pct}%</span>}
            </div>
            {job && (
              <div style={{ height: 8, borderRadius: 99, background: "var(--line)", marginTop: 6, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${Math.max(3, job.pct)}%`, borderRadius: 99, background: "linear-gradient(90deg,#f59e0b,#ff8a3d)", boxShadow: "0 0 16px #f59e0b", transition: "width .4s" }} />
              </div>
            )}
            {job && <div className="mono mut" style={{ fontSize: 11, marginTop: 6 }}>Storyboard → render frames (with self-repair) → index concepts. Usually 30–90s.</div>}
          </div>
        )}
        {genError && !generating && (
          <div role="alert" style={{ flex: "1 1 100%", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 12, background: "var(--tpk)", color: "var(--rd)", fontSize: 14 }}>
            <span style={{ flex: "1 1 240px" }}>{genError}</span>
            {lastTopic && <button className="pill" onClick={() => void generate(lastTopic)} style={{ minHeight: 34, color: "var(--tx)" }}>Retry</button>}
          </div>
        )}
      </div>

      {regen && (
        <div role="status" className="card" style={{ padding: 16, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", background: "var(--tgold)", borderColor: "var(--bgold)" }}>
          <span style={{ flex: "1 1 280px" }}>
            <b>Frames expired.</b> <span className="mut">The saved lesson{regen.topic ? ` “${regen.topic}”` : ""} is still listed, but its frames are gone. Regenerate to continue.</span>
          </span>
          {regen.topic && <button className="btn" onClick={() => void generate(regen.topic!)} disabled={generating}>Regenerate</button>}
        </div>
      )}

      {/* ─── Player + chat ────────────────────────────────────────────────── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <section className="card rise" aria-label="Lesson player" style={{ flex: "999 1 620px", padding: 0, overflow: "hidden", animationDelay: ".16s" }}>
          <div data-theme="dark" style={{ position: "relative", background: "radial-gradient(90% 110% at 50% 100%,#17214a,#05070f 70%)", padding: "18px 18px 22px", color: "var(--tx)" }}>
            <div className="mono" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, fontSize: 12, color: "var(--mut)", marginBottom: 12 }}>
              <span>● FRAME {hasLesson ? idx + 1 : 0} / {total}{frame?.algorithm_step ? ` · ${frame.algorithm_step}` : ""}</span>
              {frame?.concept && <span style={{ padding: "2px 10px", borderRadius: 99, background: "var(--tvi)", color: "var(--vi)" }}>{frame.concept}</span>}
            </div>

            {hasLesson && frame && sid ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote backend PNG, cache-busted per lesson
              <img key={`${cacheKey}-${frame.image_path}`} className="stage-img" src={img(frame)} alt={`Frame ${idx + 1}: ${frame.title}`} width={1280} height={720} />
            ) : (
              <div className="stage-empty">
                <span className="h" style={{ fontSize: 22, color: "var(--tx)" }}>{generating ? "Drawing your lesson…" : loading ? `${loading}…` : "No lesson loaded"}</span>
                <span style={{ maxWidth: "46ch", fontSize: 14 }}>
                  {generating ? "Frames appear here as soon as the render finishes." : "Pick an example above or type a topic, and the teacher will draw it frame by frame."}
                </span>
              </div>
            )}

            {frame && hasLesson && (
              <div key={`${cacheKey}-${idx}`} className="rise" style={{ marginTop: 14 }}>
                <h2 className="h" style={{ fontSize: 22, fontWeight: 700 }}>{frame.title || `Frame ${idx + 1}`}</h2>
                <p style={{ margin: "6px 0 0", fontSize: 16 }}>{frame.narration}</p>
                {frame.why && <p className="mut" style={{ margin: "6px 0 0", fontSize: 14 }}><b style={{ color: "var(--gt)" }}>Why:</b> {frame.why}</p>}
              </div>
            )}
          </div>

          <div style={{ padding: "14px 18px", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", borderTop: "1px solid var(--bd)" }}>
            <button className="pill" onClick={() => { setPlaying(false); prev(); }} disabled={!hasLesson || navBusy || idx === 0} aria-label="Previous frame">◀ Prev</button>
            <button className="btn" onClick={togglePlay} disabled={!hasLesson} style={{ minHeight: 40 }} aria-pressed={playing}>{playing ? "❚❚ Pause" : atEnd ? "↺ Replay" : "▶ Play"}</button>
            <button className="pill" onClick={() => { setPlaying(false); next(); }} disabled={!hasLesson || navBusy || atEnd} aria-label="Next frame">Next ▶</button>
            <button className="pill" onClick={restart} disabled={!hasLesson || navBusy}>Restart</button>
            <div style={{ flex: "1 1 160px", display: "flex", flexDirection: "column", gap: 4 }}>
              <div role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ height: 6, borderRadius: 99, background: "var(--line)", overflow: "hidden" }}>
                <div className="sm" style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#f59e0b,#34c98a)" }} />
              </div>
              <span className="mono mut" style={{ fontSize: 11 }}>{hasLesson ? `${pct}% · ←/→ to step` : "—"}</span>
            </div>
            <button className="pill" onClick={() => void explain()} disabled={!hasLesson || explaining}>{explaining ? "Explaining…" : "Explain this frame"}</button>
          </div>

          {concepts.length > 0 && (
            <div style={{ padding: "0 18px 14px", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span className="mono mut" style={{ fontSize: 12 }}>JUMP TO CONCEPT</span>
              {concepts.map(([c, n]) => {
                const on = frame?.concept?.trim().toLowerCase() === c;
                return (
                  <button key={c} className="pill" aria-pressed={on} onClick={() => jump(c)} disabled={navBusy} style={{ minHeight: 34, fontSize: 13, ...pill(on) }}>
                    {c} <span style={{ opacity: .7, fontSize: 11 }}>· {n}</span>
                  </button>
                );
              })}
            </div>
          )}

          {overview && overview.frames.length > 0 && sid && (
            <div style={{ padding: "0 18px 14px" }}>
              <div className="mono mut" style={{ fontSize: 12, marginBottom: 8 }}>STORYBOARD</div>
              <div ref={railRef} className="rail">
                {overview.frames.map((f, i) => (
                  <button key={f.id} className="rail-card" aria-current={f.id === frame?.id ? "step" : undefined} onClick={() => goto(f.id)} aria-label={`Go to frame ${i + 1}: ${f.title}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote backend thumbnail */}
                    <img src={img(f)} alt="" loading="lazy" width={160} height={90} />
                    <span className="mono" style={{ display: "block", fontSize: 11, color: "var(--gt)", marginTop: 6 }}>{String(i + 1).padStart(2, "0")} · {f.concept}</span>
                    <span style={{ display: "block", fontSize: 13, fontWeight: 600, lineHeight: 1.3, marginTop: 2 }}>{f.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="card rise" style={{ flex: "1 1 340px", padding: 18, display: "flex", flexDirection: "column", gap: 12, animationDelay: ".24s" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <h2 className="h" style={{ fontSize: 20, fontWeight: 700 }}>Ask the teacher</h2>
            <span className="mono" style={{ fontSize: 11, color: hasLesson ? "var(--gr)" : "var(--faint)" }}>● {hasLesson ? `grounded in frame ${idx + 1}` : "no lesson yet"}</span>
          </div>
          <div aria-live="polite" aria-label="Conversation" style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 360, overflowY: "auto" }}>
            {chat.map((m, i) => {
              const u = m.tone === "you";
              const err = m.tone === "error";
              return (
                <div key={i} className="rise" style={{ alignSelf: u ? "flex-end" : "flex-start", maxWidth: "92%", padding: "10px 14px", borderRadius: 14, background: u ? "var(--tgold)" : err ? "var(--tpk)" : "var(--well)", border: `1px solid ${u ? "var(--bgold)" : "var(--bd)"}`, fontSize: 14, whiteSpace: "pre-wrap" }}>
                  <div className="mono" style={{ fontSize: 10, letterSpacing: ".1em", color: u ? "var(--gt)" : err ? "var(--rd)" : m.tone === "system" ? "var(--mut)" : "var(--cy)" }}>{m.who}</div>
                  {m.text}
                </div>
              );
            })}
            {(asking || voice.busy) && <div className="mono mut busy-dots" style={{ fontSize: 12 }}>Teacher is thinking</div>}
            <div ref={chatEnd} />
          </div>
          {hasLesson && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {["Why is this step needed?", "What changed from the last frame?", "Go back to the start"].map(t => (
                <button key={t} onClick={() => void ask(t)} disabled={asking} style={{ minHeight: 34, padding: "4px 12px", borderRadius: 99, border: "1px solid var(--bd2)", background: "transparent", fontSize: 12 }}>{t}</button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label htmlFor="doubt" className="sr-only">Your doubt</label>
            <input id="doubt" className="inp" value={doubt} onChange={e => setDoubt(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void ask(); }} placeholder={hasLesson ? "Ask about this frame, or “use [5, 2, 8] and rebuild”" : "Generate a lesson first"} />
            <button className="btn" onClick={() => void ask()} disabled={asking} style={{ padding: "0 16px" }}>Ask</button>
          </div>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {speech.recognition && (
              <button
                className="pill"
                onClick={() => (voice.micOn ? voice.stopMic() : void voice.startMic())}
                disabled={!voiceReady}
                aria-pressed={voice.micOn}
                style={{ display: "inline-flex", alignItems: "center", gap: 8, ...(voice.micOn ? { background: "var(--tgold)", borderColor: "#f59e0b", color: "var(--gt)" } : {}) }}
              >
                {voice.micOn ? (
                  <span aria-hidden="true" style={{ display: "inline-flex", gap: 3, alignItems: "center", height: 24 }}>
                    <i className="eq" /><i className="eq" style={{ animationDelay: ".2s" }} /><i className="eq" style={{ animationDelay: ".4s" }} />
                  </span>
                ) : (
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                )}
                {voice.micOn ? "Stop Voice" : "Start Voice"}
              </button>
            )}
            <button className="pill" onClick={() => void voice.send({ type: "sync_frame" })} disabled={!voiceReady || voice.busy}>Read this frame</button>
            <p className="mut mono" role="status" style={{ fontSize: 11, margin: 0, flex: "1 1 100%" }}>
              {heard ? `Heard: ${heard}` : voice.speaking ? "Teacher is speaking…" : speech.recognition ? voice.status : speech.synthesis ? "Voice questions need Chrome or Edge; replies are still read aloud." : "Voice isn't supported in this browser."}
            </p>
          </div>
        </aside>
      </div>

      {/* ─── Notes + saved lessons ─────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 20 }}>
        <section className="card" style={{ padding: 22 }}>
          <div className="eyebrow">Teacher notes</div>
          {frame && hasLesson ? (
            <>
              <p style={{ margin: "8px 0 12px", whiteSpace: "pre-wrap" }}>{notes ?? frame.teacher_prompt ?? frame.narration}</p>
              <div className="mono mut" style={{ fontSize: 11, marginBottom: 6 }}>CURRENT STATE</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {chips.length ? chips.map(c => <span key={c} className="chip">{c}</span>) : <span className="chip">no pointers on this frame</span>}
              </div>
              {frame.visual_state?.notes && <p className="mut" style={{ margin: "10px 0 0", fontSize: 14 }}>{frame.visual_state.notes}</p>}
              {frame.keywords && frame.keywords.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {frame.keywords.map(k => <span key={k} className="chip" style={{ color: "var(--cy)" }}>#{k}</span>)}
                </div>
              )}
            </>
          ) : (
            <p className="mut" style={{ margin: "8px 0 0" }}>Notes, pointers and highlights for the current frame show up here.</p>
          )}
        </section>

        <section className="card" style={{ padding: 22 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div className="eyebrow">My lessons</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="pill" onClick={() => void loadSaved()} style={{ minHeight: 32, fontSize: 12 }}>Refresh</button>
              {sid && (hasLesson || regen) && <button className="pill" onClick={() => void deleteCurrent()} style={{ minHeight: 32, fontSize: 12, color: "var(--rd)" }}>Delete current</button>}
            </div>
          </div>
          {savedErr ? (
            <p className="mut" style={{ margin: "10px 0 0", fontSize: 14 }}>{savedErr}</p>
          ) : saved === null ? (
            <p className="mut busy-dots" style={{ margin: "10px 0 0", fontSize: 14 }}>Loading</p>
          ) : saved.length === 0 ? (
            <p className="mut" style={{ margin: "10px 0 0", fontSize: 14 }}>No saved lessons yet. Generated lessons are kept here so you can come back to them.</p>
          ) : (
            <div style={{ marginTop: 8, maxHeight: 340, overflowY: "auto" }}>
              {saved.map(s => {
                const current = s.session_id === sid;
                return (
                  <div key={s.session_id} className="saved-row">
                    <div style={{ minWidth: 0, flex: "1 1 200px" }}>
                      <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{s.topic}</div>
                      <div className="mono mut" style={{ fontSize: 11 }}>
                        {s.total_frames ? `frame ${Math.min(s.current_frame + 1, s.total_frames)} / ${s.total_frames}` : s.status} · {new Date(s.last_accessed * 1000).toLocaleString()}
                      </div>
                    </div>
                    {current && hasLesson ? (
                      <span className="mono" style={{ fontSize: 11, color: "var(--gr)" }}>● open</span>
                    ) : (
                      <button className="pill" onClick={() => void resume(s.session_id)} disabled={!!loading || generating} style={{ minHeight: 32, fontSize: 12 }}>Resume</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
