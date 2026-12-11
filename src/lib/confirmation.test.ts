import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  canMarkVerifiedAvailable,
  coerceAvailabilityPatch,
  confirmationStatusLabel,
  evaluateCanConfirm,
  isPartialConfirmation,
  itineraryStopWithinBuyerWindow,
  parseProposedTimeMinutes,
  propertyOverlapsBuyerWindow,
  verificationDisplayLabel,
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
        salisbury: {
          verification: "available",
          proposedStartMinutes: 10 * 60,
        },
        princess: {
          verification: "available",
          proposedStartMinutes: 17 * 60,
        },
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

  it("blocks confirmation while a stop is still pending", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury"],
      preferences: saturdayPrefs,
      status: "changes_proposed",
      agentPropertyState: {
        salisbury: { verification: "pending" },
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
    expect(evaluateCanConfirm(req).ok).toBe(false);
  });

  it("allows confirmation for in-window available stops only", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "piccadilly", "princess"],
      preferences: saturdayPrefs,
      status: "changes_proposed",
      agentPropertyState: {
        salisbury: {
          verification: "available",
          proposedStartMinutes: 10 * 60,
        },
        piccadilly: {
          verification: "available",
          proposedStartMinutes: 12 * 60,
        },
        princess: {
          verification: "unavailable",
          unavailableReason: "outside_buyer_hours",
        },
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
        salisbury: {
          verification: "available",
          proposedStartMinutes: 10 * 60,
        },
        piccadilly: {
          verification: "available",
          proposedStartMinutes: 12 * 60,
        },
        princess: {
          verification: "unavailable",
          unavailableReason: "outside_buyer_hours",
        },
        strand: {
          verification: "unavailable",
          unavailableReason: "seller_declined",
        },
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
        salisbury: {
          verification: "available",
          proposedStartMinutes: 10 * 60,
        },
        piccadilly: {
          verification: "available",
          proposedStartMinutes: 12 * 60,
        },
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

describe("buildMockVerificationMap", () => {
  beforeEach(() => setShowingOverrides(null));
  afterEach(() => setShowingOverrides(null));

  it("marks conflict Princess unavailable and Strand waiting on seller", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
      preferences: saturdayPrefs,
      status: "under_review",
      agentPropertyState: {
        salisbury: { verification: "pending" },
        piccadilly: { verification: "pending" },
        princess: { verification: "pending" },
        strand: { verification: "pending" },
      },
    });
    const map = buildMockVerificationMap(req);
    expect(map.salisbury?.verification).toBe("available");
    expect(map.salisbury?.proposedStartMinutes).toBeTypeOf("number");
    expect(map.princess?.verification).toBe("unavailable");
    expect(map.princess?.unavailableReason).toBe("outside_buyer_hours");
    expect(map.strand?.verification).toBe("pending");
    expect(map.strand?.waitingOnSellerApproval).toBe(true);
  });

  it("preserves explicit Strand unavailable seller declined", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "strand"],
      preferences: saturdayPrefs,
      status: "under_review",
      agentPropertyState: {
        salisbury: { verification: "pending" },
        strand: {
          verification: "unavailable",
          unavailableReason: "seller_declined",
        },
      },
    });
    const map = buildMockVerificationMap(req);
    expect(map.strand?.verification).toBe("unavailable");
    expect(map.strand?.unavailableReason).toBe("seller_declined");
    expect(map.salisbury?.verification).toBe("available");
  });

  it("preserves manual Waiting on seller instead of flipping to Available", () => {
    setShowingOverrides(ALL_COMPATIBLE_SHOWING_OVERRIDES);
    const req = createTourRequestDraft({
      selectedPropertyIds: ["salisbury", "princess"],
      preferences: saturdayPrefs,
      status: "under_review",
      agentPropertyState: {
        salisbury: {
          verification: "available",
          proposedStartMinutes: 10 * 60,
        },
        princess: {
          verification: "pending",
          waitingOnSellerApproval: true,
          notes: "Available within your window (3:00 PM – 4:00 PM).",
        },
      },
    });
    const map = buildMockVerificationMap(req);
    expect(map.princess?.verification).toBe("pending");
    expect(map.princess?.waitingOnSellerApproval).toBe(true);
    expect(map.princess?.notes).toMatch(/Waiting on seller/i);
    expect(map.princess?.notes).not.toMatch(/Available within/i);
    expect(map.salisbury?.verification).toBe("available");
  });

  it("coerces Available Princess without a fitting slot to unavailable", () => {
    const req = createTourRequestDraft({
      selectedPropertyIds: ["princess"],
      preferences: saturdayPrefs,
      status: "under_review",
      agentPropertyState: {
        princess: {
          verification: "available",
          proposedStartMinutes: 17 * 60,
        },
      },
    });
    const map = buildMockVerificationMap(req);
    expect(map.princess?.verification).toBe("unavailable");
    expect(map.princess?.unavailableReason).toBe("outside_buyer_hours");
  });
});

describe("coerceAvailabilityPatch", () => {
  beforeEach(() => setShowingOverrides(null));
  afterEach(() => setShowingOverrides(null));

  it("refuses Available for Princess on Saturday 10–4", () => {
    expect(canMarkVerifiedAvailable("princess", saturdayPrefs)).toBe(false);
    const coerced = coerceAvailabilityPatch(
      "princess",
      { verification: "available" },
      saturdayPrefs,
      { verification: "pending" },
      {}
    );
    expect(coerced.verification).toBe("unavailable");
    expect(coerced.unavailableReason).toBe("outside_buyer_hours");
  });

  it("assigns a start time when marking Salisbury available", () => {
    const coerced = coerceAvailabilityPatch(
      "salisbury",
      { verification: "available" },
      saturdayPrefs,
      { verification: "pending" },
      {}
    );
    expect(coerced.verification).toBe("available");
    expect(coerced.proposedStartMinutes).toBe(10 * 60);
  });
});

describe("verificationDisplayLabel", () => {
  it("shows unavailable reasons and waiting-on-seller", () => {
    expect(
      verificationDisplayLabel({
        verification: "unavailable",
        unavailableReason: "outside_buyer_hours",
      })
    ).toMatch(/Outside your hours/i);
    expect(
      verificationDisplayLabel({
        verification: "unavailable",
        unavailableReason: "seller_declined",
      })
    ).toMatch(/Seller declined/i);
    expect(
      verificationDisplayLabel({
        verification: "pending",
        waitingOnSellerApproval: true,
      })
    ).toMatch(/Waiting on seller/i);
  });
});
