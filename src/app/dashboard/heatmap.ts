import { CURRENT_STREAK } from "./data";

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
const LEVELS = [0, 1, 0, 2, 3, 0, 1, 4, 2, 0, 1, 3];

/** Local midnight for a YYYY-MM-DD stamp. */
export function dateFromIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Sample activity for one day: a function of the date alone, so every range
 * shows the same day the same way. The current streak is the last
 * CURRENT_STREAK days, with a rest day before it so the run is exactly that long.
 */
function activityOn(date: Date, daysAgo: number): number {
  if (daysAgo === CURRENT_STREAK) return 0;
  const seed = (date.getDate() * 31 + (date.getMonth() + 1) * 17 + date.getFullYear()) % 12;
  const level = LEVELS[seed];
  return daysAgo < CURRENT_STREAK && level === 0 ? 1 + (seed % 3) : level;
}

/** The last HEAT_WEEKS weeks up to `today`, or one calendar year (up to `today`). */
export function buildHeatmap(today: Date, year?: number): Heat {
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
      const level = activityOn(date, daysAgo);
      const inStreak = daysAgo < CURRENT_STREAK;
      if (level > 0) { activeDays++; run++; maxStreak = Math.max(maxStreak, run); } else run = 0;
      const count = `${level === 0 ? "No" : level} ${level === 1 ? "activity" : "activities"}`;
      col.push({ tip: `${count} · ${fmt.format(date)}${inStreak ? " · current streak" : ""}`, level, inStreak });
    }
    weeks.push(col);
  }
  return { weeks, months, activeDays, maxStreak };
}
