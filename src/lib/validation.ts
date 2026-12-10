import type {
  ConflictResolution,
  FeasibilityResult,
  Property,
  PropertyAssessment,
  TourPreferences,
  ValidationIssue,
} from "./types";
import {
  isPastDate,
  minutesToTimeLabel,
  timeStringToMinutes,
  TYPICAL_SHOWING_END,
  TYPICAL_SHOWING_START,
} from "./dates";
import { getProperty, TRAVEL_MINUTES } from "./fixtures";

function windowsOverlap(
  prefStart: number,
  prefEnd: number,
  showStart: number,
  showEnd: number | null
): { overlaps: boolean; overlapStart: number; overlapEnd: number } {
  const effectiveShowEnd = showEnd ?? 24 * 60;
  const overlapStart = Math.max(prefStart, showStart);
  const overlapEnd = Math.min(prefEnd, effectiveShowEnd);
  return {
    overlaps: overlapStart < overlapEnd,
    overlapStart,
    overlapEnd,
  };
}

export function assessProperty(
  property: Property,
  preferences: TourPreferences
): PropertyAssessment {
  if (!property.active || property.statusLabel === "Inactive") {
    return {
      propertyId: property.id,
      feasibility: "inactive",
      message: `${property.shortName} is inactive or unavailable for showings.`,
    };
  }

  const start = timeStringToMinutes(preferences.earliestTime);
  const end = timeStringToMinutes(preferences.latestTime);

  if (Number.isNaN(start) || Number.isNaN(end)) {
    return {
      propertyId: property.id,
      feasibility: "unknown_showing",
      message: "Preferred times are incomplete — cannot assess showing fit.",
    };
  }

  if (!property.showingWindow) {
    return {
      propertyId: property.id,
      feasibility: "unknown_showing",
      message: `${property.shortName}: showing availability unknown. Seller approval required before confirmation.`,
    };
  }

  const { overlaps, overlapStart, overlapEnd } = windowsOverlap(
    start,
    end,
    property.showingWindow.startMinutes,
    property.showingWindow.endMinutes
  );

  if (!overlaps) {
    return {
      propertyId: property.id,
      feasibility: "conflict",
      message: `${property.shortName} only allows showings ${property.showingWindow.label}, which does not overlap your ${minutesToTimeLabel(start)}–${minutesToTimeLabel(end)} window.`,
      overlapLabel: property.showingWindow.label,
    };
  }

  return {
    propertyId: property.id,
    feasibility: "compatible",
    message: `${property.shortName} has a known compatible window (${minutesToTimeLabel(overlapStart)}–${minutesToTimeLabel(overlapEnd)}). Individually compatible does not guarantee a single itinerary.`,
    overlapLabel: `${minutesToTimeLabel(overlapStart)}–${minutesToTimeLabel(overlapEnd)}`,
  };
}

function provisionalOrder(
  propertyIds: string[],
  preferences: TourPreferences
): string[] {
  const start = timeStringToMinutes(preferences.earliestTime);
  const scored = propertyIds
    .map((id) => {
      const p = getProperty(id);
      if (!p?.showingWindow) return { id, score: 9999 };
      const windowStart = Math.max(start, p.showingWindow.startMinutes);
      return { id, score: windowStart };
    })
    .sort((a, b) => a.score - b.score);
  return scored.map((s) => s.id);
}

function estimateTourMinutes(order: string[]): number {
  if (order.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < order.length; i++) {
    const p = getProperty(order[i]);
    total += p?.estimatedViewingMinutes ?? 30;
    if (i > 0) {
      const prev = order[i - 1];
      const curr = order[i];
      total += TRAVEL_MINUTES[prev]?.[curr] ?? 15;
    }
  }
  return total;
}

export function validatePreferences(
  preferences: TourPreferences,
  today: Date = new Date()
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!preferences.preferredDate) {
    issues.push({
      code: "missing_date",
      severity: "error",
      message: "Choose a preferred date.",
    });
  } else if (isPastDate(preferences.preferredDate, today)) {
    issues.push({
      code: "past_date",
      severity: "error",
      message: "Preferred date is in the past. Choose today or a future date.",
      suggestion: "Update the preferred date to continue.",
    });
  }

  const start = timeStringToMinutes(preferences.earliestTime);
  const end = timeStringToMinutes(preferences.latestTime);

  if (Number.isNaN(start) || Number.isNaN(end)) {
    issues.push({
      code: "invalid_time",
      severity: "error",
      message: "Enter valid earliest and latest times.",
    });
    return issues;
  }

  if (end <= start) {
    issues.push({
      code: "end_before_start",
      severity: "error",
      message: "Latest available time must be after earliest available time.",
    });
  }

  const outsideTypical =
    start < TYPICAL_SHOWING_START ||
    end > TYPICAL_SHOWING_END ||
    start >= TYPICAL_SHOWING_END;

  if (outsideTypical) {
    const isVeryEarly = start < 5 * 60;
    issues.push({
      code: "outside_typical_hours",
      severity: "warning",
      message: isVeryEarly
        ? `A viewing request at ${minutesToTimeLabel(start)} is outside typical showing hours (8:00 AM–9:00 PM).`
        : `Your window (${minutesToTimeLabel(start)}–${minutesToTimeLabel(end)}) falls outside typical showing hours (8:00 AM–9:00 PM).`,
      suggestion:
        "Consider a window such as 10:00 AM–4:00 PM. This is a soft guardrail — availability is still unverified.",
    });
  }

  if (
    preferences.alternativeDate &&
    isPastDate(preferences.alternativeDate, today)
  ) {
    issues.push({
      code: "past_alternative",
      severity: "warning",
      message: "Alternative date is in the past.",
    });
  }

  if (
    preferences.workingWithAgent &&
    preferences.agentIsHouseSigma === true &&
    !preferences.houseSigmaAgentId
  ) {
    issues.push({
      code: "housesigma_agent_required",
      severity: "error",
      message: "Select your HouseSigma agent to continue.",
    });
  }

  if (
    preferences.workingWithAgent &&
    preferences.agentIsHouseSigma === null
  ) {
    issues.push({
      code: "agent_housesigma_required",
      severity: "error",
      message: "Tell us whether your agent is with HouseSigma.",
    });
  }

  return issues;
}

