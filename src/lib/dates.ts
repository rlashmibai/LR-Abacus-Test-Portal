// Pages are built on a server whose clock is UTC, so every date shown to a
// person, and every "which day was this?" question, is pinned to India time.

export const APP_TIME_ZONE = "Asia/Kolkata";

/** The India calendar day of a moment, as "YYYY-MM-DD". */
export function dayKey(when: string | Date): string {
  return new Date(when).toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
}

/** The day `days` away from a "YYYY-MM-DD" day (negative = earlier). */
export function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekdayOf(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

export function formatDate(when: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(when).toLocaleDateString(undefined, { ...options, timeZone: APP_TIME_ZONE });
}

export function formatDateTime(when: string | Date): string {
  const text = new Date(when).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE,
  });
  return `${text} IST`;
}
