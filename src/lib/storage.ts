import type { AppState, TourRequest } from "./types";
import {
  CUSTOMER,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";

export const STORAGE_KEY = "sigmatour:v1";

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

export function loadState(): AppState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setShowingOverrides(null);
      return createInitialState();
    }
    const parsed = JSON.parse(raw) as AppState;
    const state: AppState = {
      ...createInitialState(),
      ...parsed,
      preferences: {
        ...getDefaultPreferences(),
        ...parsed.preferences,
      },
      showingOverrides: parsed.showingOverrides ?? null,
      tourRequest: parsed.tourRequest
        ? {
            ...createTourRequestDraft({
              selectedPropertyIds: parsed.tourRequest.selectedPropertyIds,
              preferences: {
                ...getDefaultPreferences(),
                ...parsed.tourRequest.preferences,
              },
            }),
            ...parsed.tourRequest,
            provisionalOrder: parsed.tourRequest.provisionalOrder ?? [],
            buyerChangeRequestNote:
              parsed.tourRequest.buyerChangeRequestNote ?? null,
            buyerAcceptedOutsideWindowIds:
              parsed.tourRequest.buyerAcceptedOutsideWindowIds ?? [],
          }
        : null,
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
  ].join("|");
}
