import type {
  ItineraryStop,
  Property,
  PropertyAgentState,
  TourPreferences,
  TourRequest,
  UnavailableReason,
} from "./types";
import { getProperty } from "./fixtures";
import { minutesToTimeLabel, timeStringToMinutes } from "./dates";
import {
  canMarkAvailable,
  getValidStartSlots,
  isFullyAvailable,
} from "./availability-slots";

/**
 * Parse "YYYY-MM-DD h:mm AM/PM" (or 24h) from an itinerary stop label.
 * Returns minutes from midnight, or NaN if unparseable.
 */
export function parseProposedTimeMinutes(proposed: string): number {
  const ampm = proposed.match(/(\d{1,2}):(\d{2})\s*(AM|PM)\b/i);
  if (ampm) {
    let hours = Number(ampm[1]);
    const mins = Number(ampm[2]);
    const period = ampm[3].toUpperCase();
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    return hours * 60 + mins;
  }
  const twentyFour = proposed.match(/\b(\d{1,2}):(\d{2})\b/);
  if (twentyFour) {
    return Number(twentyFour[1]) * 60 + Number(twentyFour[2]);
  }
  return NaN;
}

export function buyerWindowMinutes(preferences: TourPreferences): {
  start: number;
  end: number;
} {
  return {
    start: timeStringToMinutes(preferences.earliestTime),
    end: timeStringToMinutes(preferences.latestTime),
  };
}

/** True when the property's known showing window overlaps the buyer window. */
export function propertyOverlapsBuyerWindow(
  property: Property,
  preferences: TourPreferences
): boolean {
  if (!property.showingWindow) return false;
  const { start, end } = buyerWindowMinutes(preferences);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return false;
  const showEnd = property.showingWindow.endMinutes ?? 24 * 60;
  return (
    Math.max(start, property.showingWindow.startMinutes) <
    Math.min(end, showEnd)
  );
}

/** True when a proposed stop's start (and end, if parseable) fall inside the buyer window. */
export function itineraryStopWithinBuyerWindow(
  stop: ItineraryStop,
  preferences: TourPreferences
): boolean {
  const { start, end } = buyerWindowMinutes(preferences);
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  const stopStart = parseProposedTimeMinutes(stop.proposedStart);
  const stopEnd = parseProposedTimeMinutes(stop.proposedEnd);
  if (Number.isNaN(stopStart)) return false;
  if (stopStart < start || stopStart >= end) return false;
  if (!Number.isNaN(stopEnd) && stopEnd > end) return false;
  return true;
}

export function outsideWindowStops(
  itinerary: ItineraryStop[] | null | undefined,
  preferences: TourPreferences
): ItineraryStop[] {
  if (!itinerary?.length) return [];
  return itinerary.filter(
    (stop) => !itineraryStopWithinBuyerWindow(stop, preferences)
  );
}

function isUnavailableRow(row: PropertyAgentState | undefined): boolean {
  return row?.verification === "unavailable";
}

export function intendedTourPropertyIds(req: TourRequest): string[] {
  return req.selectedPropertyIds.filter(
    (id) =>
      !req.excludedPropertyIds.includes(id) &&
      !req.separatelyScheduledIds.includes(id) &&
      !isUnavailableRow(req.agentPropertyState[id])
  );
}

/** Homes still in the tour that are known conflicts with the buyer window. */
export function unresolvedOutsideWindowPropertyIds(
  req: TourRequest
): string[] {
  return intendedTourPropertyIds(req).filter((id) => {
    const p = getProperty(id);
    if (!p?.showingWindow) return false;
    if (propertyOverlapsBuyerWindow(p, req.preferences)) return false;
    const accepted = req.buyerAcceptedOutsideWindowIds?.includes(id);
    return !accepted;
  });
}

export function isPartialConfirmation(
  req: Pick<
    TourRequest,
    | "selectedPropertyIds"
    | "excludedPropertyIds"
    | "separatelyScheduledIds"
    | "agentPropertyState"
    | "proposedItinerary"
    | "buyerAcceptedPartial"
    | "buyerAcceptedOutsideWindowIds"
  >
): boolean {
  if (req.buyerAcceptedPartial) return true;
  if (req.excludedPropertyIds.length > 0) return true;
  if (req.separatelyScheduledIds.length > 0) return true;
  if (req.buyerAcceptedOutsideWindowIds?.length) return true;

  const unavailable = Object.values(req.agentPropertyState).some((v) =>
    isUnavailableRow(v)
  );
  if (unavailable) return true;

  const itineraryIds = new Set(
    (req.proposedItinerary ?? []).map((s) => s.propertyId)
  );
  const intended = req.selectedPropertyIds.filter(
    (id) =>
      !req.excludedPropertyIds.includes(id) &&
      !req.separatelyScheduledIds.includes(id) &&
      !isUnavailableRow(req.agentPropertyState[id])
  );
  return intended.some((id) => !itineraryIds.has(id));
}

export function confirmationStatusLabel(req: TourRequest): string {
  if (req.status !== "confirmed") {
    return req.status;
  }
  return isPartialConfirmation(req) ? "confirmed_partial" : "confirmed";
}

