import type { Customer, Property, TourPreferences } from "./types";
import { getDefaultAlternativeDate, getDefaultPreferredDate } from "./dates";

/**
 * Mock travel times between properties (minutes). Symmetric matrix keyed by property id.
 * Values are illustrative for London East G area — not real routing.
 */
export const TRAVEL_MINUTES: Record<string, Record<string, number>> = {
  salisbury: { piccadilly: 8, princess: 10, strand: 12 },
  piccadilly: { salisbury: 8, princess: 7, strand: 9 },
  princess: { salisbury: 10, piccadilly: 7, strand: 6 },
  strand: { salisbury: 12, piccadilly: 9, princess: 6 },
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
    statusLabel: "For Sale",
    image: "/properties/salisbury.jpg",
    imageCredit: "Stock photo (Unsplash) — fictional listing for prototype",
    showingWindow: {
      startMinutes: 10 * 60,
      endMinutes: 12 * 60,
      label: "10:00 AM – 12:00 PM",
    },
    showingNotes: "Known morning showing window.",
    estimatedViewingMinutes: 30,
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
    statusLabel: "For Sale",
    image: "/properties/piccadilly.jpg",
    imageCredit: "Stock photo (Unsplash) — fictional listing for prototype",
    showingWindow: {
      startMinutes: 12 * 60,
      endMinutes: 15 * 60,
      label: "12:00 PM – 3:00 PM",
    },
    showingNotes: "Known early-afternoon showing window.",
    estimatedViewingMinutes: 35,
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
    statusLabel: "For Sale",
    image: "/properties/princess.jpg",
    imageCredit: "Stock photo (Unsplash) — fictional listing for prototype",
    showingWindow: {
      startMinutes: 17 * 60,
      endMinutes: null,
      label: "After 5:00 PM",
    },
    showingNotes: "Showings only after 5:00 PM.",
    estimatedViewingMinutes: 30,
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
    statusLabel: "For Sale",
    image: "/properties/strand.jpg",
    imageCredit: "Stock photo (Unsplash) — fictional listing for prototype",
    showingWindow: null,
    showingNotes: "Showing availability unknown — seller approval required.",
    estimatedViewingMinutes: 30,
    active: true,
    fictionalDisclaimer: "Fictional listing data for SigmaTour prototype",
  },
];

export function getProperty(id: string): Property | undefined {
  return PROPERTIES.find((p) => p.id === id);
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
    naturalLanguageInput: "",
  };
}

export const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  requested: "Requested",
  under_review: "Under review",
  changes_proposed: "Changes proposed",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};
