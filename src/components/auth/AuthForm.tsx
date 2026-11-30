"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Wordmark from "@/components/layout/Wordmark";
import { useAuthActions, useSession } from "@/lib/auth";

export type AuthMode = "login" | "signup" | "forgot";

type FieldId = "au-name" | "au-email" | "au-pw" | "au-pw2";
/** `fields` are the inputs the message is about (first one gets focus); empty for a server-side failure. */
type Failure = { message: string; fields: FieldId[] };
type Done = "reset" | "confirm";

const ERR_ID = "au-err";
const AFTER_AUTH = "/dashboard";
const DISPLAY_NAME_KEY = "user_display_name";

const COPY: Record<AuthMode, { title: string; sub: string; cta: string; busy: string }> = {
  login: { title: "Welcome back", sub: "Sign in to continue your DSA learning journey", cta: "Sign in", busy: "Signing in…" },
  signup: { title: "Create account", sub: "Sign up to start learning DSA with your AI tutor", cta: "Create account", busy: "Creating account…" },
  forgot: { title: "Forgot password?", sub: "Enter your registered email and we'll send you a reset link", cta: "Send reset link", busy: "Sending…" },
};

/** Shown on /login after the profile page signs someone out (it links here with ?signedout). */
function SignedOutNotice() {
  const flag = useSearchParams().get("signedout");
  if (!flag) return null;
  return (
    <div role="status" className="au-ok">
      {flag === "guest" ? "Guest data was cleared from this browser." : "You have been signed out on this device."}
    </div>
  );
}

