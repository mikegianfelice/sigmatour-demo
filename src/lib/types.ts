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
  statusLabel: "For Sale" | "Inactive";
  image: string;
  imageCredit: string;
  /** Known showing window for the preferred demo date, or null if unknown */
  showingWindow: TimeWindow | null;
  showingNotes: string;
  estimatedViewingMinutes: number;
  active: boolean;
  fictionalDisclaimer: string;
}

export interface Customer {
  name: string;
  email: string;
  phone: string;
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
  naturalLanguageInput: string;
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

export type AgentVerification =
  | "pending"
  | "verified_available"
  | "unavailable"
  | "seller_approval_needed"
  | "agent_unavailable";

export interface PropertyAgentState {
  verification: AgentVerification;
  proposedAlternative?: string;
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
  agentPropertyState: Record<string, PropertyAgentState>;
  agentNotes: string;
  proposedItinerary: ItineraryStop[] | null;
  buyerAcceptedPartial: boolean;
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

export interface ParsedPreferences {
  understood: boolean;
  preferredDate?: string;
  earliestTime?: string;
  latestTime?: string;
  flexible?: boolean;
  priorityPropertyId?: string | null;
  instructions?: string;
  message: string;
  extracted: Record<string, string>;
}

export interface AppState {
  view: AppView;
  buyerStep: BuyerStep;
  selectedPropertyIds: string[];
  preferences: TourPreferences;
  conflictResolutions: ConflictResolution[];
  tourRequest: TourRequest | null;
  demoScenario: string | null;
}
