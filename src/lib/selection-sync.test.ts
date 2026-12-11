import { describe, expect, it } from "vitest";
import {
  GUIDED_DEFAULT_INSTRUCTIONS,
  isUntouchedDefaultNoteReferencing,
  preferencesAfterSelectionChange,
} from "./selection-sync";
import { getDefaultPreferences } from "./fixtures";

const basePrefs = {
  ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
  priorityPropertyId: "salisbury" as string | null,
  instructions: GUIDED_DEFAULT_INSTRUCTIONS,
};

describe("preferencesAfterSelectionChange", () => {
  it("clears priority when the priority home is deselected", () => {
    const next = preferencesAfterSelectionChange(
      basePrefs,
      ["piccadilly", "princess", "strand"],
      ["salisbury"]
    );
    expect(next.priorityPropertyId).toBeNull();
  });

  it("clears untouched default note that names the deselected home", () => {
    const next = preferencesAfterSelectionChange(
      basePrefs,
      ["piccadilly", "princess", "strand"],
      ["salisbury"]
    );
    expect(next.instructions).toBe("");
  });

  it("does not overwrite a custom note when deselecting", () => {
    const next = preferencesAfterSelectionChange(
      {
        ...basePrefs,
        instructions: "Please start at Piccadilly if possible.",
      },
      ["piccadilly", "princess", "strand"],
      ["salisbury"]
    );
    expect(next.instructions).toBe("Please start at Piccadilly if possible.");
    expect(next.priorityPropertyId).toBeNull();
  });

  it("keeps priority when another home is deselected", () => {
    const next = preferencesAfterSelectionChange(
      basePrefs,
      ["salisbury", "piccadilly", "princess"],
      ["strand"]
    );
    expect(next.priorityPropertyId).toBe("salisbury");
    expect(next.instructions).toBe(GUIDED_DEFAULT_INSTRUCTIONS);
  });
});

describe("isUntouchedDefaultNoteReferencing", () => {
  it("matches the guided Salisbury favourite note", () => {
    expect(
      isUntouchedDefaultNoteReferencing(GUIDED_DEFAULT_INSTRUCTIONS, "Salisbury")
    ).toBe(true);
    expect(
      isUntouchedDefaultNoteReferencing(
        "Custom note mentioning Salisbury",
        "Salisbury"
      )
    ).toBe(false);
  });
});
