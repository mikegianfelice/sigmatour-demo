import type { PropertyAgentState, TourRequest } from "./types";
import { getProperty } from "./fixtures";
import {
  canMarkVerifiedAvailable,
  propertyOverlapsBuyerWindow,
} from "./confirmation";
import { minutesToTimeLabel, timeStringToMinutes } from "./dates";

export const DEFAULT_DEMO_PROPERTY_IDS = [
  "salisbury",
  "piccadilly",
  "princess",
  "strand",
] as const;

/**
 * Deterministic verification map for the current fixtures + buyer window.
 * Outside-window homes stay outside_buyer_window (never verified available).
 */
export function buildMockVerificationMap(
  req: TourRequest
): Record<string, PropertyAgentState> {
  const next: Record<string, PropertyAgentState> = {
    ...req.agentPropertyState,
  };
  const accepted = req.buyerAcceptedOutsideWindowIds ?? [];

  for (const id of req.selectedPropertyIds) {
    if (req.excludedPropertyIds.includes(id)) continue;
    const p = getProperty(id);
    if (!p) continue;

    if (!p.showingWindow) {
      next[id] = {
        verification: "seller_approval_needed",
        notes:
          "Seller approval is still needed before this stop can be confirmed.",
      };
      continue;
    }

    if (
      propertyOverlapsBuyerWindow(p, req.preferences) ||
      accepted.includes(id)
    ) {
      next[id] = {
        verification: "verified_available",
        notes: `Available within your window (${p.showingWindow.label}).`,
      };
    } else {
      const start = timeStringToMinutes(req.preferences.earliestTime);
      const end = timeStringToMinutes(req.preferences.latestTime);
      const windowLabel =
        !Number.isNaN(start) && !Number.isNaN(end)
          ? `${minutesToTimeLabel(start)}–${minutesToTimeLabel(end)}`
          : "your requested hours";
      next[id] = {
        verification: "outside_buyer_window",
        notes: `Showing window ${p.showingWindow.label} is outside ${windowLabel}. Not marked available for this request unless you accept an exception.`,
      };
    }
  }

  return next;
}

export function verificationAllowsItineraryInclusion(
  propertyId: string,
  verification: PropertyAgentState["verification"] | undefined,
  preferences: TourRequest["preferences"],
  acceptedOutsideIds: string[] = []
): boolean {
  if (verification !== "verified_available") return false;
  return canMarkVerifiedAvailable(
    propertyId,
    preferences,
    acceptedOutsideIds
  );
}
