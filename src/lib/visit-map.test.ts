import { describe, expect, it } from "vitest";
import { ALL_COMPATIBLE_SHOWING_OVERRIDES, setShowingOverrides } from "./fixtures";
import { evaluateFeasibility } from "./validation";
import { getDefaultPreferences } from "./fixtures";
import {
  estimateTourTimeBreakdown,
  formatVisitLeg,
  latLonToMercatorNormalized,
  projectToVisitMap,
  travelKmBetween,
  travelMinutesBetween,
  VISIT_MAP,
} from "./visit-map";

describe("visit map projection", () => {
  it("maps world mercator so north-west is smaller y than south-east", () => {
    const nw = latLonToMercatorNormalized(VISIT_MAP.north, VISIT_MAP.west);
    const se = latLonToMercatorNormalized(VISIT_MAP.south, VISIT_MAP.east);
    expect(nw.x).toBeLessThan(se.x);
    expect(nw.y).toBeLessThan(se.y);
  });

  it("places each sample home inside the baked basemap", () => {
    const homes = [
      { id: "salisbury", lat: 43.0012518, lon: -81.2183681 },
      { id: "piccadilly", lat: 42.9993985, lon: -81.2346254 },
      { id: "princess", lat: 42.9989749, lon: -81.2125748 },
      { id: "strand", lat: 43.0020783, lon: -81.2207953 },
    ];

    for (const home of homes) {
      const { x, y } = projectToVisitMap(home.lat, home.lon);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(VISIT_MAP.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(VISIT_MAP.height);
    }
  });

  it("keeps relative street positions: Piccadilly west, Princess east, Strand north of Salisbury", () => {
    const salisbury = projectToVisitMap(43.0012518, -81.2183681);
    const piccadilly = projectToVisitMap(42.9993985, -81.2346254);
    const princess = projectToVisitMap(42.9989749, -81.2125748);
    const strand = projectToVisitMap(43.0020783, -81.2207953);

    expect(piccadilly.x).toBeLessThan(salisbury.x);
    expect(salisbury.x).toBeLessThan(princess.x);
    expect(strand.y).toBeLessThan(salisbury.y);
    expect(strand.x).toBeLessThan(salisbury.x);
    // Close pair stays distinct for readable pins
    const dist = Math.hypot(salisbury.x - strand.x, salisbury.y - strand.y);
    expect(dist).toBeGreaterThan(40);
  });
});

describe("drive / view totals", () => {
  it("uses the saved OSRM minute and km pairs", () => {
    expect(travelMinutesBetween("salisbury", "piccadilly")).toBe(4);
    expect(travelKmBetween("salisbury", "piccadilly")).toBe(2.0);
    expect(travelMinutesBetween("salisbury", "strand")).toBe(1);
    expect(travelKmBetween("princess", "strand")).toBe(4.3);
    expect(travelMinutesBetween("salisbury", "princess")).toBe(8);
  });

  it("computes 15 driving + 125 viewing for Salisbury → Piccadilly → Strand → Princess", () => {
    const order = ["salisbury", "piccadilly", "strand", "princess"];
    const breakdown = estimateTourTimeBreakdown(order);
    expect(breakdown.drivingMinutes).toBe(15);
    expect(breakdown.viewingMinutes).toBe(125);
    expect(breakdown.totalMinutes).toBe(140);
    expect(breakdown.legs.map(formatVisitLeg)).toEqual([
      "Salisbury to Piccadilly: 4 min, 2.0 km",
      "Piccadilly to Strand: 3 min, 1.6 km",
      "Strand to Princess: 8 min, 4.3 km",
    ]);
  });

  it("returns viewing only for a single home", () => {
    const breakdown = estimateTourTimeBreakdown(["salisbury"]);
    expect(breakdown.legs).toEqual([]);
    expect(breakdown.drivingMinutes).toBe(0);
    expect(breakdown.viewingMinutes).toBe(30);
    expect(breakdown.totalMinutes).toBe(30);
  });

  it("matches evaluateFeasibility total for the all-fit provisional order", () => {
    setShowingOverrides(ALL_COMPATIBLE_SHOWING_OVERRIDES);
    try {
      const prefs = {
        ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
        preferredDate: "2026-12-12",
        earliestTime: "10:00",
        latestTime: "16:00",
      };
      const result = evaluateFeasibility(
        ["salisbury", "piccadilly", "princess", "strand"],
        prefs,
        [],
        { today: new Date("2026-12-08") }
      );
      expect(result.provisionalOrder).toEqual([
        "salisbury",
        "piccadilly",
        "strand",
        "princess",
      ]);
      const breakdown = estimateTourTimeBreakdown(result.provisionalOrder);
      expect(result.totalEstimatedMinutes).toBe(breakdown.totalMinutes);
      expect(breakdown.totalMinutes).toBe(140);
    } finally {
      setShowingOverrides(null);
    }
  });
});
