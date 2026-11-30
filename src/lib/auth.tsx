"use client";

/**
 * Auth provider: Supabase, configured at runtime by the backend's public /config.
 *
 * - Supabase reachable + signed in → the real user; the access token goes out as
 *   `Authorization: Bearer` via setAuthToken, and on a fresh sign-in the current
 *   anonymous lesson session is claimed for the user.
 * - Supabase disabled, or no session → signed out ("unauthenticated", no user).
 *   Nobody is handed the demo identity by default: the public pages work signed
 *   out, and the personal ones (dashboard, profile) ask for a sign-in (AuthGate).
 * - Guest mode is a choice: "Continue as guest" (continueAsGuest) remembers it in
 *   this browser, and from then on no session → an "authenticated" demo user with
 *   isGuest = true (the backend treats everyone as a guest anyway). Signing out,
 *   or clearing guest data, forgets the choice.
 * - Backend slow or unreachable (asleep) → signed out (or guest, if chosen) after
 *   a short grace, with `available: null`; it keeps retrying with backoff, so a
 *   stored session or an OAuth return (`?code=`) is still picked up once the
 *   backend wakes.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { backend, clearStoredSession, getStoredSessionId, setAuthToken } from "@/lib/api";
import { getSupabase, lookupSupabase, withTimeout } from "@/lib/supabase";

export type AuthUser = { id: string; name: string; email: string };
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
export type AuthResult = { error: string | null };

type AuthState = {
  data: { user: AuthUser } | null;
  status: AuthStatus;
  isGuest: boolean;
  /** null while the backend config is loading or unreachable; false = sign-in not configured. */
  available: boolean | null;
};

const GUEST_ID = "guest-user";
const GUEST_EMAIL = "guest@dsarunway.com";
const CLAIM_KEY = "dsa-claimed-session";
/** Set once the visitor picks "Continue as guest"; without it, no session means signed out. */
const GUEST_KEY = "dsa-guest";
/** Fired on this window when the guest choice changes, so the provider re-reads it. */
const GUEST_CHANGED = "dsa:guest";
const DISPLAY_NAME_KEY = "user_display_name";
const RETRY_DELAYS_MS = [0, 4_000, 10_000, 20_000, 40_000];
const GUEST_GRACE_MS = 1_200;

function guestChosen() {
  try { return localStorage.getItem(GUEST_KEY) === "1"; } catch { return false; }
}

function guestUser(): AuthUser {
  let name = "";
  try { name = localStorage.getItem(DISPLAY_NAME_KEY) || ""; } catch {}
  return { id: GUEST_ID, name: name || "DSA Learner", email: GUEST_EMAIL };
}

function userFromSession(session: Session): AuthUser {
  const u = session.user;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const email = u.email ?? "";
  const metaName = [meta.full_name, meta.name].find(v => typeof v === "string" && v.trim()) as string | undefined;
  return { id: u.id, name: metaName || email.split("@")[0] || "DSA Learner", email };
}

/** Claim the current anonymous lesson session for this user, once per (user, session). Non-fatal. */
async function claimCurrentSession(userId: string) {
  const sid = getStoredSessionId();
  if (!sid) return;
  const key = `${userId}:${sid}`;
  try { if (sessionStorage.getItem(CLAIM_KEY) === key) return; } catch {}
  try {
    await backend.claimSession(sid);
    try { sessionStorage.setItem(CLAIM_KEY, key); } catch {}
  } catch (e) {
    console.warn("[Auth] Claim failed (non-fatal):", e);
  }
}

