import { describe, expect, it, afterEach } from "vitest";
import { buildTourPlanText } from "./tour-plan";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";
import { evaluateFeasibility } from "./validation";

const saturdayPrefs = {
  ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
  preferredDate: "2026-12-12",
  earliestTime: "10:00",
  latestTime: "16:00",
  workingWithAgent: true,
  agentIsHouseSigma: false,
  houseSigmaAgentId: null,
};

describe("buildTourPlanText", () => {
  afterEach(() => setShowingOverrides(null));

  it("lists each home with MLS number and listing link", () => {
    setShowingOverrides(ALL_COMPATIBLE_SHOWING_OVERRIDES);
    const ids = ["salisbury", "piccadilly", "princess", "strand"];
    const feasibility = evaluateFeasibility(ids, saturdayPrefs, [], {
      today: new Date("2026-12-08"),
    });
    const text = buildTourPlanText({
      selectedPropertyIds: ids,
      preferences: saturdayPrefs,
      conflictResolutions: [],
      feasibility,
    });

    expect(text).toContain(
      "449 Salisbury Street, London — MLS X14239566"
    );
    expect(text).toContain(
      "https://demo.sigmatour.invalid/listings/X14239566"
    );
    expect(text).toContain(
      "665 Piccadilly Street, London — MLS X14230112"
    );
    expect(text).toContain(
      "https://demo.sigmatour.invalid/listings/X14230112"
    );
    expect(text).toContain(
      "1178 Princess Avenue, London — MLS X14216938"
    );
    expect(text).toContain(
      "https://demo.sigmatour.invalid/listings/X14216938"
    );
    expect(text).toContain("760 Strand Street, London — MLS X14204242");
    expect(text).toContain(
      "https://demo.sigmatour.invalid/listings/X14204242"
    );
  });
});
