"use client";

import { useSession } from "@/lib/auth";
import { useState, useEffect } from "react";

const KEY = "user_display_name";
/** Fired on this window when the stored name changes, so every mounted copy of the hook follows. */
const CHANGED = "dsa:profile-name";

export function useProfileName() {
  const { data: session } = useSession();
  const [name, setName] = useState<string>("");

  useEffect(() => {
    const read = () => {
      let stored: string | null = null;
      try { stored = localStorage.getItem(KEY); } catch {}
      if (stored) {
        setName(stored);
      } else if (session?.user?.name) {
        setName(session.user.name);
      }
    };
    const t = setTimeout(read, 0);
    // The navbar, the dashboard and the profile page each hold their own copy of this
    // state: a rename on the profile page (or in another tab) has to reach all of them.
    window.addEventListener(CHANGED, read);
    window.addEventListener("storage", read);
    return () => {
      clearTimeout(t);
      window.removeEventListener(CHANGED, read);
      window.removeEventListener("storage", read);
    };
  }, [session]);

  const updateName = (newName: string) => {
    try { localStorage.setItem(KEY, newName); } catch {}
    setName(newName);
    window.dispatchEvent(new Event(CHANGED));
  };

  return { name, updateName };
}
