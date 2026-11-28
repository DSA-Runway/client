"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { useSession, signOut } from "@/lib/fakeAuth";
import { useProfileName } from "@/lib/useProfileName";

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const { name: profileName, updateName } = useProfileName();

  const [displayName, setDisplayName] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (profileName) setDisplayName(profileName);
      else if (session?.user?.name) setDisplayName(session.user.name);
    }, 0);
    return () => clearTimeout(t);
  }, [profileName, session]);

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
      <PageShell>
        <div className="mut" style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>Loading…</div>
      </PageShell>
    );
  }

  return (
    <PageShell className="pg-profile">
      <main className="wrap" style={{ maxWidth: 720, paddingTop: 56, paddingBottom: 64, display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="rise">
          <h1 className="h" style={{ fontSize: 44, fontWeight: 800 }}>Profile <span className="grad">Settings</span></h1>
          <p className="mut" style={{ margin: "4px 0 0" }}>Manage your display name and account info</p>
        </div>

        <div className="card rise" style={{ padding: 24, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18, animationDelay: ".1s" }}>
          <div aria-hidden="true" style={{ width: 72, height: 72, flex: "none", borderRadius: "50%", background: "linear-gradient(135deg,#ffd27a,#f59e0b)", color: "#060913", fontWeight: 800, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center", animation: "pulse 2.6s infinite" }}>
            {initials}
          </div>
          <div style={{ flex: "1 1 200px", minWidth: 0 }}>
            <div className="h" style={{ fontSize: 24, fontWeight: 700 }}>{shown || " "}</div>
            <div className="mut" style={{ overflowWrap: "anywhere" }}>{email}</div>
          </div>
          <span className="mono" style={{ fontSize: 12, padding: "6px 14px", borderRadius: 99, background: "var(--tgold)", color: "var(--gt)", border: "1px solid var(--bgold)" }}>DSARunway Member</span>
        </div>

        <form onSubmit={handleSave} className="card rise" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16, animationDelay: ".2s" }}>
          <div className="eyebrow">Edit info</div>
          <div>
            <label htmlFor="pf-name" style={{ fontSize: 13, fontWeight: 600 }}>Display Name</label>
            <input id="pf-name" className="inp" value={displayName} onChange={e => setDisplayName(e.target.value)} required
              placeholder="Your name" autoComplete="name" aria-describedby="pf-name-help" style={{ marginTop: 6 }} />
            <div id="pf-name-help" className="mut" style={{ fontSize: 13, marginTop: 6 }}>This name appears on your dashboard and navbar.</div>
          </div>
          <div>
            <label htmlFor="pf-email" style={{ fontSize: 13, fontWeight: 600 }}>Email</label>
            <input id="pf-email" className="inp" value={email} readOnly aria-describedby="pf-email-help" style={{ marginTop: 6, opacity: 0.6, cursor: "not-allowed" }} />
            <div id="pf-email-help" className="mut" style={{ fontSize: 13, marginTop: 6 }}>Email is managed by your sign-in provider and cannot be changed here.</div>
          </div>
          <button type="submit" className="btn" style={{ alignSelf: "flex-start", background: saved ? "#34c98a" : "#f59e0b" }}>
            {saved ? "✓ Saved!" : "Save Changes"}
          </button>
          <span className="sr-only" role="status">{saved ? "Saved" : ""}</span>
        </form>

        <div className="card" style={{ padding: "20px 24px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <b>Sign Out</b>
            <div className="mut" style={{ fontSize: 13 }}>End this session on this device.</div>
          </div>
          <Link className="ghost" href="/login" onClick={() => signOut()} style={{ color: "var(--rd)", borderColor: "var(--rd)" }}>Sign Out</Link>
        </div>
      </main>
    </PageShell>
  );
}