export function evaluateFeasibility(
  selectedPropertyIds: string[],
  preferences: TourPreferences,
  conflictResolutions: ConflictResolution[] = [],
  options: { today?: Date; agentUnavailableIds?: string[] } = {}
): FeasibilityResult {
  const today = options.today ?? new Date();
  const agentUnavailableIds = new Set(options.agentUnavailableIds ?? []);
  const issues = validatePreferences(preferences, today);
  const assessments: PropertyAssessment[] = [];

  if (selectedPropertyIds.length === 0) {
    issues.push({
      code: "no_properties",
      severity: "error",
      message: "Select at least one property to request a tour.",
    });
  }

  const removed = new Set(
    conflictResolutions
      .filter((r) => r.action === "remove")
      .map((r) => r.propertyId)
  );
  const separate = new Set(
    conflictResolutions
      .filter((r) => r.action === "request_separately")
      .map((r) => r.propertyId)
  );

  const activeIds = selectedPropertyIds.filter((id) => !removed.has(id));

  for (const id of activeIds) {
    const property = getProperty(id);
    if (!property) continue;

    if (agentUnavailableIds.has(id)) {
      assessments.push({
        propertyId: id,
        feasibility: "unknown_agent",
        message: `${property.shortName}: agent availability is unverified or marked unavailable.`,
      });
      continue;
    }

    const assessment = assessProperty(property, preferences);
    if (separate.has(id)) {
      assessments.push({
        ...assessment,
        message: `${assessment.message} Marked to request separately from this tour.`,
      });
    } else {
      assessments.push(assessment);
    }
  }

  for (const a of assessments) {
    if (a.feasibility === "conflict") {
      const resolution = conflictResolutions.find(
        (r) => r.propertyId === a.propertyId
      );
      if (!resolution || resolution.action === "keep_for_agent") {
        issues.push({
          code: "scheduling_conflict",
          severity: "warning",
          message: a.message,
          propertyId: a.propertyId,
          suggestion:
            "Change availability, request this property separately, remove it, or keep it and ask the agent to resolve.",
        });
      }
    }
    if (a.feasibility === "unknown_showing") {
      issues.push({
        code: "unknown_showing",
        severity: "info",
        message: a.message,
        propertyId: a.propertyId,
      });
    }
    if (a.feasibility === "unknown_agent") {
      issues.push({
        code: "unknown_agent",
        severity: "info",
        message: a.message,
        propertyId: a.propertyId,
      });
    }
    if (a.feasibility === "inactive" || a.feasibility === "unavailable") {
      issues.push({
        code: "property_unavailable",
        severity: "error",
        message: a.message,
        propertyId: a.propertyId,
      });
    }
  }

  const tourIds = activeIds.filter((id) => !separate.has(id));
  const order = provisionalOrder(tourIds, preferences);
  const totalEstimatedMinutes = estimateTourMinutes(order);
  const prefStart = timeStringToMinutes(preferences.earliestTime);
  const prefEnd = timeStringToMinutes(preferences.latestTime);
  const availableWindowMinutes =
    !Number.isNaN(prefStart) && !Number.isNaN(prefEnd) && prefEnd > prefStart
      ? prefEnd - prefStart
      : 0;

  if (
    tourIds.length > 1 &&
    availableWindowMinutes > 0 &&
    totalEstimatedMinutes > availableWindowMinutes
  ) {
    issues.push({
      code: "insufficient_time",
      severity: "warning",
      message: `Estimated time to visit ${tourIds.length} properties (~${totalEstimatedMinutes} min including travel) exceeds your ${availableWindowMinutes}-minute window.`,
      suggestion:
        "Widen your availability, reduce the number of properties, or ask the agent to propose a multi-day plan.",
    });
  }

  // Compatible windows that cannot all fit sequentially in one itinerary
  const compatibleInTour = assessments.filter(
    (a) =>
      a.feasibility === "compatible" &&
      tourIds.includes(a.propertyId) &&
      !separate.has(a.propertyId)
  );
  if (compatibleInTour.length >= 2) {
    issues.push({
      code: "itinerary_not_guaranteed",
      severity: "info",
      message:
        "Individually compatible windows do not guarantee that all properties fit into a single itinerary. Any suggested order is provisional.",
    });
  }

  const hasBlockingErrors = issues.some((i) => i.severity === "error");

  return {
    issues,
    assessments,
    provisionalOrder: order,
    totalEstimatedMinutes,
    availableWindowMinutes,
    canProceed: !hasBlockingErrors && activeIds.length > 0,
  };
}

/** Pure helper exported for unit tests — travel estimate between two stops. */
export function travelMinutesBetween(fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  return TRAVEL_MINUTES[fromId]?.[toId] ?? 15;
}
