import type { AppState, PropertyAgentState, TourRequest } from "./types";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  CUSTOMER,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";
import { refreshStaleTourDates } from "./dates";

/**
 * Exact prefills from earlier demos. Cleared on load when saved text still
 * matches one of these verbatim — never touch visitor-edited notes.
 */
export const LEGACY_DEFAULT_INSTRUCTIONS = [
  "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.",
  "I can see all four homes Saturday between 10 and 4 — Salisbury first if possible.",
] as const;

export function clearLegacyDefaultInstructions(instructions: string): string {
  return (LEGACY_DEFAULT_INSTRUCTIONS as readonly string[]).includes(
    instructions
  )
    ? ""
    : instructions;
}

/** Map legacy verification enums into the three-state model. */
export function normalizePropertyAgentState(
  raw: Partial<PropertyAgentState> | Record<string, unknown>
): PropertyAgentState {
  const record = raw as Record<string, unknown>;
  const v = String(record.verification ?? "pending");
  if (v === "available" || v === "verified_available") {
    return {
      verification: "available",
      proposedStartMinutes:
        typeof record.proposedStartMinutes === "number"
          ? record.proposedStartMinutes
          : null,
      waitingOnSellerApproval: false,
      unavailableReason: null,
      notes: typeof record.notes === "string" ? record.notes : undefined,
    };
  }
  if (
    v === "unavailable" ||
    v === "agent_unavailable" ||
    v === "outside_buyer_window"
  ) {
    const reason =
      (typeof record.unavailableReason === "string"
        ? record.unavailableReason
        : null) ??
      (v === "agent_unavailable"
        ? "agent_unavailable"
        : v === "outside_buyer_window"
          ? "outside_buyer_hours"
          : "seller_declined");
    return {
      verification: "unavailable",
      unavailableReason: reason as PropertyAgentState["unavailableReason"],
      proposedStartMinutes: null,
      waitingOnSellerApproval: false,
      notes: typeof record.notes === "string" ? record.notes : undefined,
    };
  }
  // pending, seller_approval_needed, or unknown
  return {
    verification: "pending",
    waitingOnSellerApproval:
      record.waitingOnSellerApproval === true || v === "seller_approval_needed",
    proposedStartMinutes: null,
    unavailableReason: null,
    notes: typeof record.notes === "string" ? record.notes : undefined,
  };
}

export const STORAGE_KEY = "sigmatour:v2";

export function createInitialState(): AppState {
  return {
    view: "buyer",
    buyerStep: "watchlist",
    selectedPropertyIds: [],
    preferences: getDefaultPreferences(),
    conflictResolutions: [],
    tourRequest: null,
    demoScenario: null,
    showingOverrides: null,
  };
}

/** Opening demo state: four homes selected, Saturday 10–4, all windows fit. */
export function createGuidedDemoState(): AppState {
  const base = createInitialState();
  const state: AppState = {
    ...base,
    selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
    preferences: {
      ...getDefaultPreferences(),
      earliestTime: "10:00",
      latestTime: "16:00",
      priorityPropertyId: "salisbury",
    },
    demoScenario: "default_all_fit",
    showingOverrides: { ...ALL_COMPATIBLE_SHOWING_OVERRIDES },
  };
  setShowingOverrides(state.showingOverrides);
  return state;
}

export function loadState(): AppState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createGuidedDemoState();
    }
    const parsed = JSON.parse(raw) as AppState;
    const preferences = refreshStaleTourDates({
      ...getDefaultPreferences(),
      ...parsed.preferences,
      instructions: clearLegacyDefaultInstructions(
        parsed.preferences?.instructions ?? ""
      ),
    });
    const tourRequest = parsed.tourRequest
      ? {
          ...createTourRequestDraft({
            selectedPropertyIds: parsed.tourRequest.selectedPropertyIds,
            preferences: refreshStaleTourDates({
              ...getDefaultPreferences(),
              ...parsed.tourRequest.preferences,
              instructions: clearLegacyDefaultInstructions(
                parsed.tourRequest.preferences?.instructions ?? ""
              ),
            }),
          }),
          ...parsed.tourRequest,
          preferences: refreshStaleTourDates({
            ...getDefaultPreferences(),
            ...parsed.tourRequest.preferences,
            instructions: clearLegacyDefaultInstructions(
              parsed.tourRequest.preferences?.instructions ?? ""
            ),
          }),
          provisionalOrder: parsed.tourRequest.provisionalOrder ?? [],
          buyerChangeRequestNote:
            parsed.tourRequest.buyerChangeRequestNote ?? null,
          buyerAcceptedOutsideWindowIds:
            parsed.tourRequest.buyerAcceptedOutsideWindowIds ?? [],
          agentPropertyState: Object.fromEntries(
            Object.entries(parsed.tourRequest.agentPropertyState ?? {}).map(
              ([id, row]) => [id, normalizePropertyAgentState(row)]
            )
          ),
        }
      : null;
    const state: AppState = {
      ...createInitialState(),
      ...parsed,
      preferences,
      showingOverrides: parsed.showingOverrides ?? null,
      tourRequest,
      // Always reopen on the buyer's Watched page; keep the rest of the session.
      view: "buyer",
      buyerStep: "watchlist",
    };
    setShowingOverrides(state.showingOverrides);
    return state;
  } catch {
    setShowingOverrides(null);
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === "undefined") return;
  setShowingOverrides(state.showingOverrides);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  setShowingOverrides(null);
  window.localStorage.removeItem(STORAGE_KEY);
}

export function createTourRequestDraft(
  partial: Partial<TourRequest> & {
    selectedPropertyIds: string[];
    preferences: TourRequest["preferences"];
  }
): TourRequest {
  const now = new Date().toISOString();
  return {
    id: `tour_${Date.now()}`,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    customer: CUSTOMER,
    conflictResolutions: [],
    excludedPropertyIds: [],
    separatelyScheduledIds: [],
    provisionalOrder: [],
    agentPropertyState: Object.fromEntries(
      partial.selectedPropertyIds.map((id) => [
        id,
        { verification: "pending" as const },
      ])
    ),
    agentNotes: "",
    buyerChangeRequestNote: null,
    proposedItinerary: null,
    buyerAcceptedPartial: false,
    buyerAcceptedOutsideWindowIds: [],
    submissionKey: null,
    lastSubmittedAt: null,
    ...partial,
  };
}

export function makeSubmissionKey(
  selectedPropertyIds: string[],
  preferences: TourRequest["preferences"]
): string {
  return [
    [...selectedPropertyIds].sort().join(","),
    preferences.preferredDate,
    preferences.earliestTime,
    preferences.latestTime,
    preferences.priorityPropertyId ?? "",
    preferences.contactMethod,
    preferences.instructions.trim(),
    preferences.workingWithAgent ? "1" : "0",
    preferences.agentIsHouseSigma === null
      ? ""
      : preferences.agentIsHouseSigma
        ? "1"
        : "0",
    preferences.houseSigmaAgentId ?? "",
  ].join("|");
}
