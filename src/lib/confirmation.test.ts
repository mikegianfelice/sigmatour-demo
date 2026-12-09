import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  canMarkVerifiedAvailable,
  coerceVerificationForBuyerWindow,
  confirmationStatusLabel,
  evaluateCanConfirm,
  isPartialConfirmation,
  itineraryStopWithinBuyerWindow,
  parseProposedTimeMinutes,
  propertyOverlapsBuyerWindow,
} from "./confirmation";
import { buildMockVerificationMap } from "./demo-path";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  getDefaultPreferences,
  getProperty,
  setShowingOverrides,
  STATUS_LABELS,
} from "./fixtures";
import { createTourRequestDraft } from "./storage";

const saturdayPrefs = {
  ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
  preferredDate: "2026-12-12",
  earliestTime: "10:00",
  latestTime: "16:00",
  alternativeDate: "2026-12-13",
};

describe("outside-window confirmation rules", () => {
  beforeEach(() => setShowingOverrides(null));
  afterEach(() => setShowingOverrides(null));

  it("parses AM/PM itinerary times", () => {
    expect(parseProposedTimeMinutes("2026-12-12 5:00 PM")).toBe(17 * 60);
    expect(parseProposedTimeMinutes("2026-12-12 10:00 AM")).toBe(10 * 60);
  });

  it("detects Princess as outside Saturday 10–4", () => {
    const princess = getProperty("princess")!;
    expect(propertyOverlapsBuyerWindow(princess, saturdayPrefs)).toBe(false);
    expect(
      propertyOverlapsBuyerWindow(getProperty("salisbury")!, saturdayPrefs)
    ).toBe(true);
  });

  it("treats a 5:00 PM stop as outside the buyer window", () => {
    expect(
      itineraryStopWithinBuyerWindow(
        {
          propertyId: "princess",
          proposedStart: "2026-12-12 5:00 PM",
          proposedEnd: "2026-12-12 5:30 PM",
          travelFromPreviousMinutes: 10,
          notes: "",
        },
        saturdayPrefs
      )
    ).toBe(false);
  });

  it("blocks confirmation when an itinerary stop is outside the buyer window", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "princess"],
      preferences: saturdayPrefs,
      status: "changes_proposed",
      agentPropertyState: {
        salisbury: { verification: "verified_available" },
        princess: { verification: "verified_available" },
      },
      proposedItinerary: [
        {
          propertyId: "salisbury",
          proposedStart: "2026-12-12 10:00 AM",
          proposedEnd: "2026-12-12 10:30 AM",
          travelFromPreviousMinutes: null,
          notes: "",
        },
        {
          propertyId: "princess",
          proposedStart: "2026-12-12 5:00 PM",
          proposedEnd: "2026-12-12 5:30 PM",
          travelFromPreviousMinutes: 10,
          notes: "",
        },
      ],
    });

    expect(evaluateCanConfirm(req).ok).toBe(false);
    expect(
      evaluateCanConfirm(req, { acceptOutsideWindowIds: ["princess"] }).ok
    ).toBe(true);
  });

  it("blocks confirmation while verification is outside_buyer_window without exception", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["princess"],
      preferences: saturdayPrefs,
      status: "changes_proposed",
      agentPropertyState: {
        princess: { verification: "outside_buyer_window" },
      },
      proposedItinerary: [
        {
          propertyId: "princess",
          proposedStart: "2026-12-12 5:00 PM",
          proposedEnd: "2026-12-12 5:30 PM",
          travelFromPreviousMinutes: null,
          notes: "",
        },
      ],
    });
    expect(evaluateCanConfirm(req).ok).toBe(false);
  });

  it("allows confirmation for in-window stops only", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "piccadilly", "princess"],
      preferences: saturdayPrefs,
      status: "changes_proposed",
      agentPropertyState: {
        salisbury: { verification: "verified_available" },
        piccadilly: { verification: "verified_available" },
        princess: { verification: "outside_buyer_window" },
      },
      proposedItinerary: [
        {
          propertyId: "salisbury",
          proposedStart: "2026-12-12 10:00 AM",
          proposedEnd: "2026-12-12 10:30 AM",
          travelFromPreviousMinutes: null,
          notes: "",
        },
        {
          propertyId: "piccadilly",
          proposedStart: "2026-12-12 12:00 PM",
          proposedEnd: "2026-12-12 12:35 PM",
          travelFromPreviousMinutes: 8,
          notes: "",
        },
      ],
    });
    expect(evaluateCanConfirm(req).ok).toBe(true);
    expect(isPartialConfirmation(req)).toBe(true);
  });
});

