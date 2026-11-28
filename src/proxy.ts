import { NextResponse } from "next/server";

// Every route is public: the app runs in guest mode by default and the backend
// treats every caller as a guest too. Sign-in (Supabase, when the backend has
// it configured) only adds "My Lessons" ownership — it never gates a page.
export async function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: [],
};
