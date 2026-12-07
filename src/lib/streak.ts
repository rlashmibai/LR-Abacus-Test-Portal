import type { TestResult } from "./types";
import { dayKey, shiftDay, weekdayOf } from "./dates";

export interface StreakDay {
  date: string; // India calendar day, "YYYY-MM-DD"
  weekday: number; // 0 = Sunday
  active: boolean;
  isToday: boolean;
}

export interface StreakInfo {
  /** Consecutive days (ending today, or yesterday if today has no test
   * yet) with at least one completed test. */
  currentStreak: number;
  /** Oldest to newest, always exactly 7 entries. */
  last7Days: StreakDay[];
}

/** Glanceable practice-streak info for the dashboard - a lighter-weight,
 * always-visible cousin of the "7-Day Streak" achievement badge, which
 * only ever shows up once earned. */
export function computeStreakInfo(results: TestResult[]): StreakInfo {
  const activeDays = new Set(results.map((r) => dayKey(r.submittedAt)));
  const today = dayKey(new Date());

  const last7Days: StreakDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = shiftDay(today, -i);
    last7Days.push({ date, weekday: weekdayOf(date), active: activeDays.has(date), isToday: i === 0 });
  }

  let currentStreak = 0;
  // No test yet today - count back from yesterday instead, so an
  // in-progress streak still shows until a full day is actually missed.
  let cursor = activeDays.has(today) ? today : shiftDay(today, -1);
  while (activeDays.has(cursor)) {
    currentStreak++;
    cursor = shiftDay(cursor, -1);
  }

  return { currentStreak, last7Days };
}
