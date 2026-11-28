"use client";

/**
 * Auth provider (Supabase, configured by the backend's /config).
 * File name kept for compatibility: pages import useSession/signOut/signIn from here.
 *
 * - Supabase available + signed in → the real user; the access token is sent as
 *   `Authorization: Bearer` via setAuthToken, and on a fresh sign-in the current
 *   anonymous lesson session is claimed.
 * - Otherwise → guest: an "authenticated" demo user with isGuest = true, so every
 *   page keeps working (the backend treats everyone as a guest anyway).
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { backend, getStoredSessionId, setAuthToken } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";

export type AuthUser = { id: string; name: string; email: string };
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
export type AuthResult = { error: string | null };

type AuthState = {
  data: { user: AuthUser } | null;
  status: AuthStatus;
  isGuest: boolean;
  /** null while the backend config is still loading. */
  available: boolean | null;
};

const GUEST_ID = "guest-user";
const GUEST_EMAIL = "guest@dsarunway.com";
const CLAIM_KEY = "dsa-claimed-session";

function guestUser(): AuthUser {
  let name = "";
  try { name = localStorage.getItem("user_display_name") || ""; } catch {}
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

export function FakeAuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(INITIAL);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let currentUserId: string | null = null;

    const apply = (session: Session | null, available: boolean) => {
      if (cancelled) return;
      if (session) {
        const user = userFromSession(session);
        const fresh = currentUserId !== user.id;
        currentUserId = user.id;
        setAuthToken(session.access_token);
        setState({ data: { user }, status: "authenticated", isGuest: false, available });
        if (fresh) void claimCurrentSession(user.id);
      } else {
        currentUserId = null;
        setAuthToken(null);
        setState({ data: { user: guestUser() }, status: "authenticated", isGuest: true, available });
      }
    };

    (async () => {
      const client = await getSupabase();
      if (cancelled) return;
      if (!client) return apply(null, false);
      let session: Session | null = null;
      try {
        const res = await Promise.race([
          client.auth.getSession(),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000)),
        ]);
        session = res.data.session;
      } catch {
        session = null;
      }
      apply(session, true);
      const { data } = client.auth.onAuthStateChange((_event, s) => apply(s, true));
      unsubscribe = () => data.subscription.unsubscribe();
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useSession() {
  return useContext(AuthContext);
}

// ─── Actions ────────────────────────────────────────────────────────────────

const UNAVAILABLE = "Sign-in isn't configured on this server — continue as guest.";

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

/** Sign out of Supabase (no-op for guests). The provider falls back to guest mode. */
export async function signOut(): Promise<void> {
  setAuthToken(null);
  const client = await getSupabase();
  if (client) {
    try { await client.auth.signOut(); } catch {}
  }
}

/** Back-compat shim for the old next-auth style call: signIn("google", { callbackUrl }). */
export async function signIn(provider?: string, opts?: Record<string, unknown>): Promise<AuthResult> {
  if (provider === "google") {
    const cb = typeof opts?.callbackUrl === "string" ? opts.callbackUrl : "/dashboard";
    const redirectTo = typeof window !== "undefined" ? new URL(cb, window.location.origin).toString() : undefined;
    return signInWithGoogle(redirectTo);
  }
  return { error: null };
}

export function useAuthActions() {
  const { isGuest, available } = useSession();
  const out = useCallback(() => signOut(), []);
  return useMemo(
    () => ({ signInWithGoogle, signInWithPassword, signUpWithPassword, resetPassword, signOut: out, isGuest, available }),
    [out, isGuest, available],
  );
}
