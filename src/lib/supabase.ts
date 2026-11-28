"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { backend } from "@/lib/api";

const CONFIG_TIMEOUT_MS = 12_000;

export type SupabaseLookup =
  | { client: SupabaseClient; state: "ready" }
  /** The backend answered: sign-in is not configured. Cached; never retried. */
  | { client: null; state: "disabled" }
  /** The backend did not answer (asleep, offline). Not cached; the next call retries. */
  | { client: null; state: "unreachable" };

let cached: Promise<SupabaseLookup> | null = null;

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

/**
 * The single browser Supabase client, built from the backend's public `/config`
 * (anon key only — never a service key). "disabled" is final; "unreachable" is
 * transient and callers may retry (the free backend sleeps when idle).
 */
export function lookupSupabase(): Promise<SupabaseLookup> {
  if (typeof window === "undefined") return Promise.resolve({ client: null, state: "disabled" });
  if (!cached) {
    cached = withTimeout(backend.config(), CONFIG_TIMEOUT_MS)
      .then<SupabaseLookup>(cfg => {
        if (!cfg?.auth_enabled || !cfg.supabase_url || !cfg.supabase_anon_key) return { client: null, state: "disabled" };
        const client = createClient(cfg.supabase_url, cfg.supabase_anon_key, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        });
        return { client, state: "ready" };
      })
      .catch<SupabaseLookup>(() => {
        cached = null; // transient: let the next call retry
        return { client: null, state: "unreachable" };
      });
  }
  return cached;
}

/** Convenience: the client or null (disabled or unreachable). */
export async function getSupabase(): Promise<SupabaseClient | null> {
  return (await lookupSupabase()).client;
}
