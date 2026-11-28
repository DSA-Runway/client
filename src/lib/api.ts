/**
 * Client for the DSA Runway backend (FastAPI).
 *
 * Live deployment: https://backend-o7ft.onrender.com  (override with NEXT_PUBLIC_API_BASE_URL)
 * Source:          https://github.com/DSA-Runway/Backend
 *
 * The backend turns a topic into a frame-by-frame visual lesson (Matplotlib PNGs +
 * narration), serves interactive playback, answers grounded doubts, and exposes a
 * text-based voice-teacher WebSocket. Every lesson lives in a *session*
 * (X-Session-ID header, 24h sliding expiry). This module owns the session id,
 * recovers transparently when the backend forgets it (restart / expiry), and
 * types every payload the UI consumes.
 */

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://backend-o7ft.onrender.com").replace(/\/$/, "");

const SESSION_KEY = "dsarunway_session_id";
const SESSION_EXP_KEY = "dsarunway_session_expiry";

// ─── Payload types (mirror agent_libraries/*.py) ─────────────────────────────

export type VisualState = { pointers?: Record<string, number | string>; highlight?: number[]; notes?: string } & Record<string, unknown>;

export type LessonFrame = {
  id: number;
  image_path: string;
  title: string;
  narration: string;
  concept: string;
  algorithm_step: string;
  why: string;
  action?: string;
  visual_state: VisualState;
  array_state?: Record<string, unknown>;
  teacher_prompt?: string;
  keywords?: string[];
};

export type Progress = {
  current_frame: number;
  total_frames: number;
  percentage: number;
  explanation_frozen: boolean;
  doubt_enabled: boolean;
};

export type FramePayload = { frame: LessonFrame | Record<string, never>; progress: Progress };

export type LessonOverview = {
  topic: string;
  total_frames: number;
  concepts: Record<string, number>;
  frames: LessonFrame[];
};

export type SessionInfo = {
  session_id: string;
  created_at: string;
  last_accessed: string;
  expires_at: string;
  topic: string | null;
  /** "created" | "generating" | "ready" (open-ended on purpose: the backend may add states) */
  status: string;
  user_id: string;
  has_director: boolean;
};

export type SavedSession = {
  session_id: string;
  user_id: string;
  topic: string | null;
  status: string;
  total_frames: number;
  current_frame: number;
  created_at: number;
  last_accessed: number;
  expires_at: number;
};

export type Job = {
  job_id: string;
  job_type: string;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  message: string;
  result: { status: string; topic: string; total_frames: number; overview: LessonOverview } | null;
  error: string | null;
};

export type AskResult = {
  action: "STAY" | "JUMP_FRAME" | "REGENERATE_CONTENT";
  reply: string;
  frame: LessonFrame | Record<string, never>;
  progress: Progress;
  target_frame?: number;
  requires_rebuild?: boolean;
  change_request?: string;
};

export type ExplainResult = { explanation: string; frame: LessonFrame | Record<string, never>; progress: Progress };

export type ResumeResult =
  | { needs_regenerate: true; session_id: string; topic: string | null }
  | { needs_regenerate: false; session_id: string; status: string; topic: string | null; total_frames: number; overview: LessonOverview };

export type BackendConfig = { auth_enabled: boolean; supabase_url: string; supabase_anon_key: string };

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, detail: unknown, message?: string) {
    super(message ?? (typeof detail === "string" ? detail : `Request failed (${status})`));
    this.status = status;
    this.detail = detail;
  }
}

// ─── Session storage ────────────────────────────────────────────────────────

export function getStoredSessionId(): string | null {
  try {
    const id = localStorage.getItem(SESSION_KEY);
    const exp = localStorage.getItem(SESSION_EXP_KEY);
    if (id && exp && parseBackendDate(exp) < new Date()) { clearStoredSession(); return null; }
    return id;
  } catch { return null; }
}

/** The backend serialises naive `datetime.now()` (no offset); read it as UTC, not browser-local. */
function parseBackendDate(iso: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z");
}

