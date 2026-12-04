"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { awardDaily, localIso, type DsrState } from "@/lib/dsr";
import { loadSheetActivity, type SheetActivity } from "@/lib/sheet";
import { buildHeatmap, currentStreak, type Heat } from "./heatmap";

/** The date picked in the header survives a reload; today is the default and is not stored. */
const DATE_KEY = "dsr-dash-date";
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Everything that only the browser knows: storage, the local date, and what follows from them. */
type ClientState = {
  dsr: DsrState; visitAwarded: boolean; todayIso: string; dateIso: string;
  activity: SheetActivity; streak: number; heat12: Heat;
};

type Dashboard = {
  /** null until the browser state has been read (first paint and the server render). */
  dsr: DsrState | null;
  visitAwarded: boolean;
  todayIso: string;
  /** The header's date; "" until the browser state has been read. */
  dateIso: string;
  setDate: (iso: string) => void;
  /** Core-sheet problems ticked per day: what the streak and the heatmap are made of. */
  activity: SheetActivity | null;
  /** The current learning streak in days; null until the browser state has been read. */
  streak: number | null;
  /** The last-12-months heatmap; the streak tile and the heatmap both read it. */
  heat12: Heat | null;
};

const Ctx = createContext<Dashboard | null>(null);

export function useDashboard(): Dashboard {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDashboard must be used inside <DashboardProvider>");
  return v;
}

export default function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [client, setClient] = useState<ClientState | null>(null);

  useEffect(() => {
    // One tick late so the daily award runs once (Strict Mode mounts twice) and
    // the client-only values land after hydration, never during it.
    const t = setTimeout(() => {
      const { state, awarded } = awardDaily("visit", 1, "Daily visit");
      const today = new Date();
      const todayIso = localIso(today);
      let dateIso = todayIso;
      try {
        const stored = localStorage.getItem(DATE_KEY);
        // A stored date in the future (clock change, another time zone) is stale.
        if (stored && ISO_RE.test(stored) && stored <= todayIso) dateIso = stored;
      } catch {}
      const activity = loadSheetActivity();
      setClient({
        dsr: state, visitAwarded: awarded, todayIso, dateIso,
        activity, streak: currentStreak(activity, today).days, heat12: buildHeatmap(today, activity),
      });
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const setDate = useCallback((iso: string) => {
    if (!ISO_RE.test(iso)) return;
    setClient(c => (c ? { ...c, dateIso: iso } : c));
    try {
      if (iso === localIso(new Date())) localStorage.removeItem(DATE_KEY);
      else localStorage.setItem(DATE_KEY, iso);
    } catch {}
  }, []);

  const value = useMemo<Dashboard>(() => ({
    dsr: client?.dsr ?? null,
    visitAwarded: client?.visitAwarded ?? false,
    todayIso: client?.todayIso ?? "",
    dateIso: client?.dateIso ?? "",
    setDate,
    activity: client?.activity ?? null,
    streak: client?.streak ?? null,
    heat12: client?.heat12 ?? null,
  }), [client, setDate]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
