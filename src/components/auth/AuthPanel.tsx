"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Wordmark from "@/components/layout/Wordmark";
import { ALLOWED_DOMAIN, useAuthActions, useSession } from "@/lib/auth";

const AFTER_AUTH = "/dashboard";

/** Shown on /login after the profile page signs someone out (it links here with ?signedout). */
function SignedOutNotice() {
  if (!useSearchParams().get("signedout")) return null;
  return <div role="status" className="au-ok">You have been signed out on this device.</div>;
}

/** The sign-in half of the auth card: one Google button, for Thapar accounts only. */
export default function AuthPanel() {
  const router = useRouter();
  const { status, error: denied } = useSession();
  const { signInWithGoogle, available } = useAuthActions();
  // false: the backend answered that sign-in is off. null: it has not answered yet (the free backend sleeps).
  const unavailable = available === false;
  const waking = available === null;

  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const message = failure ?? denied;

  // Someone who is already signed in has nothing to do here.
  useEffect(() => {
    if (status === "authenticated") router.replace(AFTER_AUTH);
  }, [status, router]);

  // Returning from Google with the back button restores this page from the bfcache, still "opening".
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setPending(false); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const handleGoogle = async () => {
    if (pending || unavailable) return;
    setFailure(null);
    setPending(true);
    const { error } = await signInWithGoogle(`${window.location.origin}${AFTER_AUTH}`);
    // On success the browser is already leaving for Google, so the button stays pending.
    if (error) {
      setFailure(error);
      setPending(false);
    }
  };

  return (
    <div className="au-panel">
      <Wordmark style={{ padding: "10px 0", alignSelf: "flex-start" }} />
      <h1 className="d au-title">Sign in</h1>
      <div className="au-slot">
        <div role="alert" className="au-err">{message}</div>
        {!message && (
          <>
            <p className="au-sub">Use your Thapar Google account to start learning DSA with your AI tutor.</p>
            <Suspense fallback={null}><SignedOutNotice /></Suspense>
            {unavailable && <div role="status" className="au-note">Sign-in is not available on this server right now.</div>}
            {waking && (
              <div role="status" className="au-wake">
                <span className="spin" aria-hidden="true" />
                Connecting to the sign-in service. It can take a minute to wake.
              </div>
            )}
          </>
        )}
      </div>

      <button type="button" className="go au-wide" onClick={() => void handleGoogle()} disabled={pending || unavailable} aria-busy={pending}>
        {pending
          ? <><span className="spin" aria-hidden="true" />Opening Google…</>
          : <><b className="au-g" aria-hidden="true">G</b>Continue with Google</>}
      </button>

      <p className="au-foot">
        Only <b>@{ALLOWED_DOMAIN}</b> accounts can sign in. Your account is created the first time you do.
      </p>
    </div>
  );
}
