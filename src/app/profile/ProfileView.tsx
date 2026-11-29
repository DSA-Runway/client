"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { initialsOf } from "@/components/layout/Navbar";
import { useTheme } from "@/context/ThemeContext";
import { useAuthActions, useSession } from "@/lib/auth";
import { loadDsr, REWARD_TIERS } from "@/lib/dsr";
import { useProfileName } from "@/lib/useProfileName";

const delay = (s: number): React.CSSProperties => ({ animationDelay: `${s}s` });

// DSR points live in localStorage (lib/dsr): read after hydration, follow other tabs.
function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}
const readPoints = () => loadDsr().points;
const noPoints = () => null;

export default function ProfileView() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { signOut, isGuest, available } = useAuthActions();
  const { name: profileName, updateName } = useProfileName();
  const { isDark, toggleTheme } = useTheme();
  const points = useSyncExternalStore<number | null>(subscribeStorage, readPoints, noPoints);

  const user = session?.user;
  const shown = profileName || user?.name || "DSA Learner";

  /* ── Display name ── */
  // What was typed, and for whom. While it is for the current user, auth and profile
  // refreshes must not overwrite it; a different user re-seeds the field.
  const userKey = user?.id ?? "";
  const [draft, setDraft] = useState<{ user: string; value: string } | null>(null);
  const nameValue = draft?.user === userKey ? draft.value : profileName || user?.name || "";
  const [nameMissing, setNameMissing] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => clearTimeout(savedTimer.current), []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const next = nameValue.trim();
    if (!next) {
      setNameMissing(true);
      setSaved(false);
      nameRef.current?.focus();
      return;
    }
    updateName(next);
    setDraft({ user: userKey, value: next });
    setNameMissing(false);
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 2500);
  };

  /* ── Sign out (guests: forget what this browser kept) ── */
  // Remembers who pressed the button, so the page does not flip to its guest
  // layout in the moment between the session ending and the login screen arriving.
  const [leaving, setLeaving] = useState<"guest" | "member" | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const guestView = leaving ? leaving === "guest" : isGuest;

  const handleSignOut = async () => {
    if (leaving) return;
    const wasGuest = isGuest;
    setLeaving(wasGuest ? "guest" : "member");
    setSignOutError(null);
    const { error } = await signOut(); // also clears the stored display name and lesson session
    if (error) {
      setSignOutError(error);
      setLeaving(null);
      return;
    }
    // The login screen says what happened. A guest has no session whose end the app
    // would notice, so this one is a full page load: it drops the name still held in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the reload is the point
    if (wasGuest) window.location.assign("/login?signedout=guest");
    else router.push("/login?signedout=1");
  };

  if (status === "loading") {
    return (
      <div className="pf-stack" role="status" aria-busy="true" aria-label="Loading profile">
        <div className="skel" style={{ height: 126, borderRadius: 18 }} />
        <div className="skel" style={{ height: 372, borderRadius: 18 }} />
        <div className="skel" style={{ height: 132, borderRadius: 18 }} />
      </div>
    );
  }

  const nextTier = points === null ? undefined : REWARD_TIERS.find(t => t.at > points);

  return (
    <div className="pf-stack">
      <section className="tar in pf-id" data-theme="dark" aria-label="Your profile" style={delay(0.08)}>
        <div className="d pf-avatar" aria-hidden="true">{initialsOf(shown)}</div>
        <div className="pf-who">
          <div className="d pf-name">{shown}</div>
          <div className="m mut pf-mail">{guestView ? "Guest, kept in this browser only" : user?.email}</div>
        </div>
        <span className="sign">{guestView ? "Guest" : "DSARunway member"}</span>
      </section>

      <form className="box in pf-card" onSubmit={handleSave} noValidate aria-labelledby="pf-edit" style={delay(0.16)}>
        <h2 id="pf-edit" className="lab pf-h">Edit info</h2>
        <div>
          <label htmlFor="pf-name" className="pf-label">Display name</label>
          <input
            ref={nameRef} id="pf-name" name="name" className="inp" type="text" autoComplete="name" required maxLength={60}
            placeholder="Your name" value={nameValue}
            onChange={e => { setDraft({ user: userKey, value: e.target.value }); setNameMissing(false); }}
            aria-invalid={nameMissing || undefined} aria-describedby="pf-name-help pf-save-status"
          />
          <div id="pf-name-help" className="pf-help">This name appears on your dashboard and navbar. It is saved in this browser.</div>
        </div>
        {!guestView && (
          <div>
            <label htmlFor="pf-email" className="pf-label">Email</label>
            <input id="pf-email" name="email" className="inp pf-locked" type="email" value={user?.email ?? ""} readOnly aria-describedby="pf-email-help" />
            <div id="pf-email-help" className="pf-help">Email is managed by your sign-in provider and cannot be changed here.</div>
          </div>
        )}
        <div className="pf-save">
          <button type="submit" className={saved ? "go pf-saved" : "go"}>
            {saved ? (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Saved
              </>
            ) : "Save changes"}
          </button>
          {/* One reserved line for the outcome, so neither message moves the form */}
          <span id="pf-save-status" role="status" className={nameMissing ? "pf-status pf-bad" : "pf-status"}>
            {nameMissing ? "Enter a display name." : saved ? "Display name updated." : ""}
          </span>
        </div>
      </form>

      <section className="box in pf-card" aria-labelledby="pf-prefs" style={delay(0.24)}>
        <h2 id="pf-prefs" className="lab pf-h">Preferences</h2>
        <div className="pf-row">
          <div className="pf-text">
            <b id="pf-theme">Theme</b>
            <div className="pf-help">Night is the default. Films, code and stages stay night in both. Saved in this browser.</div>
          </div>
          <div role="group" aria-labelledby="pf-theme" className="pf-actions">
            <button type="button" className="seg" aria-pressed={isDark} onClick={() => { if (!isDark) toggleTheme(); }}>Night</button>
            <button type="button" className="seg" aria-pressed={!isDark} onClick={() => { if (isDark) toggleTheme(); }}>Day</button>
          </div>
        </div>
      </section>

      <section className="box in pf-card" aria-labelledby="pf-dsr" style={delay(0.32)}>
        <h2 id="pf-dsr" className="lab pf-h">DSR points</h2>
        <div className="pf-row">
          <div className="pf-text">
            <div><span className="d pf-points count">{points ?? "–"}</span> <span className="m mut">DSR</span></div>
            <div className="pf-help">
              {points === null ? " " : nextTier ? `${nextTier.at - points} more to unlock ${nextTier.title}.` : "Every reward is unlocked."}
            </div>
          </div>
          <Link className="alt sm" href="/sheets">Sheets and rewards <span aria-hidden="true">→</span></Link>
        </div>
        {points !== null && nextTier && (
          <div className="dash" role="progressbar" aria-label={`Progress to ${nextTier.title}`} aria-valuemin={0} aria-valuemax={nextTier.at} aria-valuenow={points}>
            <i style={{ width: `${Math.round((points / nextTier.at) * 100)}%` }} />
          </div>
        )}
        <div className="pf-help">Each day you earn 1 DSR for visiting your dashboard, 10 for the first program you run and 10 for the first lesson you finish.</div>
      </section>

      {guestView ? (
        <>
          <section className="rule pf-row pf-acct" aria-label="Account">
            <div className="pf-text">
              <b>You are browsing as a guest</b>
              <div className="pf-help">
                {available === false
                  ? "Sign-in is not available on this server right now. Your name and lesson session stay in this browser."
                  : "Sign in to keep your lesson session under your own account."}
              </div>
            </div>
            {available !== false && (
              <div className="pf-actions">
                <Link className="go sm" href="/login">Sign in</Link>
                <Link className="alt sm" href="/signup">Create account</Link>
              </div>
            )}
          </section>
          <section className="rule pf-row pf-acct" aria-label="Guest data">
            <div className="pf-text">
              <b>Clear guest data</b>
              <div className="pf-help">Forget the display name and lesson session saved in this browser.</div>
            </div>
            <button type="button" className="alt sm pf-danger" onClick={() => void handleSignOut()} disabled={leaving !== null} aria-busy={leaving !== null}>
              {leaving ? <><span className="spin" aria-hidden="true" />Clearing…</> : "Clear data"}
            </button>
          </section>
        </>
      ) : (
        <section className="rule pf-row pf-acct" aria-label="Account">
          <div className="pf-text">
            <b>Sign out</b>
            <div className="pf-help">End this session on this device.</div>
          </div>
          <button type="button" className="alt sm pf-danger" onClick={() => void handleSignOut()} disabled={leaving !== null} aria-busy={leaving !== null}>
            {leaving ? <><span className="spin" aria-hidden="true" />Signing out…</> : "Sign out"}
          </button>
        </section>
      )}
      <div role="alert" className="pf-err">{signOutError}</div>
    </div>
  );
}