describe("partial confirmation label", () => {
  it("labels partial confirmed tours distinctly", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
      preferences: saturdayPrefs,
      status: "confirmed",
      buyerAcceptedPartial: true,
      excludedPropertyIds: [],
      separatelyScheduledIds: [],
      agentPropertyState: {
        salisbury: { verification: "verified_available" },
        piccadilly: { verification: "verified_available" },
        princess: { verification: "outside_buyer_window" },
        strand: { verification: "unavailable" },
      },
      proposedItinerary: [
        {
          propertyId: "salisbury",
          proposedStart: "2026-12-12 10:00 AM",
          proposedEnd: "2026-12-12 10:30 AM",
          travelFromPreviousMinutes: null,
          notes: "",
        },
      ],
    });

    expect(confirmationStatusLabel(req)).toBe("confirmed_partial");
    expect(STATUS_LABELS[confirmationStatusLabel(req)]).toBe(
      "Confirmed (partial)"
    );
  });

  it("keeps full confirmation label when every intended home is included", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "piccadilly"],
      preferences: saturdayPrefs,
      status: "confirmed",
      buyerAcceptedPartial: false,
      agentPropertyState: {
        salisbury: { verification: "verified_available" },
        piccadilly: { verification: "verified_available" },
      },
      proposedItinerary: [
        {
          propertyId: "salisbury",
          proposedStart: "2026-12-12 10:00 AM",
          proposedEnd: "2026-12-12 10:30 AM",
          travelFromPreviousMinutes: null,
          notes: "",
        },
        {
          propertyId: "piccadilly",
          proposedStart: "2026-12-12 12:00 PM",
          proposedEnd: "2026-12-12 12:35 PM",
          travelFromPreviousMinutes: 8,
          notes: "",
        },
      ],
    });
    expect(confirmationStatusLabel(req)).toBe("confirmed");
    expect(isPartialConfirmation(req)).toBe(false);
  });
});

describe("all-compatible scenario overrides", () => {
  afterEach(() => setShowingOverrides(null));

  it("makes all four homes overlap Saturday 10–4", () => {
    setShowingOverrides(ALL_COMPATIBLE_SHOWING_OVERRIDES);
    for (const id of ["salisbury", "piccadilly", "princess", "strand"]) {
      expect(
        propertyOverlapsBuyerWindow(getProperty(id)!, saturdayPrefs),
        id
      ).toBe(true);
    }
  });
});

describe("buildMockVerificationMap preserves explicit agent choices", () => {
  beforeEach(() => setShowingOverrides(null));
  afterEach(() => setShowingOverrides(null));

  it("keeps Strand verified_available instead of resetting seller approval", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "strand"],
      preferences: saturdayPrefs,
      status: "under_review",
      agentPropertyState: {
        salisbury: { verification: "pending" },
        strand: {
          verification: "verified_available",
          notes: "Availability confirmed for this proposal.",
        },
      },
    });
    const map = buildMockVerificationMap(req);
    expect(map.strand?.verification).toBe("verified_available");
    expect(map.strand?.notes).toMatch(/Availability confirmed/i);
    expect(map.salisbury?.verification).toBe("verified_available");
  });

  it("still coerces outside-window verified_available without buyer exception", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["princess"],
      preferences: saturdayPrefs,
      status: "under_review",
      agentPropertyState: {
        princess: { verification: "verified_available" },
      },
    });
    const map = buildMockVerificationMap(req);
    expect(map.princess?.verification).toBe("outside_buyer_window");
  });
});

describe("coerceVerificationForBuyerWindow", () => {
  beforeEach(() => setShowingOverrides(null));
  afterEach(() => setShowingOverrides(null));

  it("rejects verified_available for Princess on Saturday 10–4", () => {
    expect(canMarkVerifiedAvailable("princess", saturdayPrefs)).toBe(false);
    const coerced = coerceVerificationForBuyerWindow(
      "princess",
      { verification: "verified_available" },
      saturdayPrefs
    );
    expect(coerced.verification).toBe("outside_buyer_window");
  });

  it("allows verified_available after buyer accepts the exception", () => {
    expect(
      canMarkVerifiedAvailable("princess", saturdayPrefs, ["princess"])
    ).toBe(true);
    const coerced = coerceVerificationForBuyerWindow(
      "princess",
      { verification: "verified_available" },
      saturdayPrefs,
      ["princess"]
    );
    expect(coerced.verification).toBe("verified_available");
  });

  it("allows verified_available for unknown Strand showings", () => {
    expect(canMarkVerifiedAvailable("strand", saturdayPrefs)).toBe(true);
    const coerced = coerceVerificationForBuyerWindow(
      "strand",
      { verification: "verified_available" },
      saturdayPrefs
    );
    expect(coerced.verification).toBe("verified_available");
  });
});