const INITIAL: AuthState = { data: null, status: "loading", isGuest: false, available: null };
const AuthContext = createContext<AuthState>(INITIAL);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(INITIAL);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let currentUserId: string | null = null;
    let lastAvailable: boolean | null = null;

    const apply = (session: Session | null, available: boolean | null) => {
      if (cancelled) return;
      lastAvailable = available;
      if (session) {
        const user = userFromSession(session);
        const fresh = currentUserId !== user.id;
        currentUserId = user.id;
        setAuthToken(session.access_token);
        setState({ data: { user }, status: "authenticated", isGuest: false, available: true });
        if (fresh) void claimCurrentSession(user.id);
      } else {
        currentUserId = null;
        setAuthToken(null);
        setState(guestChosen()
          ? { data: { user: guestUser() }, status: "authenticated", isGuest: true, available }
          : { data: null, status: "unauthenticated", isGuest: false, available });
      }
    };
    // "Continue as guest" or "Clear guest data" while nobody is signed in.
    const onGuestChange = () => { if (currentUserId === null) apply(null, lastAvailable); };
    window.addEventListener(GUEST_CHANGED, onGuestChange);

    const attach = async (client: SupabaseClient) => {
      let session: Session | null = null;
      try {
        session = (await withTimeout(client.auth.getSession(), 8_000)).data.session;
      } catch {
        session = null;
      }
      apply(session, true);
      const { data } = client.auth.onAuthStateChange((_event, s) => apply(s, true));
      unsubscribe = () => data.subscription.unsubscribe();
    };

    const attempt = async (n: number) => {
      // The free backend can take a long time to answer /config when it is asleep. Do not hold
      // every page on its loading state for that: after a short grace, carry on signed out
      // (available: null = still connecting) and upgrade if a session turns up.
      const grace = n === 0 ? setTimeout(() => apply(null, null), GUEST_GRACE_MS) : undefined;
      const res = await lookupSupabase();
      clearTimeout(grace);
      if (cancelled) return;
      if (res.state === "ready") return attach(res.client);
      if (res.state === "disabled") return apply(null, false);
      // unreachable: usable signed out right away, keep trying in the background
      apply(null, null);
      const delay = RETRY_DELAYS_MS[n + 1];
      if (delay !== undefined) retryTimer = setTimeout(() => void attempt(n + 1), delay);
      else apply(null, false);
    };
    void attempt(0);

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      window.removeEventListener(GUEST_CHANGED, onGuestChange);
      unsubscribe?.();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useSession() {
  return useContext(AuthContext);
}

// ─── Actions ────────────────────────────────────────────────────────────────

const UNAVAILABLE = "Sign-in isn't available right now — continue as guest or try again shortly.";

async function withClient(fn: (c: SupabaseClient) => Promise<AuthResult>): Promise<AuthResult> {
  const client = await getSupabase();
  if (!client) return { error: UNAVAILABLE };
  try {
    return await fn(client);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong. Please try again." };
  }
}

export function signInWithGoogle(redirectTo?: string): Promise<AuthResult> {
  return withClient(async c => {
    const { error } = await c.auth.signInWithOAuth({ provider: "google", options: redirectTo ? { redirectTo } : undefined });
    return { error: error?.message ?? null };
  });
}

export function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  return withClient(async c => {
    const { error } = await c.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  });
}

/** `needsConfirmation` is true when Supabase created the user but returned no session (email confirmation on). */
export async function signUpWithPassword(email: string, password: string, name: string): Promise<AuthResult & { needsConfirmation: boolean }> {
  let needsConfirmation = false;
  const res = await withClient(async c => {
    const { data, error } = await c.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) return { error: error.message };
    needsConfirmation = !data.session;
    return { error: null };
  });
  return { ...res, needsConfirmation };
}

export function resetPassword(email: string, opts?: { redirectTo?: string }): Promise<AuthResult> {
  return withClient(async c => {
    const { error } = await c.auth.resetPasswordForEmail(email, opts?.redirectTo ? { redirectTo: opts.redirectTo } : undefined);
    return { error: error?.message ?? null };
  });
}

/** Browse with the demo identity, kept in this browser only, until signed in or cleared. */
export function continueAsGuest() {
  try { localStorage.setItem(GUEST_KEY, "1"); } catch {}
  window.dispatchEvent(new Event(GUEST_CHANGED));
}

/**
 * Sign out of Supabase on this device and forget everything personal kept in
 * the browser (display name, the lesson session, the claim marker), so the next
 * person on a shared machine starts clean. Guests: just clears the local state.
 */
export async function signOut(): Promise<AuthResult> {
  const client = await getSupabase();
  if (client) {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) return { error: error.message };
  }
  setAuthToken(null);
  clearStoredSession();
  try { localStorage.removeItem(DISPLAY_NAME_KEY); } catch {}
  try { localStorage.removeItem(GUEST_KEY); } catch {}
  try { sessionStorage.removeItem(CLAIM_KEY); } catch {}
  window.dispatchEvent(new Event(GUEST_CHANGED));
  return { error: null };
}

export function useAuthActions() {
  const { isGuest, available } = useSession();
  const out = useCallback(() => signOut(), []);
  return useMemo(
    () => ({ signInWithGoogle, signInWithPassword, signUpWithPassword, resetPassword, continueAsGuest, signOut: out, isGuest, available }),
    [out, isGuest, available],
  );
}
