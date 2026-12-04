import { localIso } from "@/lib/dsr";
import type { SheetActivity } from "@/lib/sheet";

/** Columns in the "last 12 months" view: a full year plus the current week. */
export const HEAT_WEEKS = 53;

export type HeatDay = { tip: string; level: number; inStreak: boolean };
export type Heat = {
  /** One column per week, Sunday first; null pads the days outside the range. */
  weeks: (HeatDay | null)[][];
  months: { col: number; label: string }[];
  activeDays: number;
  maxStreak: number;
};

const DAY = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The darkest cell: this many sheet problems in a day, or more. */
const TOP_LEVEL = 4;

/** Local midnight for a YYYY-MM-DD stamp. */
export function dateFromIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * The learning streak: the run of days in a row with a core-sheet problem ticked.
 * It ends today, or yesterday while today is still open (a day is only missed
 * once it is over). `from` is how many days ago the run's latest day is.
 */
export function currentStreak(activity: SheetActivity, today: Date): { days: number; from: number } {
  const active = (ago: number) =>
    (activity[localIso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago))] ?? 0) > 0;
  const from = active(0) ? 0 : 1;
  let days = 0;
  while (active(from + days)) days++;
  return { days, from };
}

/** The last HEAT_WEEKS weeks up to `today`, or one calendar year (up to `today`), of sheet activity. */
export function buildHeatmap(today: Date, activity: SheetActivity, year?: number): Heat {
  // Whole local days throughout: millisecond arithmetic is off by one across a DST change.
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let first: Date;
  let last = t0;
  if (year) {
    first = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31);
    if (yearEnd < t0) last = yearEnd;
  } else {
    first = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() - t0.getDay() - (HEAT_WEEKS - 1) * 7);
  }
  const gridStart = new Date(first.getFullYear(), first.getMonth(), first.getDate() - first.getDay());
  const totalWeeks = Math.ceil((Math.round((last.getTime() - gridStart.getTime()) / DAY) + 1) / 7);
  const fmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const streak = currentStreak(activity, t0);

  const weeks: (HeatDay | null)[][] = [];
  const months: { col: number; label: string }[] = [];
  let activeDays = 0, maxStreak = 0, run = 0;
  for (let w = 0; w < totalWeeks; w++) {
    const col: (HeatDay | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + w * 7 + d);
      if (date < first || date > last) { col.push(null); continue; }
      if (d === 0 && date.getDate() <= 7) months.push({ col: w, label: MONTHS[date.getMonth()] });
      const daysAgo = Math.round((t0.getTime() - date.getTime()) / DAY);
      const ticked = activity[localIso(date)] ?? 0;
      const inStreak = daysAgo >= streak.from && daysAgo < streak.from + streak.days;
      if (ticked > 0) { activeDays++; run++; maxStreak = Math.max(maxStreak, run); } else run = 0;
      const count = `${ticked === 0 ? "No" : ticked} sheet ${ticked === 1 ? "problem" : "problems"}`;
      col.push({ tip: `${count} · ${fmt.format(date)}${inStreak ? " · current streak" : ""}`, level: Math.min(TOP_LEVEL, ticked), inStreak });
    }
    weeks.push(col);
  }
  return { weeks, months, activeDays, maxStreak };
}
