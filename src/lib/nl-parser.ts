import { addDays, format, nextFriday, nextSaturday, nextSunday, parseISO, startOfDay } from "date-fns";
import type { ParsedPreferences, Property } from "./types";
import { getDefaultPreferredDate, minutesToTimeString } from "./dates";
import { PROPERTIES } from "./fixtures";

function parseClockToken(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/\./g, "");
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];

  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (!meridiem && hour <= 7) hour += 12; // "between 10 and 4" → 4 PM
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function resolveRelativeDate(text: string, from: Date): string | undefined {
  const lower = text.toLowerCase();
  if (/\btoday\b/.test(lower)) return format(startOfDay(from), "yyyy-MM-dd");
  if (/\btomorrow\b/.test(lower))
    return format(addDays(startOfDay(from), 1), "yyyy-MM-dd");
  if (/\bsaturday\b/.test(lower)) {
    if (from.getDay() === 6) return format(startOfDay(from), "yyyy-MM-dd");
    return format(nextSaturday(startOfDay(from)), "yyyy-MM-dd");
  }
  if (/\bsunday\b/.test(lower)) {
    if (from.getDay() === 0) return format(startOfDay(from), "yyyy-MM-dd");
    return format(nextSunday(startOfDay(from)), "yyyy-MM-dd");
  }
  if (/\bfriday\b/.test(lower)) {
    if (from.getDay() === 5) return format(startOfDay(from), "yyyy-MM-dd");
    return format(nextFriday(startOfDay(from)), "yyyy-MM-dd");
  }
  const iso = lower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) {
    try {
      parseISO(iso[1]);
      return iso[1];
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function findPriorityProperty(
  text: string,
  properties: Property[] = PROPERTIES
): string | null | undefined {
  const lower = text.toLowerCase();
  const priorityCue =
    /\b(favourite|favorite|priority|prefer|first|most important)\b/.test(
      lower
    );
  if (!priorityCue) return undefined;

  for (const p of properties) {
    const tokens = [
      p.shortName.toLowerCase(),
      p.address.toLowerCase(),
      p.address.split(" ")[0]?.toLowerCase() ?? "",
      ...p.address.toLowerCase().split(" "),
    ].filter(Boolean);
    if (tokens.some((t) => t.length > 3 && lower.includes(t))) {
      return p.id;
    }
  }
  return null;
}

/**
 * Transparent, deterministic parser for a small set of date/time expressions.
 * Not an LLM and not SigmaAI.
 */
export function parseNaturalLanguage(
  input: string,
  options: { from?: Date; properties?: Property[] } = {}
): ParsedPreferences {
  const from = options.from ?? new Date();
  const properties = options.properties ?? PROPERTIES;
  const text = input.trim();

  if (!text) {
    return {
      understood: false,
      message:
        "No natural-language input provided. Complete the structured fields manually.",
      extracted: {},
    };
  }

  const extracted: Record<string, string> = {};
  const preferredDate =
    resolveRelativeDate(text, from) ?? getDefaultPreferredDate(from);
  if (resolveRelativeDate(text, from)) {
    extracted.preferredDate = preferredDate;
  }

  let earliestTime: string | undefined;
  let latestTime: string | undefined;

  const between = text.match(
    /between\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)\s+and\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)/i
  );
  const fromTo = text.match(
    /from\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)\s*(?:to|-|–)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)/i
  );
  const range = between ?? fromTo;

  if (range) {
    const startMin = parseClockToken(range[1]);
    const endMin = parseClockToken(range[2]);
    if (startMin != null && endMin != null) {
      earliestTime = minutesToTimeString(startMin);
      latestTime = minutesToTimeString(endMin);
      extracted.earliestTime = earliestTime;
      extracted.latestTime = latestTime;
    }
  } else {
    const after = text.match(
      /after\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)/i
    );
    const before = text.match(
      /before\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)/i
    );
    if (after) {
      const m = parseClockToken(after[1]);
      if (m != null) {
        earliestTime = minutesToTimeString(m);
        extracted.earliestTime = earliestTime;
      }
    }
    if (before) {
      const m = parseClockToken(before[1]);
      if (m != null) {
        latestTime = minutesToTimeString(m);
        extracted.latestTime = latestTime;
      }
    }
  }

  const flexible = /\b(flexible|anytime|any time|open)\b/i.test(text);
  if (flexible) extracted.flexible = "true";

  const priorityPropertyId = findPriorityProperty(text, properties);
  if (priorityPropertyId) {
    extracted.priorityPropertyId = priorityPropertyId;
  } else if (priorityPropertyId === null) {
    extracted.priorityNote = "Priority cue detected but property not matched";
  }

  const understood =
    Object.keys(extracted).length > 0 &&
    (Boolean(extracted.preferredDate) ||
      Boolean(extracted.earliestTime) ||
      Boolean(extracted.latestTime) ||
      Boolean(extracted.priorityPropertyId) ||
      flexible);

  if (!understood) {
    return {
      understood: false,
      message:
        "Could not understand that expression. Supported examples include “Saturday between 10 and 4” or “Salisbury is my favourite.” Please complete the structured fields manually.",
      extracted: {},
    };
  }

  const parts: string[] = [];
  if (extracted.preferredDate)
    parts.push(`date → ${extracted.preferredDate}`);
  if (extracted.earliestTime || extracted.latestTime)
    parts.push(
      `window → ${extracted.earliestTime ?? "?"}–${extracted.latestTime ?? "?"}`
    );
  if (extracted.priorityPropertyId) {
    const p = properties.find((x) => x.id === extracted.priorityPropertyId);
    parts.push(`priority → ${p?.shortName ?? extracted.priorityPropertyId}`);
  }
  if (flexible) parts.push("flexible → yes");

  return {
    understood: true,
    preferredDate: extracted.preferredDate,
    earliestTime,
    latestTime,
    flexible: flexible || undefined,
    priorityPropertyId: priorityPropertyId ?? undefined,
    instructions: text,
    message: `Parsed (deterministic rules, not an LLM): ${parts.join("; ")}`,
    extracted,
  };
}
