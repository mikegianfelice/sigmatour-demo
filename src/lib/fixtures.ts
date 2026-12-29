import type {
  ConflictAction,
  Customer,
  HouseSigmaAgent,
  Property,
  ShowingOverrides,
  TourPreferences,
} from "./types";
import { getDefaultAlternativeDate, getDefaultPreferredDate } from "./dates";

/** Active scenario overrides — synced from app state so getProperty stays simple. */
let activeShowingOverrides: ShowingOverrides | null = null;

export function setShowingOverrides(
  overrides: ShowingOverrides | null | undefined
): void {
  activeShowingOverrides = overrides ?? null;
}

export function getShowingOverrides(): ShowingOverrides | null {
  return activeShowingOverrides;
}

/**
 * Driving estimates between properties (minutes). Symmetric matrix keyed by property id.
 * Source: OSRM on OpenStreetMap roads (no traffic), rounded and saved for this demo.
 * These are offline estimates — nothing is fetched at runtime.
 */
export const TRAVEL_MINUTES: Record<string, Record<string, number>> = {
  salisbury: { piccadilly: 4, princess: 8, strand: 1 },
  piccadilly: { salisbury: 4, princess: 5, strand: 3 },
  princess: { salisbury: 8, piccadilly: 5, strand: 8 },
  strand: { salisbury: 1, piccadilly: 3, princess: 8 },
};

/**
 * Driving distances between properties (km). Same OSRM source as TRAVEL_MINUTES.
 */
export const TRAVEL_KM: Record<string, Record<string, number>> = {
  salisbury: { piccadilly: 2.0, princess: 4.3, strand: 0.4 },
  piccadilly: { salisbury: 2.0, princess: 2.7, strand: 1.6 },
  princess: { salisbury: 4.3, piccadilly: 2.7, strand: 4.3 },
  strand: { salisbury: 0.4, piccadilly: 1.6, princess: 4.3 },
};

export const CUSTOMER: Customer = {
  name: "Alex Rivera",
  email: "alex.rivera.demo@example.com",
  phone: "(519) 555-0148",
};

export const PROPERTIES: Property[] = [
  {
    id: "salisbury",
    shortName: "Salisbury",
    address: "449 Salisbury Street",
    city: "London",
    neighbourhood: "East G",
    price: 374900,
    listedDate: "2026-12-07",
    daysAgo: 1,
    propertyType: "Detached",
    beds: 2,
    baths: 1,
    parking: 0,
    brokerage: "THE REALTY FIRM INC.",
    mls: "X14239566",
    listingUrl: "https://demo.sigmatour.invalid/listings/X14239566",
    statusLabel: "For Sale",
    image: "/properties/salisbury.jpg",
    imageCredit: "Mock listing photo for SigmaTour prototype",
    showingWindow: {
      startMinutes: 10 * 60,
      endMinutes: 12 * 60,
      label: "10:00 AM – 12:00 PM",
    },
    showingNotes: "Known morning showing window.",
    estimatedViewingMinutes: 30,
    latitude: 43.0012518,
    longitude: -81.2183681,
    active: true,
    fictionalDisclaimer: "Fictional listing data for SigmaTour prototype",
  },
  {
    id: "piccadilly",
    shortName: "Piccadilly",
    address: "665 Piccadilly Street",
    city: "London",
    neighbourhood: "East G",
    price: 499999,
    listedDate: "2026-12-03",
    daysAgo: 5,
    propertyType: "Detached",
    beds: 3,
    baths: 2,
    parking: 1.5,
    brokerage: "SUTTON GROUP PREFERRED REALTY INC.",
    mls: "X14230112",
    listingUrl: "https://demo.sigmatour.invalid/listings/X14230112",
    statusLabel: "For Sale",
    image: "/properties/piccadilly.jpg",
    imageCredit: "Mock listing photo for SigmaTour prototype",
    showingWindow: {
      startMinutes: 12 * 60,
      endMinutes: 15 * 60,
      label: "12:00 PM – 3:00 PM",
    },
    showingNotes: "Known early-afternoon showing window.",
    estimatedViewingMinutes: 35,
    latitude: 42.9993985,
    longitude: -81.2346254,
    active: true,
    fictionalDisclaimer: "Fictional listing data for SigmaTour prototype",
  },
  {
    id: "princess",
    shortName: "Princess",
    address: "1178 Princess Avenue",
    city: "London",
    neighbourhood: "East G",
    price: 457700,
    listedDate: "2026-11-27",
    daysAgo: 11,
    propertyType: "Detached",
    beds: 2,
    baths: 1,
    parking: 0,
    brokerage: "ROYAL LEPAGE TRILAND REALTY",
    mls: "X14216938",
    listingUrl: "https://demo.sigmatour.invalid/listings/X14216938",
    statusLabel: "For Sale",
    image: "/properties/princess.jpg",
    imageCredit: "Mock listing photo for SigmaTour prototype",
    showingWindow: {
      startMinutes: 17 * 60,
      endMinutes: null,
      label: "After 5:00 PM",
    },
    showingNotes: "Showings only after 5:00 PM.",
    estimatedViewingMinutes: 30,
    latitude: 42.9989749,
    longitude: -81.2125748,
    active: true,
    fictionalDisclaimer: "Fictional listing data for SigmaTour prototype",
  },
  {
    id: "strand",
    shortName: "Strand",
    address: "760 Strand Street",
    city: "London",
    neighbourhood: "East G",
    price: 399000,
    listedDate: "2026-11-22",
    daysAgo: 16,
    propertyType: "Detached",
    beds: 2,
    baths: 1,
    parking: 0,
    brokerage: "CENTURY 21 FIRST CANADIAN CORP",
    mls: "X14204242",
    listingUrl: "https://demo.sigmatour.invalid/listings/X14204242",
    statusLabel: "For Sale",
    image: "/properties/strand.jpg",
    imageCredit: "Mock listing photo for SigmaTour prototype",
    showingWindow: null,
    showingNotes: "Showing availability unknown — seller approval required.",
    estimatedViewingMinutes: 30,
    latitude: 43.0020783,
    longitude: -81.2207953,
    active: true,
    fictionalDisclaimer: "Fictional listing data for SigmaTour prototype",
  },
];