/** The form half of the auth card: sign in, sign up, request a reset link, and their "check your email" states. */
export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const { status } = useSession();
  const { signInWithGoogle, signInWithPassword, signUpWithPassword, resetPassword, continueAsGuest, isGuest, available } = useAuthActions();
  // false: the backend answered that sign-in is off. null: it has not answered yet (the free backend sleeps).
  const unavailable = available === false;
  const waking = available === null;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState<"submit" | "google" | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const alertRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const backToForm = useRef(false);

  const isLogin = mode === "login";
  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";
  const copy = COPY[mode];
  const pwType = showPassword ? "text" : "password";

  // Someone who is already signed in has nothing to do here.
  useEffect(() => {
    if (status === "authenticated" && !isGuest) router.replace(AFTER_AUTH);
  }, [status, isGuest, router]);

  // On failure, go to the first field at fault, or to the message itself when no field is.
  useEffect(() => {
    if (!failure) return;
    const target = failure.fields.length ? document.getElementById(failure.fields[0]) : alertRef.current;
    target?.focus();
  }, [failure]);

  // The form is replaced by a confirmation (and back, on "Resend"): keep focus on what replaced it.
  useEffect(() => {
    if (done) titleRef.current?.focus();
    else if (backToForm.current) {
      backToForm.current = false;
      document.getElementById("au-email")?.focus();
    }
  }, [done]);

  // Returning from Google with the back button restores this page from the bfcache, still "opening".
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setPending(null); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const edit = (id: FieldId, set: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    if (failure?.fields.includes(id)) setFailure(null);
  };
  const flagged = (id: FieldId) =>
    failure?.fields.includes(id) ? { "aria-invalid": true, "aria-describedby": ERR_ID } : {};

  const validate = (emailInput: Element | RadioNodeList | null): Failure | null => {
    if (isSignup && !name.trim()) return { message: "Enter your full name.", fields: ["au-name"] };
    if (!email.trim()) return { message: "Enter your email to continue.", fields: ["au-email"] };
    if (emailInput instanceof HTMLInputElement && emailInput.validity.typeMismatch) {
      return { message: "Enter a valid email, like name@example.com.", fields: ["au-email"] };
    }
    if (isLogin && !password) return { message: "Enter your password.", fields: ["au-pw"] };
    if (isSignup && password.length < 8) return { message: "Password must be at least 8 characters.", fields: ["au-pw"] };
    if (isSignup && password !== confirm) return { message: "Passwords do not match.", fields: ["au-pw2", "au-pw"] };
    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending || unavailable) return;
    const invalid = validate(e.currentTarget.elements.namedItem("email"));
    if (invalid) return setFailure(invalid);

    setFailure(null);
    setPending("submit");
    const address = email.trim();
    let error: string | null;
    let next: Done | "go";
    if (isForgot) {
      ({ error } = await resetPassword(address, { redirectTo: `${window.location.origin}/login` }));
      next = "reset";
    } else if (isSignup) {
      const fullName = name.trim();
      const res = await signUpWithPassword(address, password, fullName);
      error = res.error;
      next = res.needsConfirmation ? "confirm" : "go";
      // Only once the account exists: the navbar and profile read this name.
      if (!error) try { localStorage.setItem(DISPLAY_NAME_KEY, fullName); } catch {}
    } else {
      ({ error } = await signInWithPassword(address, password));
      next = "go";
    }

    if (error) {
      setFailure({ message: error, fields: [] });
      setPending(null);
    } else if (next === "go") {
      // Stays pending until the dashboard replaces this screen (replace: /login is no use in the history).
      router.replace(AFTER_AUTH);
    } else {
      setDone(next);
      setPending(null);
    }
  };

  const handleGoogle = async () => {
    if (pending) return;
    setFailure(null);
    setPending("google");
    const { error } = await signInWithGoogle(`${window.location.origin}${AFTER_AUTH}`);
    // On success the browser is already leaving for Google, so the button stays pending.
    if (error) {
      setFailure({ message: error, fields: [] });
      setPending(null);
    }
  };

  return (
    <div className="au-panel">
      <Wordmark style={{ padding: "10px 0", alignSelf: "flex-start" }} />
      <h1 id="au-title" ref={titleRef} tabIndex={-1} className="d au-title">{done ? "Check your email" : copy.title}</h1>
      {!done && (
        <div className="au-slot">
          <div id={ERR_ID} ref={alertRef} role="alert" tabIndex={-1} className="au-err">{failure?.message}</div>
          {!failure && (
            <>
              <p className="au-sub">{copy.sub}</p>
              {isLogin && <Suspense fallback={null}><SignedOutNotice /></Suspense>}
              {unavailable && (
                <div role="status" className="au-note">
                  <span>Sign-in is not available on this server right now. Everything still works as a guest.</span>
                  <Link href={AFTER_AUTH} className="alt sm" onClick={continueAsGuest}>Continue as guest</Link>
                </div>
              )}
              {waking && (
                <div role="status" className="au-wake">
                  <span className="spin" aria-hidden="true" />
                  Connecting to the sign-in service. It can take a minute to wake.
                </div>
              )}
            </>
          )}
        </div>
      )}

      {done === "reset" && (
        <div className="au-done">
          <p>We sent a password reset link to <b>{email.trim()}</b>. Check your inbox and click the link to reset your password.</p>
          <p className="mut">
            Didn&apos;t receive it?{" "}
            <button type="button" className="au-link" onClick={() => { backToForm.current = true; setDone(null); }}>Resend</button>
          </p>
        </div>
      )}

      {done === "confirm" && (
        <div className="au-done">
          <p>We sent a confirmation link to <b>{email.trim()}</b>. Open it to confirm your account, then sign in.</p>
          <Link href="/login" className="go au-wide">Go to sign in <span aria-hidden="true">→</span></Link>
        </div>
      )}

      {!done && (
        <form className="au-form" noValidate onSubmit={handleSubmit} aria-labelledby="au-title">
          <fieldset className="au-fields" disabled={unavailable}>
            {isSignup && (
              <div className="au-field">
                <label htmlFor="au-name" className="lab">Full name</label>
                <input
                  id="au-name" name="name" className="inp" type="text" autoComplete="name" required maxLength={80}
                  value={name} onChange={edit("au-name", setName)} placeholder="Enter your full name" {...flagged("au-name")}
                />
              </div>
            )}

            <div className="au-field">
              <label htmlFor="au-email" className="lab">Email</label>
              <input
                id="au-email" name="email" className="inp" type="email" autoComplete="email" required
                autoCapitalize="none" spellCheck={false}
                value={email} onChange={edit("au-email", setEmail)}
                placeholder={isForgot ? "Enter your registered email" : "Enter your email"} {...flagged("au-email")}
              />
            </div>

            {!isForgot && (
              <div className="au-field">
                <label htmlFor="au-pw" className="lab">Password</label>
                <div className="au-pw">
                  <input
                    id="au-pw" name="password" className="inp" type={pwType} required minLength={isSignup ? 8 : undefined}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    value={password} onChange={edit("au-pw", setPassword)}
                    placeholder={isSignup ? "At least 8 characters" : "Enter your password"} {...flagged("au-pw")}
                  />
                  <button
                    type="button" className="alt au-eye" onClick={() => setShowPassword(s => !s)}
                    aria-label="Show password" aria-pressed={showPassword} aria-controls={isSignup ? "au-pw au-pw2" : "au-pw"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
            )}

            {isSignup && (
              <div className="au-field">
                <label htmlFor="au-pw2" className="lab">Confirm password</label>
                <input
                  id="au-pw2" name="confirm-password" className="inp" type={pwType} required autoComplete="new-password"
                  value={confirm} onChange={edit("au-pw2", setConfirm)} placeholder="Repeat your password" {...flagged("au-pw2")}
                />
              </div>
            )}

            {isLogin && (
              <div className="au-row">
                <span className="mut">You stay signed in on this device.</span>
                <Link href="/forgot-password" className="au-link">Forgot password</Link>
              </div>
            )}

            <button type="submit" className="go au-wide" disabled={pending !== null} aria-busy={pending === "submit"}>
              {pending === "submit"
                ? <><span className="spin" aria-hidden="true" />{copy.busy}</>
                : <>{copy.cta} <span aria-hidden="true">→</span></>}
            </button>

            {!isForgot && (
              <button type="button" className="alt au-wide" onClick={() => void handleGoogle()} disabled={pending !== null} aria-busy={pending === "google"}>
                {pending === "google"
                  ? <><span className="spin" aria-hidden="true" />Opening Google…</>
                  : <><b className="au-g" aria-hidden="true">G</b>{isSignup ? "Sign up with Google" : "Sign in with Google"}</>}
              </button>
            )}
          </fieldset>
        </form>
      )}

      {done !== "confirm" && (
        <p className="au-foot">
          {isLogin && <>Don&apos;t have an account? <Link href="/signup">Sign up</Link></>}
          {isSignup && <>Already have an account? <Link href="/login">Sign in</Link></>}
          {isForgot && <Link href="/login"><span aria-hidden="true">← </span>Back to sign in</Link>}
          {/* Guest mode is opt-in: this is where a visitor chooses it. When sign-in is off, the notice above already offers it. */}
          {!isForgot && !unavailable && <span>or <Link href={AFTER_AUTH} onClick={continueAsGuest}>continue as guest</Link></span>}
        </p>
      )}
    </div>
  );
}
