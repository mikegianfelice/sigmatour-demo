import { describe, expect, it, afterEach } from "vitest";
import { evaluateFeasibility, validatePreferences } from "./validation";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";
import { parseNaturalLanguage } from "./nl-parser";

const saturdayPrefs = {
  ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
  preferredDate: "2026-12-12",
  earliestTime: "10:00",
  latestTime: "16:00",
};

describe("validatePreferences", () => {
  it("rejects end time before start time", () => {
    const issues = validatePreferences(
      { ...saturdayPrefs, earliestTime: "16:00", latestTime: "10:00" },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.code === "end_before_start")).toBe(true);
  });

  it("rejects past dates", () => {
    const issues = validatePreferences(
      { ...saturdayPrefs, preferredDate: "2020-01-01" },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.code === "past_date")).toBe(true);
  });

  it("warns on 2 AM viewing requests", () => {
    const issues = validatePreferences(
      { ...saturdayPrefs, earliestTime: "02:00", latestTime: "04:00" },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.code === "outside_typical_hours")).toBe(true);
  });
});

describe("evaluateFeasibility — Saturday 10–4 default", () => {
  const ids = ["salisbury", "piccadilly", "princess", "strand"];

  afterEach(() => setShowingOverrides(null));

  it("marks Salisbury and Piccadilly compatible, Princess conflict, Strand unknown", () => {
    const result = evaluateFeasibility(ids, saturdayPrefs, [], {
      today: new Date("2026-12-08"),
    });
    const byId = Object.fromEntries(
      result.assessments.map((a) => [a.propertyId, a.feasibility])
    );
    expect(byId.salisbury).toBe("compatible");
    expect(byId.piccadilly).toBe("compatible");
    expect(byId.princess).toBe("conflict");
    expect(byId.strand).toBe("unknown_showing");
  });

  it("errors when no properties selected", () => {
    const result = evaluateFeasibility([], saturdayPrefs, [], {
      today: new Date("2026-12-08"),
    });
    expect(result.canProceed).toBe(false);
    expect(result.issues.some((i) => i.code === "no_properties")).toBe(true);
  });

  it("flags insufficient time for a narrow window", () => {
    const result = evaluateFeasibility(
      ["salisbury", "piccadilly", "strand"],
      { ...saturdayPrefs, earliestTime: "10:00", latestTime: "10:30" },
      [],
      { today: new Date("2026-12-08") }
    );
    expect(result.issues.some((i) => i.code === "insufficient_time")).toBe(
      true
    );
  });

  it("surfaces unknown agent availability when provided", () => {
    const result = evaluateFeasibility(
      ["salisbury"],
      saturdayPrefs,
      [],
      {
        today: new Date("2026-12-08"),
        agentUnavailableIds: ["salisbury"],
      }
    );
    expect(result.assessments[0]?.feasibility).toBe("unknown_agent");
  });

  it("never silently removes conflicting properties", () => {
    const result = evaluateFeasibility(ids, saturdayPrefs, [], {
      today: new Date("2026-12-08"),
    });
    expect(result.assessments.map((a) => a.propertyId).sort()).toEqual(
      [...ids].sort()
    );
  });

  it("marks all four compatible under the all-fit showing overrides", () => {
    setShowingOverrides(ALL_COMPATIBLE_SHOWING_OVERRIDES);
    const result = evaluateFeasibility(ids, saturdayPrefs, [], {
      today: new Date("2026-12-08"),
    });
    const byId = Object.fromEntries(
      result.assessments.map((a) => [a.propertyId, a.feasibility])
    );
    expect(byId.salisbury).toBe("compatible");
    expect(byId.piccadilly).toBe("compatible");
    expect(byId.princess).toBe("compatible");
    expect(byId.strand).toBe("compatible");
  });
});

describe("parseNaturalLanguage", () => {
  it("parses Saturday between 10 and 4 with Salisbury favourite", () => {
    const result = parseNaturalLanguage(
      "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.",
      { from: new Date("2026-12-08T12:00:00") }
    );
    expect(result.understood).toBe(true);
    expect(result.earliestTime).toBe("10:00");
    expect(result.latestTime).toBe("16:00");
    expect(result.priorityPropertyId).toBe("salisbury");
    expect(result.preferredDate).toBe("2026-12-12");
  });

  it("asks for manual fields when expression is unsupported", () => {
    const result = parseNaturalLanguage("asdf qwerty banana", {
      from: new Date("2026-12-08"),
    });
    expect(result.understood).toBe(false);
  });
});