export function getProperty(id: string): Property | undefined {
  const base = PROPERTIES.find((p) => p.id === id);
  if (!base) return undefined;
  if (
    !activeShowingOverrides ||
    !Object.prototype.hasOwnProperty.call(activeShowingOverrides, id)
  ) {
    return base;
  }
  const showingWindow = activeShowingOverrides[id];
  return {
    ...base,
    showingWindow,
    showingNotes: showingWindow
      ? `Known showing window (${showingWindow.label}).`
      : "Showing availability unknown — seller approval required.",
  };
}

/** Fictional HouseSigma agents for the London East G interview path. */
export const HOUSE_SIGMA_AGENTS: HouseSigmaAgent[] = [
  {
    id: "hs_jordan_hale",
    name: "Jordan Hale",
    serviceArea: "London – East G",
  },
  {
    id: "hs_sam_ortega",
    name: "Sam Ortega",
    serviceArea: "London – East / Fanshawe",
  },
  {
    id: "hs_riley_chen",
    name: "Riley Chen",
    serviceArea: "London – Central & East",
  },
  {
    id: "hs_morgan_blake",
    name: "Morgan Blake",
    serviceArea: "London – East G / Argyle",
  },
];

export function getHouseSigmaAgent(
  id: string | null | undefined
): HouseSigmaAgent | undefined {
  if (!id) return undefined;
  return HOUSE_SIGMA_AGENTS.find((a) => a.id === id);
}

export function getDefaultPreferences(from: Date = new Date()): TourPreferences {
  return {
    preferredDate: getDefaultPreferredDate(from),
    earliestTime: "10:00",
    latestTime: "16:00",
    alternativeDate: getDefaultAlternativeDate(from),
    flexible: false,
    priorityPropertyId: null,
    instructions: "",
    contactMethod: "email",
    workingWithAgent: false,
    agentIsHouseSigma: null,
    houseSigmaAgentId: null,
  };
}

export const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  requested: "Requested",
  under_review: "Under review",
  changes_proposed: "Proposal ready",
  confirmed: "Confirmed",
  confirmed_partial: "Confirmed (partial)",
  cancelled: "Cancelled",
};

/** Plain-language labels for the three agent availability states. */
export const VERIFICATION_LABELS: Record<string, string> = {
  pending: "Awaiting check",
  available: "Available",
  unavailable: "Unavailable",
};

export const UNAVAILABLE_REASON_LABELS: Record<string, string> = {
  seller_declined: "Seller declined",
  outside_buyer_hours: "Outside your hours",
  agent_unavailable: "Agent unavailable",
};

export const CONFLICT_ACTION_LABELS: Record<ConflictAction, string> = {
  keep_for_agent: "Keep in request — ask agent to resolve",
  request_separately: "Request this property separately",
  remove: "Remove from this tour request",
  change_availability: "Buyer will change availability",
};

/** Windows used by the all-compatible Saturday sample scenario. */
export const ALL_COMPATIBLE_SHOWING_OVERRIDES: ShowingOverrides = {
  princess: {
    startMinutes: 15 * 60,
    endMinutes: 16 * 60,
    label: "3:00 PM – 4:00 PM",
  },
  strand: {
    startMinutes: 13 * 60 + 30,
    endMinutes: 15 * 60,
    label: "1:30 PM – 3:00 PM",
  },
};
