import type { TourPreferences } from "./types";

/**
 * After selection changes: drop priority that is no longer selected.
 */
export function preferencesAfterSelectionChange(
  preferences: TourPreferences,
  selectedPropertyIds: string[]
): TourPreferences {
  if (
    preferences.priorityPropertyId &&
    !selectedPropertyIds.includes(preferences.priorityPropertyId)
  ) {
    return { ...preferences, priorityPropertyId: null };
  }
  return preferences;
}
