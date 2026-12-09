import type {
  AgentVerification,
  ItineraryStop,
  Property,
  PropertyAgentState,
  TourPreferences,
  TourRequest,
} from "./types";
import { getProperty } from "./fixtures";
import { minutesToTimeLabel, timeStringToMinutes } from "./dates";

/**
 * Parse "YYYY-MM-DD h:mm AM/PM" (or 24h) from an itinerary stop label.
 * Returns minutes from midnight, or NaN if unparseable.
 */
export function parseProposedTimeMinutes(proposed: string): number {
  const ampm = proposed.match(
    /(\d{1,2}):(\d{2})\s*(AM|PM)\b/i
  );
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

export function intendedTourPropertyIds(req: TourRequest): string[] {
  const unavailable = new Set(
    Object.entries(req.agentPropertyState)
      .filter(([, v]) =>
        ["unavailable", "agent_unavailable"].includes(v.verification)
      )
      .map(([id]) => id)
  );
  return req.selectedPropertyIds.filter(
    (id) =>
      !req.excludedPropertyIds.includes(id) &&
      !req.separatelyScheduledIds.includes(id) &&
      !unavailable.has(id)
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
    ["unavailable", "agent_unavailable"].includes(v.verification)
  );
  if (unavailable) return true;

  const itineraryIds = new Set(
    (req.proposedItinerary ?? []).map((s) => s.propertyId)
  );
  const intended = req.selectedPropertyIds.filter(
    (id) =>
      !req.excludedPropertyIds.includes(id) &&
      !req.separatelyScheduledIds.includes(id) &&
      !["unavailable", "agent_unavailable"].includes(
        req.agentPropertyState[id]?.verification ?? ""
      )
  );
  return intended.some((id) => !itineraryIds.has(id));
}

export function confirmationStatusLabel(req: TourRequest): string {
  if (req.status !== "confirmed") {
    return req.status;
  }
  return isPartialConfirmation(req) ? "confirmed_partial" : "confirmed";
}

/**
 * Prevent marking a known outside-window home as verified available for the
 * buyer's window unless the buyer has explicitly accepted that exception.
 */
export function coerceVerificationForBuyerWindow(
  propertyId: string,
  patch: Partial<PropertyAgentState>,
  preferences: TourPreferences,
  acceptedOutsideWindowIds: string[] = []
): Partial<PropertyAgentState> {
  if (patch.verification !== "verified_available") {
    return patch;
  }

  const property = getProperty(propertyId);
  if (!property?.showingWindow) {
    // Unknown showings may be marked verified after simulated seller approval.
    return patch;
  }

  if (propertyOverlapsBuyerWindow(property, preferences)) {
    return patch;
  }

  if (acceptedOutsideWindowIds.includes(propertyId)) {
    return patch;
  }

  const { start, end } = buyerWindowMinutes(preferences);
  const windowLabel =
    !Number.isNaN(start) && !Number.isNaN(end)
      ? `${minutesToTimeLabel(start)}–${minutesToTimeLabel(end)}`
      : "the buyer window";

  return {
    ...patch,
    verification: "outside_buyer_window" as AgentVerification,
    notes:
      patch.notes ??
      `Not verified for buyer window — mock showing ${property.showingWindow.label} is outside ${windowLabel}. Keep as conflict or propose an alternative the buyer must accept.`,
  };
}

/** Whether Verified available is a valid selection for this property + window. */
export function canMarkVerifiedAvailable(
  propertyId: string,
  preferences: TourPreferences,
  acceptedOutsideWindowIds: string[] = []
): boolean {
  const property = getProperty(propertyId);
  if (!property) return false;
  if (!property.showingWindow) return true;
  if (propertyOverlapsBuyerWindow(property, preferences)) return true;
  return acceptedOutsideWindowIds.includes(propertyId);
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
    const v = req.agentPropertyState[stop.propertyId]?.verification;
    const accepted = acceptedOutside.has(stop.propertyId);
    const outside = !itineraryStopWithinBuyerWindow(
      stop,
      req.preferences
    );

    if (
      !v ||
      v === "pending" ||
      v === "seller_approval_needed" ||
      v === "unavailable" ||
      v === "agent_unavailable"
    ) {
      return {
        ok: false,
        reason:
          "Blocked until required showing approvals are resolved",
      };
    }

    if (v === "outside_buyer_window" && !accepted) {
      return {
        ok: false,
        reason:
          "Outside-window showing still needs an explicit buyer exception",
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
