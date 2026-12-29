import { describe, expect, it } from "vitest";
import { preferencesAfterSelectionChange } from "./selection-sync";
import { getDefaultPreferences } from "./fixtures";

const basePrefs = {
  ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
  priorityPropertyId: "salisbury" as string | null,
  instructions: "Please start at Piccadilly if possible.",
};

describe("preferencesAfterSelectionChange", () => {
  it("clears priority when the priority home is deselected", () => {
    const next = preferencesAfterSelectionChange(basePrefs, [
      "piccadilly",
      "princess",
      "strand",
    ]);
    expect(next.priorityPropertyId).toBeNull();
  });

  it("keeps custom instructions when a home is deselected", () => {
    const next = preferencesAfterSelectionChange(basePrefs, [
      "piccadilly",
      "princess",
      "strand",
    ]);
    expect(next.instructions).toBe("Please start at Piccadilly if possible.");
  });

  it("keeps priority when another home is deselected", () => {
    const next = preferencesAfterSelectionChange(basePrefs, [
      "salisbury",
      "piccadilly",
      "princess",
    ]);
    expect(next.priorityPropertyId).toBe("salisbury");
    expect(next.instructions).toBe("Please start at Piccadilly if possible.");
  });
});
