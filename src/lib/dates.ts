import { addDays, format, nextSaturday, parseISO, startOfDay } from "date-fns";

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

export function getDefaultPreferredDate(from: Date = new Date()): string {
  const saturday = nextSaturday(startOfDay(from));
  // If today is Saturday, nextSaturday returns next week — prefer today for demos on Saturday.
  if (from.getDay() === 6) {
    return format(startOfDay(from), "yyyy-MM-dd");
  }
  return format(saturday, "yyyy-MM-dd");
}

export function getDefaultAlternativeDate(from: Date = new Date()): string {
  const preferred = parseISO(getDefaultPreferredDate(from));
  return format(addDays(preferred, 1), "yyyy-MM-dd");
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    return format(parseISO(dateStr), "EEE, MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

export function isPastDate(dateStr: string, today: Date = new Date()): boolean {
  if (!dateStr) return false;
  const d = startOfDay(parseISO(dateStr));
  return d < startOfDay(today);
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
    return format(parseISO(dateStr), "EEEE");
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
  const startMatch = proposedStart.match(
    /^(\d{4}-\d{2}-\d{2})\s+(.+)$/
  );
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
