import type { AppState } from "./types";
import {
  createGuidedDemoState,
  createInitialState,
  createTourRequestDraft,
} from "./storage";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";
import { getDefaultPreferredDate } from "./dates";

export interface DemoScenario {
  id: string;
  label: string;
  description: string;
  apply: () => AppState;
}

function withOverrides(state: AppState): AppState {
  setShowingOverrides(state.showingOverrides);
  return state;
}

/** Interview exception: Princess after 5 PM + Strand unverified. */
function applyConflictSaturday(): AppState {
  const base = createInitialState();
  return withOverrides({
    ...base,
    selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
    preferences: {
      ...getDefaultPreferences(),
      preferredDate: getDefaultPreferredDate(),
      earliestTime: "10:00",
      latestTime: "16:00",
      priorityPropertyId: "salisbury",
      naturalLanguageInput:
        "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.",
      instructions:
        "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.",
    },
    buyerStep: "preferences",
    demoScenario: "conflict_default",
    showingOverrides: null,
  });
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "default_all_fit",
    label: "Saturday 10–4 (recommended)",
    description:
      "Guided path: all four homes fit Saturday 10 AM–4 PM — reaches confirmation without extra steps.",
    apply: () => {
      const state = createGuidedDemoState();
      return { ...state, buyerStep: "preferences" };
    },
  },
  {
    id: "all_compatible",
    label: "Saturday 10–4 (all fit)",
    description: "Alias of the recommended path.",
    apply: () => {
      const base = createInitialState();
      return withOverrides({
        ...base,
        selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
        preferences: {
          ...getDefaultPreferences(),
          preferredDate: getDefaultPreferredDate(),
          earliestTime: "10:00",
          latestTime: "16:00",
          priorityPropertyId: "salisbury",
          naturalLanguageInput:
            "I can see all four homes Saturday between 10 and 4 — Salisbury first if possible.",
          instructions:
            "I can see all four homes Saturday between 10 and 4 — Salisbury first if possible.",
        },
        buyerStep: "preferences",
        demoScenario: "all_compatible",
        showingOverrides: { ...ALL_COMPATIBLE_SHOWING_OVERRIDES },
      });
    },
  },
  {
    id: "conflict_default",
    label: "Saturday 10–4 (conflicts)",
    description:
      "Interview exception: Princess after 5 PM conflicts; Strand needs seller approval. Partial confirmation only.",
    apply: applyConflictSaturday,
  },
  {
    id: "happy_path",
    label: "Saturday 10–4 (legacy alias)",
    description: "Alias of the conflict sample.",
    apply: () => {
      const state = applyConflictSaturday();
      return { ...state, demoScenario: "happy_path" };
    },
  },
  {
    id: "early_morning",
    label: "Edge case: 2 AM window",
    description: "Triggers typical-hours soft guardrail warning.",
    apply: () => {
      const base = createInitialState();
      return withOverrides({
        ...base,
        selectedPropertyIds: ["salisbury", "piccadilly"],
        preferences: {
          ...getDefaultPreferences(),
          earliestTime: "02:00",
          latestTime: "04:00",
        },
        buyerStep: "preferences",
        demoScenario: "early_morning",
        showingOverrides: null,
      });
    },
  },
  {
    id: "requested",
    label: "Jump: submitted request",
    description: "Jumps to a request already submitted for agent review.",
    apply: () => {
      const base = createGuidedDemoState();
      const preferences = base.preferences;
      const selectedPropertyIds = [...base.selectedPropertyIds];
      const now = new Date().toISOString();
      const tourRequest = createTourRequestDraft({
        selectedPropertyIds,
        preferences,
        status: "requested",
        conflictResolutions: [],
        separatelyScheduledIds: [],
        provisionalOrder: ["salisbury", "piccadilly", "princess", "strand"],
        submissionKey: "demo-submitted",
        lastSubmittedAt: now,
      });
      return withOverrides({
        ...base,
        conflictResolutions: [],
        tourRequest,
        buyerStep: "status",
        demoScenario: "requested",
      });
    },
  },
];
