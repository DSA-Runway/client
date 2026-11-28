"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageShell, { type Blob } from "@/components/layout/PageShell";
import { useTheme } from "@/context/ThemeContext";
import { useAuthActions } from "@/lib/fakeAuth";
import "./auth.css";

export type AuthMode = "login" | "signup" | "forgot";

const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19";
const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";

const BLOBS: Blob[] = [
  { color: "#6d4dff", size: 640, opacity: 0.3, style: { left: "50%", top: -360, marginLeft: -320 } },
];

const COPY = {
  login: {
    label: "YOUR DSA JOURNEY", head: "Master\nEvery\nAlgorithm",
    quote: "AI-powered tutoring for Data Structures & Algorithms. Visualize, practice, and conquer every topic at your own pace.",
    title: "Welcome Back", sub: "Sign in to continue your DSA learning journey", cta: "Sign In", busy: "Signing in…",
  },
  signup: {
    label: "JOIN THE PLATFORM", head: "Start Your\nDSA\nJourney",
    quote: "Join learners mastering Data Structures & Algorithms with AI-powered guidance tailored to your pace.",
    title: "Create Account", sub: "Sign up to start learning DSA with your AI tutor", cta: "Create Account", busy: "Creating account…",
  },
  forgot: {
    label: "PASSWORD RESET", head: "Regain\nYour\nAccess",
    quote: "Don't worry — it happens. Enter your email and we'll send a secure link to reset your password.",
    title: "Forgot Password?", sub: "Enter your registered email and we'll send you a reset link", cta: "Send Reset Link", busy: "Sending…",
  },
} as const;

const LABEL: React.CSSProperties = { fontSize: 13, fontWeight: 600 };
const LIGHTS =
  "radial-gradient(circle at 50% 8px,#7fe3ff 0 6px,transparent 7px) 0 0/16px 70px";
const RUNWAY_MASK = "linear-gradient(to top,#000 30%,transparent 95%)";

