import type { ItineraryStop, PropertyAgentState, TourRequest } from "./types";
import { getProperty } from "./fixtures";
import { travelMinutesBetween } from "./visit-map";
import {
  canMarkAvailable,
  getValidStartSlots,
  isFullyAvailable,
} from "./availability-slots";
import { minutesToTimeLabel } from "./dates";

export const DEFAULT_DEMO_PROPERTY_IDS = [
  "salisbury",
  "piccadilly",
  "princess",
  "strand",
] as const;

function availableNotesFor(propertyId: string): string {
  const p = getProperty(propertyId);
  return p?.showingWindow
    ? `Available within your window (${p.showingWindow.label}).`
    : "Availability confirmed for this proposal.";
}

/**
 * Deterministic availability map for pending homes.
 * Explicit agent choices (available with a time, unavailable, or pending with
 * Waiting on seller) are preserved when still valid.
 */
export function buildMockVerificationMap(
  req: TourRequest
): Record<string, PropertyAgentState> {
  const next: Record<string, PropertyAgentState> = {
    ...req.agentPropertyState,
  };

  // First pass: keep / repair explicit choices
  for (const id of req.selectedPropertyIds) {
    if (req.excludedPropertyIds.includes(id)) continue;
    const current = req.agentPropertyState[id];
    if (!current) continue;

    if (current.verification === "unavailable") {
      next[id] = {
        ...current,
        unavailableReason: current.unavailableReason ?? "seller_declined",
        proposedStartMinutes: null,
        waitingOnSellerApproval: false,
        notes:
          current.notes && !/Available within/i.test(current.notes)
            ? current.notes
            : undefined,
      };
      continue;
    }

    if (
      current.verification === "pending" &&
      current.waitingOnSellerApproval
    ) {
      next[id] = {
        verification: "pending",
        waitingOnSellerApproval: true,
        proposedStartMinutes: null,
        unavailableReason: null,
        notes: "Waiting on seller approval before a time can be set.",
      };
      continue;
    }

    if (current.verification === "available") {
      const slots = getValidStartSlots(id, req.preferences, next);
      if (slots.length === 0) {
        next[id] = {
          verification: "unavailable",
          unavailableReason: "outside_buyer_hours",
          proposedStartMinutes: null,
          waitingOnSellerApproval: false,
          notes: "No time fits both the showing window and the buyer’s hours.",
        };
      } else {
        const start =
          current.proposedStartMinutes != null &&
          slots.includes(current.proposedStartMinutes)
            ? current.proposedStartMinutes
            : slots[0];
        next[id] = {
          verification: "available",
          proposedStartMinutes: start,
          unavailableReason: null,
          waitingOnSellerApproval: false,
          notes:
            current.notes && /Available within|Availability confirmed/i.test(current.notes)
              ? current.notes
              : availableNotesFor(id),
        };
      }
    }
  }

  // Second pass: fill remaining pending homes (not waiting on seller)
  for (const id of req.selectedPropertyIds) {
    if (req.excludedPropertyIds.includes(id)) continue;
    const p = getProperty(id);
    if (!p) continue;

    const current = next[id] ?? req.agentPropertyState[id];
    if (
      current?.verification === "available" ||
      current?.verification === "unavailable" ||
      (current?.verification === "pending" && current.waitingOnSellerApproval)
    ) {
      continue;
    }

    if (!p.showingWindow) {
      next[id] = {
        verification: "pending",
        waitingOnSellerApproval: true,
        proposedStartMinutes: null,
        unavailableReason: null,
        notes: "Waiting on seller approval before a time can be set.",
      };
      continue;
    }

    const slots = getValidStartSlots(id, req.preferences, next);
    if (slots.length === 0) {
      next[id] = {
        verification: "unavailable",
        unavailableReason: "outside_buyer_hours",
        proposedStartMinutes: null,
        waitingOnSellerApproval: false,
        notes: `Showing window ${p.showingWindow.label} does not fit the buyer’s hours.`,
      };
      continue;
    }

    next[id] = {
      verification: "available",
      proposedStartMinutes: slots[0],
      unavailableReason: null,
      waitingOnSellerApproval: false,
      notes: availableNotesFor(id),
    };
  }

  return next;
}

export function verificationAllowsItineraryInclusion(
  row: PropertyAgentState | undefined
): boolean {
  return isFullyAvailable(row);
}

/** Build itinerary stops from homes marked Available with a chosen start time. */
export function buildItineraryFromAvailability(
  propertyIds: string[],
  preferredDate: string,
  agentState: Record<string, PropertyAgentState>
): ItineraryStop[] {
  const available = propertyIds
    .filter((id) => isFullyAvailable(agentState[id]))
    .sort(
      (a, b) =>
        (agentState[a].proposedStartMinutes ?? 0) -
        (agentState[b].proposedStartMinutes ?? 0)
    );

  const stops: ItineraryStop[] = [];
  let lastId: string | null = null;

  for (const id of available) {
    const p = getProperty(id);
    if (!p) continue;
    const start = agentState[id].proposedStartMinutes!;
    const end = start + p.estimatedViewingMinutes;
    const travel =
      lastId == null ? null : travelMinutesBetween(lastId, id);

    stops.push({
      propertyId: id,
      proposedStart: `${preferredDate} ${minutesToTimeLabel(start)}`,
      proposedEnd: `${preferredDate} ${minutesToTimeLabel(end)}`,
      travelFromPreviousMinutes: travel,
      notes: p.showingWindow
        ? `Fits ${p.showingWindow.label}`
        : "Availability confirmed for this proposal",
    });
    lastId = id;
  }

  return stops;
}

export { canMarkAvailable };
