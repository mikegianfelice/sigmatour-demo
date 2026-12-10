import { describe, expect, it, afterEach } from "vitest";
import {
  canMarkAvailable,
  getValidStartSlots,
  overlappingAvailabilityWindow,
} from "./availability-slots";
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

describe("availability slots", () => {
  afterEach(() => setShowingOverrides(null));

  it("finds buyer ∩ showing overlap for Salisbury", () => {
    const window = overlappingAvailabilityWindow("salisbury", saturdayPrefs);
    expect(window).toEqual({ start: 10 * 60, end: 12 * 60 });
  });

  it("returns no slots for Princess on Saturday 10–4", () => {
    expect(getValidStartSlots("princess", saturdayPrefs)).toEqual([]);
    expect(canMarkAvailable("princess", saturdayPrefs)).toBe(false);
  });

  it("returns no slots for Strand without a showing window", () => {
    expect(getValidStartSlots("strand", saturdayPrefs)).toEqual([]);
    expect(canMarkAvailable("strand", saturdayPrefs)).toBe(false);
  });

  it("offers 15-minute Salisbury starts that fit a 30-minute visit", () => {
    const slots = getValidStartSlots("salisbury", saturdayPrefs);
    expect(slots[0]).toBe(10 * 60);
    expect(slots[slots.length - 1]).toBe(11 * 60 + 30);
    expect(slots.every((s) => s % 15 === 0)).toBe(true);
  });

  it("excludes slots that overlap another available stop", () => {
    // Artificial taken interval inside Salisbury's morning window (35 min visit)
    const overlapping = getValidStartSlots(
      "salisbury",
      saturdayPrefs,
      {
        other: {
          verification: "available",
          proposedStartMinutes: 10 * 60 + 15,
        },
      },
      { exceptPropertyId: "salisbury" }
    );
    expect(overlapping).not.toContain(10 * 60);
    expect(overlapping).not.toContain(10 * 60 + 15);
    expect(overlapping).toContain(11 * 60);
  });

  it("allows Princess under all-fit overrides", () => {
    setShowingOverrides(ALL_COMPATIBLE_SHOWING_OVERRIDES);
    const slots = getValidStartSlots("princess", saturdayPrefs);
    expect(slots[0]).toBe(15 * 60);
    expect(canMarkAvailable("princess", saturdayPrefs)).toBe(true);
  });
});
