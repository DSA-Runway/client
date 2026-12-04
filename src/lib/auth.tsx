"use client";

/**
 * Auth provider: Google sign-in through Supabase, for @thapar.edu accounts only.
 * Supabase is configured at runtime by the backend's public /config.
 *
 * - Signed in with a Thapar Google account → the real user; the access token goes
 *   out as `Authorization: Bearer` via setAuthToken, and on a fresh sign-in the
 *   current anonymous lesson session is claimed for the user.
 * - Any other session (another domain, or an account that never went through
 *   Google) is dropped from this device and `error` says why. This check runs in
 *   the browser, so it is a courtesy, not the lock: Supabase and the backend have
 *   to refuse those accounts themselves.
 * - Supabase disabled, or no session → signed out ("unauthenticated", no user).
 *   The public pages work signed out; the personal ones (dashboard, profile) ask
 *   for a sign-in (AuthGate). There is no password sign-in and no guest mode.
 * - Backend slow or unreachable (asleep) → signed out after a short grace, with
 *   `available: null`; it keeps retrying with backoff, so a stored session or an
 *   OAuth return is still picked up once the backend wakes.
 */

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { backend, clearStoredSession, getStoredSessionId, setAuthToken } from "@/lib/api";
import { getSupabase, lookupSupabase, withTimeout } from "@/lib/supabase";

/** The only email domain that may sign in. */
export const ALLOWED_DOMAIN = "thapar.edu";

export type AuthUser = { id: string; name: string; email: string };
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
export type AuthResult = { error: string | null };

type AuthState = {
  data: { user: AuthUser } | null;
  status: AuthStatus;
  /** null while the backend config is loading or unreachable; false = sign-in not configured. */
  available: boolean | null;
  /** Why the last sign-in was turned away (wrong account, or Google came back with an error). */
  error: string | null;
};

const CLAIM_KEY = "dsa-claimed-session";
const DISPLAY_NAME_KEY = "user_display_name";
const RETRY_DELAYS_MS = [0, 4_000, 10_000, 20_000, 40_000];
const SIGNED_OUT_GRACE_MS = 1_200;

const WRONG_ACCOUNT = `Only @${ALLOWED_DOMAIN} Google accounts can sign in. Choose your Thapar account and try again.`;
const OAUTH_FAILED = `Google sign-in did not complete. Only @${ALLOWED_DOMAIN} accounts are accepted: choose your Thapar account and try again.`;

/** A Thapar address, on an account that has signed in through Google. */
function isAllowed(session: Session) {
  const { provider, providers } = session.user.app_metadata;
  const via: unknown[] = Array.isArray(providers) ? providers : [provider];
  return via.includes("google") && (session.user.email ?? "").toLowerCase().endsWith(`@${ALLOWED_DOMAIN}`);
}

/** Supabase sent the visitor back with an error instead of a session (for example, it refused the account). */
function oauthFailed() {
  return /[?&#]error(_description)?=/.test(window.location.search + window.location.hash);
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

const INITIAL: AuthState = { data: null, status: "loading", available: null, error: null };
const AuthContext = createContext<AuthState>(INITIAL);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(INITIAL);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let currentUserId: string | null = null;
    // Outlives the sign-out it causes, so the reason is still on screen afterwards.
    let denied: string | null = oauthFailed() ? OAUTH_FAILED : null;

    const apply = (session: Session | null, available: boolean | null) => {
      if (cancelled) return;
      if (session) {
        const user = userFromSession(session);
        const fresh = currentUserId !== user.id;
        currentUserId = user.id;
        denied = null;
        setAuthToken(session.access_token);
        setState({ data: { user }, status: "authenticated", available: true, error: null });
        if (fresh) void claimCurrentSession(user.id);
      } else {
        currentUserId = null;
        setAuthToken(null);
        setState({ data: null, status: "unauthenticated", available, error: denied });
      }
    };

    const attach = async (client: SupabaseClient) => {
      // A session that is not a Thapar Google account never becomes the user: its token
      // is not sent anywhere and it is removed from this device.
      const admit = (session: Session | null) => {
        if (session && !isAllowed(session)) {
          denied = WRONG_ACCOUNT;
          // Deferred: Supabase must not be called back from inside its own auth callback.
          setTimeout(() => { void client.auth.signOut({ scope: "local" }).catch(() => {}); }, 0);
          session = null;
        }
        apply(session, true);
      };
      let session: Session | null = null;
      try {
        session = (await withTimeout(client.auth.getSession(), 8_000)).data.session;
      } catch {
        session = null;
      }
      admit(session);
      const { data } = client.auth.onAuthStateChange((_event, s) => admit(s));
      unsubscribe = () => data.subscription.unsubscribe();
    };

    const attempt = async (n: number) => {
      // The free backend can take a long time to answer /config when it is asleep. Do not hold
      // every page on its loading state for that: after a short grace, carry on signed out
      // (available: null = still connecting) and upgrade if a session turns up.
      const grace = n === 0 ? setTimeout(() => apply(null, null), SIGNED_OUT_GRACE_MS) : undefined;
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
      unsubscribe?.();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useSession() {
  return useContext(AuthContext);
}

// ─── Actions ────────────────────────────────────────────────────────────────

const UNAVAILABLE = "Sign-in isn't available right now. Try again shortly.";

/** The one way in. A first sign-in creates the account, so this is sign-up too. */
export async function signInWithGoogle(redirectTo?: string): Promise<AuthResult> {
  const client = await getSupabase();
  if (!client) return { error: UNAVAILABLE };
  try {
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      // `hd` asks Google to offer Thapar accounts only. It is a hint, not the rule: see isAllowed.
      options: { redirectTo, queryParams: { hd: ALLOWED_DOMAIN } },
    });
    return { error: error?.message ?? null };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong. Please try again." };
  }
}

/**
 * Sign out of Supabase on this device and forget everything personal kept in
 * the browser (display name, the lesson session, the claim marker), so the next
 * person on a shared machine starts clean.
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
  try { sessionStorage.removeItem(CLAIM_KEY); } catch {}
  return { error: null };
}

export function useAuthActions() {
  const { available } = useSession();
  return useMemo(() => ({ signInWithGoogle, signOut, available }), [available]);
}
