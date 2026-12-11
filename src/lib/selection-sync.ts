import type { TourPreferences } from "./types";
import { getProperty } from "./fixtures";

/** Default guided-demo note — references Salisbury as favourite. */
export const GUIDED_DEFAULT_INSTRUCTIONS =
  "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.";

/** All-compatible sample note — also references Salisbury. */
export const ALL_COMPATIBLE_INSTRUCTIONS =
  "I can see all four homes Saturday between 10 and 4 — Salisbury first if possible.";

const KNOWN_DEFAULT_INSTRUCTIONS = [
  GUIDED_DEFAULT_INSTRUCTIONS,
  ALL_COMPATIBLE_INSTRUCTIONS,
] as const;

export function isUntouchedDefaultNoteReferencing(
  instructions: string,
  shortName: string
): boolean {
  return (
    KNOWN_DEFAULT_INSTRUCTIONS.includes(
      instructions as (typeof KNOWN_DEFAULT_INSTRUCTIONS)[number]
    ) && instructions.includes(shortName)
  );
}

/**
 * After selection changes: drop priority that is no longer selected, and clear
 * untouched default notes that still name a deselected home.
 */
export function preferencesAfterSelectionChange(
  preferences: TourPreferences,
  selectedPropertyIds: string[],
  removedIds: string[]
): TourPreferences {
  let next: TourPreferences = { ...preferences };

  if (
    next.priorityPropertyId &&
    !selectedPropertyIds.includes(next.priorityPropertyId)
  ) {
    next = { ...next, priorityPropertyId: null };
  }

  for (const id of removedIds) {
    const shortName = getProperty(id)?.shortName;
    if (!shortName) continue;
    if (isUntouchedDefaultNoteReferencing(next.instructions, shortName)) {
      next = { ...next, instructions: "" };
      break;
    }
  }

  return next;
}
