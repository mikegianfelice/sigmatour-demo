import type { AppState, TourRequest } from "./types";
import { CUSTOMER, getDefaultPreferences } from "./fixtures";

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
  };
}

export function loadState(): AppState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as AppState;
    return {
      ...createInitialState(),
      ...parsed,
      preferences: {
        ...getDefaultPreferences(),
        ...parsed.preferences,
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearState(): void {
  if (typeof window === "undefined") return;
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
    agentPropertyState: Object.fromEntries(
      partial.selectedPropertyIds.map((id) => [
        id,
        { verification: "pending" as const },
      ])
    ),
    agentNotes: "",
    proposedItinerary: null,
    buyerAcceptedPartial: false,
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