/** Backend session ids are UUIDs; anything else never reaches a URL path. */
const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isSessionId(v: unknown): v is string {
  return typeof v === "string" && SESSION_ID_RE.test(v);
}
function sessionPath(sessionId: string, suffix: string) {
  if (!isSessionId(sessionId)) throw new ApiError(400, "Invalid session id.");
  return `/session/${encodeURIComponent(sessionId)}${suffix}`;
}

export function clearStoredSession() {
  try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_EXP_KEY); } catch {}
}

function storeSession(id: string, expiresAt: string) {
  try { localStorage.setItem(SESSION_KEY, id); localStorage.setItem(SESSION_EXP_KEY, expiresAt); } catch {}
}

/** Optional bearer token (Supabase access token) attached to every request. */
let authToken: string | null = null;
export function setAuthToken(token: string | null) { authToken = token; }

// ─── Low-level fetch ────────────────────────────────────────────────────────

type ReqOpts = { method?: string; body?: unknown; session?: boolean; signal?: AbortSignal };

async function rawRequest<T>(path: string, opts: ReqOpts, sessionId: string | null): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.session !== false && sessionId) headers["X-Session-ID"] = sessionId;
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });
  if (!res.ok) {
    let detail: unknown = null;
    const text = await res.text();
    try { detail = JSON.parse(text).detail ?? text; } catch { detail = text; }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Create a fresh backend session and remember it. */
export async function createSession(): Promise<string> {
  const d = await rawRequest<{ session_id: string; expires_at: string; ttl_hours: number }>("/session/create", { method: "POST", session: false }, null);
  storeSession(d.session_id, d.expires_at);
  return d.session_id;
}

/** The current session id, creating one when none is stored (one creation at a time, even under concurrent calls). */
let creating: Promise<string> | null = null;
export async function ensureSession(): Promise<string> {
  const stored = getStoredSessionId();
  if (stored) return stored;
  if (!creating) creating = createSession().finally(() => { creating = null; });
  return creating;
}

/**
 * Request with session handling: attaches X-Session-ID and, when the backend
 * says the session is gone (401), creates a new one and retries once.
 * Note: a recreated session has no lesson, so callers should treat the retry's
 * 400 ("Generate or initialize a lesson first.") as "start over".
 */
export async function api<T>(path: string, opts: ReqOpts = {}): Promise<T> {
  if (opts.session === false) return rawRequest<T>(path, opts, null);
  const sid = await ensureSession();
  try {
    return await rawRequest<T>(path, opts, sid);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      clearStoredSession();
      const fresh = await createSession();
      return rawRequest<T>(path, opts, fresh);
    }
    throw e;
  }
}

// ─── Endpoints ──────────────────────────────────────────────────────────────

export const backend = {
  health: () => api<{ status: string; mode: string }>("/health", { session: false }),
  config: () => api<BackendConfig>("/config", { session: false }),

  sessionInfo: () => api<SessionInfo>("/session/info"),
  deleteSession: async () => {
    const r = await api<{ status: string; session_id: string }>("/session", { method: "DELETE" });
    clearStoredSession();
    return r;
  },
  listSavedLessons: () => api<{ sessions: SavedSession[] }>("/user/sessions", { session: false }),
  claimSession: (sessionId: string) => api<{ status: string; session_id: string }>(sessionPath(sessionId, "/claim"), { method: "POST", session: false }),

  /** Adopt a saved session as the current one and load its lesson (or learn it needs regenerating). */
  resumeSession: async (sessionId: string): Promise<ResumeResult> => {
    const r = await api<ResumeResult>(sessionPath(sessionId, "/resume"), { method: "POST", session: false });
    // The backend adopts the row into memory with a fresh 24h TTL; make it ours.
    storeSession(sessionId, new Date(Date.now() + 24 * 3600 * 1000).toISOString());
    return r;
  },

  /** Kick off generation; returns the job to poll. */
  generate: (topic: string) => api<{ job_id: string; status: string; message: string }>("/generate", { method: "POST", body: { topic } }),
  job: (jobId: string, signal?: AbortSignal) => api<Job>(`/job/${encodeURIComponent(jobId)}`, { session: false, signal }),
  /** Rebuild the director from a manifest already on disk for this session. */
  init: () => api<{ status: string; total_frames: number; overview: LessonOverview }>("/init", { method: "POST" }),

  lesson: () => api<LessonOverview>("/lesson"),
  concepts: () => api<Record<string, number>>("/concepts"),
  currentFrame: () => api<FramePayload>("/frame/current"),
  nextFrame: () => api<FramePayload>("/frame/next", { method: "POST" }),
  prevFrame: () => api<FramePayload>("/frame/prev", { method: "POST" }),
  gotoFrame: (frameId: number) => api<FramePayload>(`/frame/${Math.max(0, Math.trunc(frameId))}`),
  jumpToConcept: (concept: string) => api<FramePayload>(`/jump/${encodeURIComponent(concept)}`, { method: "POST" }),

  explainCurrent: () => api<ExplainResult>("/explain/current", { method: "POST" }),
  ask: (question: string) => api<AskResult>("/ask", { method: "POST", body: { question } }),

};