export const UNAVAILABLE_REASON_LABELS: Record<UnavailableReason, string> = {
  seller_declined: "Seller declined",
  outside_buyer_hours: "Outside your hours",
  agent_unavailable: "Agent unavailable",
};

/** Buyer-facing status text for a property agent row. */
export function verificationDisplayLabel(
  row: PropertyAgentState | undefined
): string {
  if (!row || row.verification === "pending") {
    if (row?.waitingOnSellerApproval) return "Waiting on seller";
    return "Awaiting check";
  }
  if (row.verification === "available") {
    if (row.proposedStartMinutes == null) return "Available (pick a time)";
    return `Available · ${minutesToTimeLabel(row.proposedStartMinutes)}`;
  }
  const reason = row.unavailableReason
    ? UNAVAILABLE_REASON_LABELS[row.unavailableReason]
    : null;
  return reason ? `Unavailable — ${reason}` : "Unavailable";
}

/**
 * Normalize an availability patch: clear incompatible fields and refuse
 * Available when no in-window slot exists (or the chosen time is invalid).
 */
export function coerceAvailabilityPatch(
  propertyId: string,
  patch: Partial<PropertyAgentState>,
  preferences: TourPreferences,
  current: PropertyAgentState,
  agentState: Record<string, PropertyAgentState>
): Partial<PropertyAgentState> {
  const nextVerification = patch.verification ?? current.verification;
  const merged: PropertyAgentState = { ...current, ...patch };

  if (nextVerification === "pending") {
    return {
      ...patch,
      verification: "pending",
      proposedStartMinutes: null,
      unavailableReason: null,
      waitingOnSellerApproval:
        patch.waitingOnSellerApproval ?? current.waitingOnSellerApproval ?? false,
    };
  }

  if (nextVerification === "unavailable") {
    return {
      ...patch,
      verification: "unavailable",
      proposedStartMinutes: null,
      waitingOnSellerApproval: false,
      unavailableReason:
        patch.unavailableReason ??
        current.unavailableReason ??
        "seller_declined",
    };
  }

  // available
  const slots = getValidStartSlots(propertyId, preferences, {
    ...agentState,
    [propertyId]: { ...merged, verification: "available" },
  });

  if (slots.length === 0) {
    return {
      verification: "unavailable",
      unavailableReason: "outside_buyer_hours",
      proposedStartMinutes: null,
      waitingOnSellerApproval: false,
      notes:
        patch.notes ??
        "No time fits both the showing window and the buyer’s hours.",
    };
  }

  let start = patch.proposedStartMinutes;
  if (start == null) start = current.proposedStartMinutes ?? null;
  if (start == null || !slots.includes(start)) {
    start = slots[0] ?? null;
  }

  return {
    ...patch,
    verification: "available",
    proposedStartMinutes: start,
    unavailableReason: null,
    waitingOnSellerApproval: false,
  };
}

/** Compatibility wrapper — prefer canMarkAvailable from availability-slots. */
export function canMarkVerifiedAvailable(
  propertyId: string,
  preferences: TourPreferences,
  acceptedOutsideWindowIds: string[] = [],
  agentState: Record<string, PropertyAgentState> = {}
): boolean {
  void acceptedOutsideWindowIds;
  return canMarkAvailable(propertyId, preferences, agentState);
}

/**
 * Whether the request may be marked confirmed.
 * Outside-window stops block confirmation unless the buyer accepted those exceptions.
 */
export function evaluateCanConfirm(
  req: TourRequest | null,
  options: { acceptOutsideWindowIds?: string[] } = {}
): { ok: boolean; reason?: string } {
  if (!req) return { ok: false, reason: "No request" };
  if (req.status === "confirmed") {
    return { ok: false, reason: "Already confirmed" };
  }
  if (req.status === "cancelled") {
    return { ok: false, reason: "Request cancelled" };
  }
  if (!req.proposedItinerary?.length) {
    return { ok: false, reason: "No proposed itinerary" };
  }

  const acceptedOutside = new Set([
    ...(req.buyerAcceptedOutsideWindowIds ?? []),
    ...(options.acceptOutsideWindowIds ?? []),
  ]);

  for (const stop of req.proposedItinerary) {
    const row = req.agentPropertyState[stop.propertyId];
    const accepted = acceptedOutside.has(stop.propertyId);
    const outside = !itineraryStopWithinBuyerWindow(stop, req.preferences);

    if (!isFullyAvailable(row)) {
      return {
        ok: false,
        reason: "Blocked until required showing approvals are resolved",
      };
    }

    if (outside && !accepted) {
      return {
        ok: false,
        reason:
          "A proposed showing is outside the buyer window and has not been accepted as an exception",
      };
    }
  }

  return { ok: true };
}

/** Compatibility wrapper around coerceAvailabilityPatch. */
export function coerceVerificationForBuyerWindow(
  propertyId: string,
  patch: Partial<PropertyAgentState>,
  preferences: TourPreferences,
  acceptedOutsideWindowIds: string[] = [],
  current: PropertyAgentState = { verification: "pending" },
  agentState: Record<string, PropertyAgentState> = {}
): Partial<PropertyAgentState> {
  void acceptedOutsideWindowIds;
  return coerceAvailabilityPatch(
    propertyId,
    patch,
    preferences,
    current,
    agentState
  );
}
