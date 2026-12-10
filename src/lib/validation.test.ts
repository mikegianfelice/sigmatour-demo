import { describe, expect, it, afterEach } from "vitest";
import { evaluateFeasibility, validatePreferences } from "./validation";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";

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

  it("requires a HouseSigma agent when that path is selected", () => {
    const issues = validatePreferences(
      {
        ...saturdayPrefs,
        workingWithAgent: true,
        agentIsHouseSigma: true,
        houseSigmaAgentId: null,
      },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.code === "housesigma_agent_required")).toBe(
      true
    );
  });

  it("allows HouseSigma path once an agent is selected", () => {
    const issues = validatePreferences(
      {
        ...saturdayPrefs,
        workingWithAgent: true,
        agentIsHouseSigma: true,
        houseSigmaAgentId: "hs_jordan_hale",
      },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.severity === "error")).toBe(false);
  });

  it("requires answering whether the agent is with HouseSigma", () => {
    const issues = validatePreferences(
      {
        ...saturdayPrefs,
        workingWithAgent: true,
        agentIsHouseSigma: null,
        houseSigmaAgentId: null,
      },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.code === "agent_housesigma_required")).toBe(
      true
    );
  });

  it("allows outside-agent path without a HouseSigma selection", () => {
    const issues = validatePreferences(
      {
        ...saturdayPrefs,
        workingWithAgent: true,
        agentIsHouseSigma: false,
        houseSigmaAgentId: null,
      },
      new Date("2026-12-08")
    );
    expect(issues.some((i) => i.severity === "error")).toBe(false);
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