/**
 * Poll a generation job until it settles. Progress milestones from the backend:
 * 15% storyboard · 45% render · 85% director · 100% complete. Typical wall time
 * is 30–90s (two Gemini calls + a Matplotlib render, with up to 3 self-repairs).
 */
export async function waitForJob(jobId: string, onProgress?: (job: Job) => void, opts: { intervalMs?: number; signal?: AbortSignal } = {}): Promise<Job> {
  const interval = opts.intervalMs ?? 2000;
  const { signal } = opts;
  const aborted = () => new DOMException("Aborted", "AbortError");
  for (;;) {
    if (signal?.aborted) throw aborted();
    const job = await backend.job(jobId, signal);
    if (signal?.aborted) throw aborted();
    onProgress?.(job);
    if (job.status === "completed" || job.status === "failed") return job;
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => { clearTimeout(t); reject(aborted()); };
      const t = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, interval);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

/** URL of a rendered frame PNG. `cacheKey` busts the browser cache after a rebuild. */
export function frameUrl(sessionId: string, imagePath: string, cacheKey?: number | string, token?: { exp: number; sig: string } | null) {
  const q = new URLSearchParams();
  if (cacheKey !== undefined) q.set("v", String(cacheKey));
  if (token) { q.set("exp", String(token.exp)); q.set("sig", token.sig); }
  const qs = q.toString();
  return `${API_BASE}/frames/${encodeURIComponent(sessionId)}/${encodeURIComponent(imagePath)}${qs ? `?${qs}` : ""}`;
}

/** ws(s):// URL for the text-based voice teacher. */
export function voiceSocketUrl(sessionId: string) {
  const u = new URL(API_BASE.replace(/\/$/, "") + "/voice/session");
  u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
  u.search = `?session_id=${encodeURIComponent(sessionId)}${authToken ? `&token=${encodeURIComponent(authToken)}` : ""}`;
  return u.toString();
}

/** Events the voice socket sends. */
export type VoiceEvent =
  | { type: "ready"; message?: string }
  | { type: "teacher_text"; text: string; frame?: FramePayload; frame_id?: number }
  | { type: "turn_complete" }
  | { type: "error"; message: string };

export function isFrame(f: LessonFrame | Record<string, never> | undefined | null): f is LessonFrame {
  return !!f && typeof (f as LessonFrame).id === "number";
}

export function describeApiError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 400) return "No lesson in this session yet — generate one first.";
    if (e.status === 401) return "Your session expired. A new one was started.";
    if (e.status === 404) return "Not found on the server.";
    if (e.status === 422) return "The topic can't be empty.";
    if (e.status >= 500) return "The teacher hit an error on the server. Try again or rephrase.";
    return e.message;
  }
  if (e instanceof Error && e.name === "AbortError") return "Cancelled.";
  if (e instanceof TypeError) return "Can't reach the DSA Runway backend. Check your connection (the free server may take ~30s to wake up).";
  return e instanceof Error ? e.message : String(e);
}
