export type RequestStatus =
  | "draft"
  | "requested"
  | "under_review"
  | "changes_proposed"
  | "confirmed"
  | "cancelled";

export type ContactMethod = "email" | "phone" | "text";

export type PropertyFeasibility =
  | "compatible"
  | "conflict"
  | "unknown_showing"
  | "unknown_agent"
  | "unavailable"
  | "inactive";

export type ConflictAction =
  | "keep_for_agent"
  | "request_separately"
  | "remove"
  | "change_availability";

export type BuyerStep =
  | "watchlist"
  | "preferences"
  | "feasibility"
  | "review"
  | "status";

export type AppView = "buyer" | "agent";

export interface TimeWindow {
  /** Minutes from midnight, inclusive start */
  startMinutes: number;
  /** Minutes from midnight, exclusive end; null means open-ended after start */
  endMinutes: number | null;
  label: string;
}

export interface Property {
  id: string;
  shortName: string;
  address: string;
  city: string;
  neighbourhood: string;
  price: number;
  listedDate: string;
  daysAgo: number;
  propertyType: string;
  beds: number;
  baths: number;
  parking: number;
  brokerage: string;
  mls: string;
  /**
   * Fictional listing link for the tour-plan share-out.
   * Not a live HouseSigma URL — prototype placeholder only.
   */
  listingUrl: string;
  statusLabel: "For Sale" | "Inactive";
  image: string;
  imageCredit: string;
  /** Known showing window for the preferred demo date, or null if unknown */
  showingWindow: TimeWindow | null;
  showingNotes: string;
  estimatedViewingMinutes: number;
  /** WGS84 latitude (house-level OpenStreetMap Nominatim match). */
  latitude: number;
  /** WGS84 longitude (house-level OpenStreetMap Nominatim match). */
  longitude: number;
  active: boolean;
  fictionalDisclaimer: string;
}

export interface Customer {
  name: string;
  email: string;
  phone: string;
}

export interface HouseSigmaAgent {
  id: string;
  name: string;
  /** Short service-area label for the dropdown */
  serviceArea: string;
}

export interface TourPreferences {
  preferredDate: string;
  earliestTime: string;
  latestTime: string;
  alternativeDate: string;
  flexible: boolean;
  priorityPropertyId: string | null;
  instructions: string;
  contactMethod: ContactMethod;
  /** Buyer already works with a real estate agent */
  workingWithAgent: boolean;
  /**
   * Whether that agent is with HouseSigma.
   * Null when workingWithAgent is false.
   */
  agentIsHouseSigma: boolean | null;
  /** Selected HouseSigma agent id when agentIsHouseSigma is true */
  houseSigmaAgentId: string | null;
}

export interface ConflictResolution {
  propertyId: string;
  action: ConflictAction;
}

export interface ItineraryStop {
  propertyId: string;
  proposedStart: string;
  proposedEnd: string;
  travelFromPreviousMinutes: number | null;
  notes: string;
}

/** Agent-side per-property availability (three states). */
export type AgentVerification = "pending" | "available" | "unavailable";

export type UnavailableReason =
  | "seller_declined"
  | "outside_buyer_hours"
  | "agent_unavailable";

export interface PropertyAgentState {
  verification: AgentVerification;
  /** Optional note while awaiting check — shown as waiting on seller. */
  waitingOnSellerApproval?: boolean;
  /**
   * Visit start in minutes from midnight.
   * Required before Available counts for the itinerary.
   */
  proposedStartMinutes?: number | null;
  /** Required when verification is unavailable. */
  unavailableReason?: UnavailableReason | null;
  notes?: string;
}

export interface TourRequest {
  id: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  customer: Customer;
  selectedPropertyIds: string[];
  preferences: TourPreferences;
  conflictResolutions: ConflictResolution[];
  excludedPropertyIds: string[];
  separatelyScheduledIds: string[];
  /** Provisional visit order captured at submit time (discussion only). */
  provisionalOrder: string[];
  agentPropertyState: Record<string, PropertyAgentState>;
  agentNotes: string;
  /** Latest buyer note when requesting changes to a proposal. */
  buyerChangeRequestNote: string | null;
  proposedItinerary: ItineraryStop[] | null;
  buyerAcceptedPartial: boolean;
  /** Property ids the buyer explicitly accepted outside their requested window. */
  buyerAcceptedOutsideWindowIds: string[];
  submissionKey: string | null;
  lastSubmittedAt: string | null;
}

export interface ValidationIssue {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
  propertyId?: string;
  suggestion?: string;
}

export interface PropertyAssessment {
  propertyId: string;
  feasibility: PropertyFeasibility;
  message: string;
  overlapLabel?: string;
}

export interface FeasibilityResult {
  issues: ValidationIssue[];
  assessments: PropertyAssessment[];
  provisionalOrder: string[];
  totalEstimatedMinutes: number;
  availableWindowMinutes: number;
  canProceed: boolean;
}

/** Per-property mock showing window overrides for demo scenarios. */
export type ShowingOverrides = Record<string, TimeWindow | null>;

export interface AppState {
  view: AppView;
  buyerStep: BuyerStep;
  selectedPropertyIds: string[];
  preferences: TourPreferences;
  conflictResolutions: ConflictResolution[];
  tourRequest: TourRequest | null;
  demoScenario: string | null;
  /** Optional fixture overrides (e.g. all-compatible Saturday sample). */
  showingOverrides: ShowingOverrides | null;
}
