import type { AppState } from "./types";
import { createInitialState, createTourRequestDraft } from "./storage";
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
    id: "conflict_default",
    label: "Saturday 10–4 (conflicts)",
    description:
      "Default interview path: Salisbury & Piccadilly fit, Princess after 5 PM conflicts, Strand unverified.",
    apply: applyConflictSaturday,
  },
  {
    id: "happy_path",
    label: "Saturday 10–4 (legacy alias)",
    description:
      "Alias of the conflict sample — kept so existing demos and deep links still work.",
    apply: () => {
      const state = applyConflictSaturday();
      return { ...state, demoScenario: "happy_path" };
    },
  },
  {
    id: "all_compatible",
    label: "Saturday 10–4 (all fit)",
    description:
      "All four homes have mock windows inside Saturday 10 AM–4 PM — no Princess conflict.",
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
    id: "early_morning",
    label: "2 AM request",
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
    label: "Submitted request",
    description: "Jumps to a request already submitted for agent review.",
    apply: () => {
      const base = createInitialState();
      const preferences = {
        ...getDefaultPreferences(),
        earliestTime: "10:00",
        latestTime: "16:00",
        priorityPropertyId: "salisbury" as string | null,
        instructions: "Please try to keep Salisbury first if possible.",
      };
      const selectedPropertyIds = [
        "salisbury",
        "piccadilly",
        "princess",
        "strand",
      ];
      const now = new Date().toISOString();
      const tourRequest = createTourRequestDraft({
        selectedPropertyIds,
        preferences,
        status: "requested",
        conflictResolutions: [
          { propertyId: "princess", action: "keep_for_agent" },
        ],
        separatelyScheduledIds: [],
        provisionalOrder: ["salisbury", "piccadilly", "princess", "strand"],
        submissionKey: "demo-submitted",
        lastSubmittedAt: now,
      });
      return withOverrides({
        ...base,
        selectedPropertyIds,
        preferences,
        conflictResolutions: tourRequest.conflictResolutions,
        tourRequest,
        buyerStep: "status",
        demoScenario: "requested",
        showingOverrides: null,
      });
    },
  },
];
