import { addDays, format, parseISO, startOfDay } from "date-fns";

/** Typical showing hours soft guardrail (minutes from midnight). */
export const TYPICAL_SHOWING_START = 8 * 60; // 8:00 AM
export const TYPICAL_SHOWING_END = 21 * 60; // 9:00 PM

export function minutesToTimeLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m.toString().padStart(2, "0")} ${period}`;
}

export function timeStringToMinutes(time: string): number {
  const match = time.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return NaN;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return NaN;
  return hours * 60 + mins;
}

export function minutesToTimeString(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

/** Local calendar day at midnight (avoids UTC off-by-one). */
export function startOfLocalDay(from: Date): Date {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate());
}

/** Format a Date as local YYYY-MM-DD without UTC shifting. */
export function formatLocalYmd(from: Date): string {
  const y = from.getFullYear();
  const m = String(from.getMonth() + 1).padStart(2, "0");
  const d = String(from.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parse YYYY-MM-DD as a local calendar date. */
export function parseLocalYmd(dateStr: string): Date {
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return startOfDay(parseISO(dateStr));
  }
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );
}

/**
 * Next upcoming weekend relative to the visitor's local date.
 * - Mon–Fri: this week's Saturday + Sunday
 * - Sat/Sun: the following Saturday + Sunday (never today / past)
 */
export function getNextUpcomingWeekend(from: Date = new Date()): {
  saturday: string;
  sunday: string;
} {
  const start = startOfLocalDay(from);
  const day = start.getDay(); // 0=Sun … 6=Sat

  let daysUntilSaturday: number;
  if (day === 6) {
    daysUntilSaturday = 7;
  } else if (day === 0) {
    daysUntilSaturday = 6;
  } else {
    daysUntilSaturday = 6 - day;
  }

  const saturday = addDays(start, daysUntilSaturday);
  const sunday = addDays(saturday, 1);
  return {
    saturday: formatLocalYmd(saturday),
    sunday: formatLocalYmd(sunday),
  };
}

export function getDefaultPreferredDate(from: Date = new Date()): string {
  return getNextUpcomingWeekend(from).saturday;
}

export function getDefaultAlternativeDate(from: Date = new Date()): string {
  return getNextUpcomingWeekend(from).sunday;
}

/**
 * If preferred/alternative dates are missing or in the past, refresh them to
 * the next upcoming weekend (keeps stale localStorage demos usable).
 */
export function refreshStaleTourDates<
  T extends { preferredDate: string; alternativeDate: string },
>(prefs: T, today: Date = new Date()): T {
  const preferredStale =
    !prefs.preferredDate || isPastDate(prefs.preferredDate, today);
  const alternativeStale =
    !prefs.alternativeDate || isPastDate(prefs.alternativeDate, today);

  if (!preferredStale && !alternativeStale) {
    return prefs;
  }

  const weekend = getNextUpcomingWeekend(today);
  return {
    ...prefs,
    preferredDate: preferredStale ? weekend.saturday : prefs.preferredDate,
    alternativeDate: alternativeStale
      ? preferredStale
        ? weekend.sunday
        : formatLocalYmd(addDays(parseLocalYmd(prefs.preferredDate), 1))
      : prefs.alternativeDate,
  };
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    return format(parseLocalYmd(dateStr), "EEE, MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

export function isPastDate(dateStr: string, today: Date = new Date()): boolean {
  if (!dateStr) return false;
  const d = startOfLocalDay(parseLocalYmd(dateStr));
  return d < startOfLocalDay(today);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function weekdayName(dateStr: string): string {
  try {
    return format(parseLocalYmd(dateStr), "EEEE");
  } catch {
    return "";
  }
}

/**
 * Turn "2026-12-12 10:00 AM" + "2026-12-12 10:30 AM" into
 * "Sat, Dec 12 · 10:00–10:30 AM" for customer-facing UI.
 */
export function formatItineraryRange(
  proposedStart: string,
  proposedEnd: string
): string {
  const startMatch = proposedStart.match(/^(\d{4}-\d{2}-\d{2})\s+(.+)$/);
  const endMatch = proposedEnd.match(/^(\d{4}-\d{2}-\d{2})\s+(.+)$/);
  if (!startMatch || !endMatch) {
    return `${proposedStart} – ${proposedEnd}`;
  }
  const dateLabel = formatDisplayDate(startMatch[1]);
  const startTime = startMatch[2].trim();
  const endTime = endMatch[2].trim();
  const startPeriod = startTime.match(/\s*(AM|PM)$/i)?.[1];
  const endPeriod = endTime.match(/\s*(AM|PM)$/i)?.[1];
  if (
    startPeriod &&
    endPeriod &&
    startPeriod.toUpperCase() === endPeriod.toUpperCase()
  ) {
    const startClock = startTime.replace(/\s*(AM|PM)$/i, "");
    return `${dateLabel} · ${startClock}–${endTime}`;
  }
  return `${dateLabel} · ${startTime} – ${endTime}`;
}
