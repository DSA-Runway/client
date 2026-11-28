"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { backend } from "@/lib/api";

const CONFIG_TIMEOUT_MS = 5000;

let clientPromise: Promise<SupabaseClient | null> | null = null;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

/**
 * The single browser Supabase client, built from the backend's public `/config`
 * (anon key only). Resolves to null when auth is disabled, the config is
 * incomplete, or the backend doesn't answer within 5s — callers fall back to guest mode.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = withTimeout(backend.config(), CONFIG_TIMEOUT_MS)
      .then(cfg => {
        if (!cfg?.auth_enabled || !cfg.supabase_url || !cfg.supabase_anon_key) return null;
        return createClient(cfg.supabase_url, cfg.supabase_anon_key, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        });
      })
      .catch(() => {
        // Let a later call retry (e.g. after a cold-started backend wakes up).
        clientPromise = null;
        return null;
      });
  }
  return clientPromise;
}
