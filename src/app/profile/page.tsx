import type { Metadata } from "next";
import Link from "next/link";
import AuthGate from "@/components/auth/AuthGate";
import PageHeader from "@/components/layout/PageHeader";
import ProfileView from "./ProfileView";
import "./profile.css";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <AuthGate page="Profile" what="your account and settings">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Profile" }]}
        title="Profile settings"
        sub="Manage your display name and account info"
        actions={<Link className="alt" href="/dashboard">Go to dashboard <span aria-hidden="true">→</span></Link>}
      />
      <main id="main" className="wrap pf">
        <ProfileView />
      </main>
    </AuthGate>
  );
}
