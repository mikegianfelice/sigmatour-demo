import type { PropertyAgentState, TourPreferences } from "./types";
import { getProperty } from "./fixtures";
import { timeStringToMinutes } from "./dates";

export const SLOT_STEP_MINUTES = 15;

/** Inclusive start / exclusive end intersection of buyer + showing windows. */
export function overlappingAvailabilityWindow(
  propertyId: string,
  preferences: TourPreferences
): { start: number; end: number } | null {
  const property = getProperty(propertyId);
  if (!property?.showingWindow) return null;

  const buyerStart = timeStringToMinutes(preferences.earliestTime);
  const buyerEnd = timeStringToMinutes(preferences.latestTime);
  if (Number.isNaN(buyerStart) || Number.isNaN(buyerEnd) || buyerEnd <= buyerStart) {
    return null;
  }

  const showStart = property.showingWindow.startMinutes;
  const showEnd = property.showingWindow.endMinutes ?? 24 * 60;
  const start = Math.max(buyerStart, showStart);
  const end = Math.min(buyerEnd, showEnd);
  if (end <= start) return null;
  return { start, end };
}

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Taken visit intervals from other homes already marked available with a time. */
export function takenVisitIntervals(
  agentState: Record<string, PropertyAgentState>,
  exceptPropertyId?: string
): Array<{ start: number; end: number }> {
  const intervals: Array<{ start: number; end: number }> = [];
  for (const [id, row] of Object.entries(agentState)) {
    if (exceptPropertyId && id === exceptPropertyId) continue;
    if (row.verification !== "available") continue;
    if (row.proposedStartMinutes == null) continue;
    const property = getProperty(id);
    const duration = property?.estimatedViewingMinutes ?? 30;
    intervals.push({
      start: row.proposedStartMinutes,
      end: row.proposedStartMinutes + duration,
    });
  }
  return intervals;
}

/**
 * Valid start times (minutes from midnight) for a property:
 * inside buyer ∩ showing window, visit fits, 15-min steps, no overlap with
 * other available stops.
 */
export function getValidStartSlots(
  propertyId: string,
  preferences: TourPreferences,
  agentState: Record<string, PropertyAgentState> = {},
  options: { exceptPropertyId?: string } = {}
): number[] {
  const window = overlappingAvailabilityWindow(propertyId, preferences);
  if (!window) return [];

  const property = getProperty(propertyId);
  const duration = property?.estimatedViewingMinutes ?? 30;
  const latestStart = window.end - duration;
  if (latestStart < window.start) return [];

  const taken = takenVisitIntervals(
    agentState,
    options.exceptPropertyId ?? propertyId
  );

  const slots: number[] = [];
  for (
    let start = window.start;
    start <= latestStart;
    start += SLOT_STEP_MINUTES
  ) {
    const end = start + duration;
    const clashes = taken.some((t) => rangesOverlap(start, end, t.start, t.end));
    if (!clashes) slots.push(start);
  }
  return slots;
}

export function canMarkAvailable(
  propertyId: string,
  preferences: TourPreferences,
  agentState: Record<string, PropertyAgentState> = {}
): boolean {
  return getValidStartSlots(propertyId, preferences, agentState).length > 0;
}

export function isFullyAvailable(row: PropertyAgentState | undefined): boolean {
  return (
    row?.verification === "available" &&
    typeof row.proposedStartMinutes === "number" &&
    !Number.isNaN(row.proposedStartMinutes)
  );
}
