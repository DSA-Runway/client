"use client";

import { useProfileName } from "@/lib/useProfileName";
import { useDashboard } from "./DashboardState";

/** The learner's name (profile override, else the session name), highlighted in the band title. */
export function ProfileName() {
  const { name } = useProfileName();
  return <mark>{name || "there"}</mark>;
}

/** The dashboard date: recent sessions are shown as of this day. */
export function DateControl() {
  const { dateIso, todayIso, setDate } = useDashboard();
  return (
    <label htmlFor="dash-date" className="lab db-date" title="Show recent sessions as of this date">
      Date
      <input
        id="dash-date"
        className="m"
        type="date"
        value={dateIso}
        max={todayIso || undefined}
        onChange={e => setDate(e.target.value)}
        // Open the picker from anywhere on the field, not only the calendar glyph
        onClick={e => { try { e.currentTarget.showPicker?.(); } catch {} }}
      />
    </label>
  );
}
