"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import PageShell from "@/components/layout/PageShell";
import { useSession, signOut } from "@/lib/auth";
import { useProfileName } from "@/lib/useProfileName";

const label: React.CSSProperties = { display: "block", fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--mut)", marginBottom: 8 };
const help: React.CSSProperties = { fontSize: 13, marginTop: 8, minHeight: 20 };

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const { name: profileName, updateName } = useProfileName();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    const { error } = await signOut(); // also clears the stored display name / lesson session
    if (error) { setSignOutError(error); setSigningOut(false); return; }
    router.push("/login");
  };

  const [displayName, setDisplayName] = useState("");
  const [saved, setSaved] = useState(false);
  // The user the field was last edited for. While it matches the current user, auth/profile
  // refreshes must not overwrite what they typed; a different user id re-seeds the field.
  const userId = session?.user?.email ?? session?.user?.name ?? "";
  const [dirtyFor, setDirtyFor] = useState<string | null>(null);
  const dirty = dirtyFor === userId;

  useEffect(() => {
    if (dirty) return;
    const seed = profileName || session?.user?.name || "";
    const t = setTimeout(() => setDisplayName(seed), 0);
    return () => clearTimeout(t);
  }, [dirty, profileName, session]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    updateName(displayName.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const email = session?.user?.email ?? "";
  const shown = profileName || session?.user?.name || "";
  const initials = shown
    .split(" ")
    .filter(Boolean)
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

  if (status === "loading") {
    return (
      <PageShell className="pg-profile">
        <main className="wrap" style={{ maxWidth: 720, paddingTop: 56, display: "flex", flexDirection: "column", gap: 18 }} aria-busy="true" aria-label="Loading profile">
          <div className="skel" style={{ height: 44, width: 280 }} />
          <div className="skel" style={{ height: 120, borderRadius: 14 }} />
          <div className="skel" style={{ height: 300, borderRadius: 14 }} />
        </main>
      </PageShell>
    );
  }

  return (
    <PageShell className="pg-profile">
      <main className="wrap stagger" style={{ maxWidth: 720, paddingTop: 56, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 18 }}>
        <div data-reveal>
          <div className="eyebrow">Account</div>
          <h1 className="h tight" style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05 }}>Profile <span className="grad">Settings</span></h1>
          <p className="mut" style={{ margin: "8px 0 0" }}>Manage your display name and account info.</p>
        </div>

        <div className="card" data-reveal style={{ padding: 24, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
          <div aria-hidden="true" data-reveal="scale" style={{ width: 72, height: 72, flex: "none", borderRadius: "50%", background: "linear-gradient(135deg,#ffd27a,#f59e0b)", color: "#060913", fontWeight: 800, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center", "--d": ".15s" } as React.CSSProperties}>
            {initials}
          </div>
          <div style={{ flex: "1 1 200px", minWidth: 0 }}>
            <div className="h" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.02em" }}>{shown || " "}</div>
            <div className="mut" style={{ overflowWrap: "anywhere", marginTop: 4 }}>{email || " "}</div>
          </div>
          <span className="badge" style={{ background: "var(--tgold)", color: "var(--gt)", border: "1px solid var(--bgold)" }}>DSARunway Member</span>
        </div>

        <form onSubmit={handleSave} className="card" data-reveal style={{ padding: 24, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 24, paddingBottom: 12, borderBottom: "1px solid var(--bd)" }}>
            <div className="h" style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.02em" }}>Edit info</div>
            <span className="mono" style={{ fontSize: 11, color: "var(--faint)", letterSpacing: ".1em", textTransform: "uppercase" }}>2 fields</span>
          </div>
          <div>
            <label htmlFor="pf-name" style={label}>Display Name</label>
            <input id="pf-name" className="inp" value={displayName} onChange={e => { setDisplayName(e.target.value); setDirtyFor(userId); }} required
              placeholder="Your name" autoComplete="name" aria-describedby="pf-name-help" />
            <div id="pf-name-help" className="mut" style={help}>This name appears on your dashboard and navbar.</div>
          </div>
          <div>
            <label htmlFor="pf-email" style={label}>Email</label>
            <input id="pf-email" className="inp" value={email} readOnly aria-describedby="pf-email-help" style={{ opacity: 0.6, cursor: "not-allowed" }} />
            <div id="pf-email-help" className="mut" style={help}>Email is managed by your sign-in provider and cannot be changed here.</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <button type="submit" className="btn" style={{ minWidth: 160, background: saved ? "#34c98a" : "#f59e0b", transition: "background .3s, transform .2s, box-shadow .2s" }}>
              {saved ? (
                <>
                  <svg key="saved" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  Saved
                </>
              ) : "Save Changes"}
            </button>
            <span className="mono mut" style={{ fontSize: 12, minHeight: 20 }}>{saved ? "Display name updated." : " "}</span>
          </div>
          <span className="sr-only" role="status">{saved ? "Saved" : ""}</span>
        </form>

        <div className="card" data-reveal style={{ padding: "20px 24px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div style={{ flex: "1 1 240px", minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>Sign Out</div>
            <div className="mut" style={{ fontSize: 13, marginTop: 2 }}>End this session on this device.</div>
            {signOutError && <div role="alert" style={{ fontSize: 13, marginTop: 8, color: "var(--rd)" }}>{signOutError}</div>}
          </div>
          <button type="button" className="ghost" onClick={() => void handleSignOut()} disabled={signingOut} aria-busy={signingOut}
            style={{ color: "var(--rd)", borderColor: "var(--rd)", minWidth: 160, opacity: signingOut ? 0.6 : 1, cursor: signingOut ? "wait" : "pointer" }}>
            {signingOut ? "Signing out…" : "Sign Out"}
          </button>
        </div>
      </main>
    </PageShell>
  );
}
