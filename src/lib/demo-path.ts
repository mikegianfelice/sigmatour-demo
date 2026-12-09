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

function outsideWindowNotes(
  showingLabel: string,
  preferences: TourRequest["preferences"]
): string {
  const start = timeStringToMinutes(preferences.earliestTime);
  const end = timeStringToMinutes(preferences.latestTime);
  const windowLabel =
    !Number.isNaN(start) && !Number.isNaN(end)
      ? `${minutesToTimeLabel(start)}–${minutesToTimeLabel(end)}`
      : "your requested hours";
  return `Showing window ${showingLabel} is outside ${windowLabel}. Not marked available for this request unless you accept an exception.`;
}

/**
 * Deterministic verification map for pending homes.
 * Explicit agent choices (anything other than pending) are preserved, except
 * verified_available is still coerced away when the known window misses the
 * buyer window and the buyer has not accepted that exception.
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

    const current = req.agentPropertyState[id];
    const hasExplicitChoice =
      current?.verification && current.verification !== "pending";

    if (hasExplicitChoice) {
      if (
        current.verification === "verified_available" &&
        !canMarkVerifiedAvailable(id, req.preferences, accepted)
      ) {
        next[id] = {
          verification: "outside_buyer_window",
          notes: p.showingWindow
            ? outsideWindowNotes(p.showingWindow.label, req.preferences)
            : current.notes,
        };
      } else {
        // Keep the agent's manual decision and notes as-is.
        next[id] = { ...current };
      }
      continue;
    }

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
      next[id] = {
        verification: "outside_buyer_window",
        notes: outsideWindowNotes(p.showingWindow.label, req.preferences),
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