/** One auth card for /login, /signup and /forgot-password; switching modes navigates between the routes. */
export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();
  const { signInWithGoogle, signInWithPassword, signUpWithPassword, resetPassword, available } = useAuthActions();
  const unavailable = available === false;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState("");

  const isLogin = mode === "login";
  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";
  const c = COPY[mode];
  const pwType = showPassword ? "text" : "password";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (unavailable) return;
    if (!email) return setError("Enter your email to continue.");

    if (isForgot) {
      setIsLoading(true);
      try {
        const { error: err } = await resetPassword(email, { redirectTo: `${window.location.origin}/login` });
        if (err) setError(err);
        else setSent(true);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (isSignup) {
      if (password.length < 8) return setError("Password must be at least 8 characters.");
      if (password !== confirmPassword) return setError("Passwords do not match.");
    }
    if (isLogin && !password) return setError("Invalid email or password. Please try again.");

    setIsLoading(true);
    try {
      if (isSignup) {
        // Save name to localStorage so profile/navbar can use it
        try { localStorage.setItem("user_display_name", fullName); } catch {}
        const res = await signUpWithPassword(email, password, fullName);
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) setNotice("Check your inbox to confirm your email, then sign in.");
        else router.push("/dashboard");
      } else {
        const { error: err } = await signInWithPassword(email, password);
        if (err) setError(err);
        else router.push("/dashboard");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const showSent = isForgot && sent;

  return (
    <PageShell blobs={BLOBS} navbar={false} className="pg-auth">
      <div style={{ position: "absolute", right: 24, top: 20, zIndex: 5 }}>
        <button
          onClick={toggleTheme}
          aria-label="Switch between dark and light theme"
          title="Switch theme"
          style={{ width: 40, height: 40, flex: "none", borderRadius: "50%", border: "1px solid var(--bd2)", background: "transparent", color: "var(--tx)", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={isDark ? SUN : MOON} />
          </svg>
        </button>
      </div>

      <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "72px 16px 40px", position: "relative" }}>
        <div className="card rise" style={{ width: "100%", maxWidth: 1040, display: "flex", flexWrap: "wrap", overflow: "hidden", boxShadow: "0 50px 120px -40px rgba(0,0,0,.6)" }}>
          {/* Left panel */}
          <div data-theme="dark" style={{ flex: "1 1 420px", minHeight: 420, position: "relative", overflow: "hidden", background: "radial-gradient(120% 80% at 50% 0%,#2a1f6b,#05070f 70%)", padding: 36, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div aria-hidden="true" style={{ position: "absolute", inset: "auto 0 0 0", height: "60%", perspective: 420, overflow: "hidden" }}>
              <div style={{ position: "absolute", left: "50%", bottom: 0, width: 700, height: 700, marginLeft: -350, transform: "rotateX(72deg)", transformOrigin: "50% 100%", overflow: "hidden", WebkitMaskImage: RUNWAY_MASK, maskImage: RUNWAY_MASK }}>
                <div className="strip" style={{ left: "50%", width: 12, marginLeft: -6, background: "repeating-linear-gradient(to bottom,#f59e0b 0 70px,transparent 70px 140px)", boxShadow: "0 0 30px #f59e0b" }} />
                <div className="strip" style={{ left: 70, width: 16, background: LIGHTS }} />
                <div className="strip" style={{ right: 70, width: 16, background: LIGHTS }} />
              </div>
            </div>
            <div className="eyebrow" style={{ position: "relative", display: "flex", alignItems: "center", gap: 12 }}>
              {c.label}
              <span style={{ flex: 1, height: 1, background: "var(--bd2)" }} />
            </div>
            <div style={{ position: "relative" }}>
              <h2 className="h" style={{ fontSize: "clamp(40px,4.4vw,60px)", fontWeight: 300, lineHeight: 1.02, whiteSpace: "pre-line" }}>{c.head}</h2>
              <p style={{ margin: "16px 0 0", color: "var(--mut2)", maxWidth: "40ch" }}>{c.quote}</p>
            </div>
          </div>

          {/* Form panel */}
          <form
            noValidate
            onSubmit={handleSubmit}
            style={{ flex: "1 1 400px", padding: "clamp(24px,4vw,48px)", display: "flex", flexDirection: "column", gap: 14, justifyContent: "center" }}
          >
            <Link href="/" className="serif" style={{ fontWeight: 700, fontSize: 17, color: "var(--tx)", padding: "12px 0", alignSelf: "flex-start" }}>
              DSA<span style={{ color: "#f59e0b" }}>Runway</span>
            </Link>
            <h1 className="h" style={{ fontSize: 34, fontWeight: 700 }}>{showSent ? "Check Your Email" : c.title}</h1>
            {!showSent && <p className="mut" style={{ margin: "-8px 0 4px" }}>{c.sub}</p>}

            {unavailable && (
              <div role="status" style={{ padding: "12px 14px", borderRadius: 10, background: "var(--tgold)", border: "1px solid var(--bgold)", fontSize: 14, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
                <span>Sign-in isn&apos;t configured on this server — continue as guest</span>
                <button type="button" className="btn" onClick={() => router.push("/dashboard")} style={{ minHeight: 38, padding: "0 16px" }}>Continue as guest</button>
              </div>
            )}

            {notice && (
              <div role="status" style={{ padding: "10px 14px", borderRadius: 10, background: "var(--tgr)", border: "1px solid var(--gr)", color: "var(--gr)", fontSize: 14 }}>
                {notice}
              </div>
            )}

            {error && (
              <div role="alert" style={{ padding: "10px 14px", borderRadius: 10, background: "var(--tpk)", border: "1px solid var(--rd)", color: "var(--rd)", fontSize: 14 }}>
                {error}
              </div>
            )}

            {showSent ? (
              <>
                <p style={{ margin: 0 }}>
                  We sent a password reset link to <b>{email}</b>. Check your inbox and click the link to reset your password.
                </p>
                <p className="mut" style={{ margin: 0 }}>
                  Didn&apos;t receive it?{" "}
                  <button type="button" className="lnk" style={{ padding: 0 }} onClick={() => { setSent(false); setError(""); }}>
                    Resend
                  </button>
                </p>
              </>
            ) : (
              <fieldset disabled={unavailable} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: 14, opacity: unavailable ? 0.55 : 1 }}>
                {isSignup && (
                  <div>
                    <label htmlFor="au-name" style={LABEL}>Full Name</label>
                    <input id="au-name" className="inp" autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Enter your full name" style={{ marginTop: 6 }} />
                  </div>
                )}

                <div>
                  <label htmlFor="au-email" style={LABEL}>Email</label>
                  <input
                    id="au-email" className="inp" type="email" autoComplete="email" value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder={isForgot ? "Enter your registered email" : "Enter your email"}
                    style={{ marginTop: 6 }}
                  />
                </div>

                {!isForgot && (
                  <div>
                    <label htmlFor="au-pw" style={LABEL}>Password</label>
                    <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                      <input
                        id="au-pw" className="inp" type={pwType} value={password}
                        autoComplete={isSignup ? "new-password" : "current-password"}
                        onChange={e => setPassword(e.target.value)}
                        placeholder={isSignup ? "At least 8 characters" : "Enter your password"}
                      />
                      <button type="button" className="ghost" onClick={() => setShowPassword(s => !s)} aria-label="Show or hide password" aria-pressed={showPassword} style={{ padding: "0 14px" }}>
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                )}

                {isSignup && (
                  <div>
                    <label htmlFor="au-pw2" style={LABEL}>Confirm Password</label>
                    <input id="au-pw2" className="inp" type={pwType} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Repeat your password" style={{ marginTop: 6 }} />
                  </div>
                )}

                {isLogin && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14 }}>
                    <label htmlFor="au-rem" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44 }}>
                      <input id="au-rem" type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#f59e0b" }} />
                      Remember me
                    </label>
                    <Link href="/forgot-password" style={{ fontWeight: 600, padding: "12px 0" }}>Forgot Password</Link>
                  </div>
                )}

                <button type="submit" className="btn" disabled={isLoading} style={{ width: "100%" }}>
                  {isLoading ? c.busy : c.cta}
                </button>

                {!isForgot && (
                  <button type="button" className="ghost" onClick={async () => {
                    setError("");
                    const { error: err } = await signInWithGoogle(`${window.location.origin}/dashboard`);
                    if (err) setError(err);
                  }} style={{ width: "100%" }}>
                    <b aria-hidden="true" style={{ fontSize: 17, color: "#4285F4" }}>G</b>
                    {isSignup ? "Sign Up with Google" : "Sign In with Google"}
                  </button>
                )}
              </fieldset>
            )}

            <p className="mut" style={{ margin: "6px 0 0", fontSize: 14, textAlign: "center" }}>
              {isLogin && <>Don&apos;t have an account? <Link href="/signup" style={{ fontWeight: 700, padding: "12px 4px" }}>Sign Up</Link></>}
              {isSignup && <>Already have an account? <Link href="/login" style={{ fontWeight: 700, padding: "12px 4px" }}>Sign In</Link></>}
              {isForgot && <Link href="/login" style={{ fontWeight: 700, padding: "12px 4px" }}>← Back to Sign In</Link>}
            </p>
          </form>
        </div>
      </main>
    </PageShell>
  );
}
