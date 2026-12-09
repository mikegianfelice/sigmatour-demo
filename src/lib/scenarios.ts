import type { AppState } from "./types";
import { createInitialState, createTourRequestDraft } from "./storage";
import { getDefaultPreferences } from "./fixtures";
import { getDefaultPreferredDate } from "./dates";

export interface DemoScenario {
  id: string;
  label: string;
  description: string;
  apply: () => AppState;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "happy_path",
    label: "Saturday 10–4 (default)",
    description:
      "All four watched homes selected with Saturday 10 AM–4 PM — ready for feasibility review.",
    apply: () => {
      const base = createInitialState();
      return {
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
        demoScenario: "happy_path",
      };
    },
  },
  {
    id: "early_morning",
    label: "2 AM request",
    description: "Triggers typical-hours soft guardrail warning.",
    apply: () => {
      const base = createInitialState();
      return {
        ...base,
        selectedPropertyIds: ["salisbury", "piccadilly"],
        preferences: {
          ...getDefaultPreferences(),
          earliestTime: "02:00",
          latestTime: "04:00",
        },
        buyerStep: "preferences",
        demoScenario: "early_morning",
      };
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
        submissionKey: "demo-submitted",
        lastSubmittedAt: now,
      });
      return {
        ...base,
        selectedPropertyIds,
        preferences,
        conflictResolutions: tourRequest.conflictResolutions,
        tourRequest,
        buyerStep: "status",
        demoScenario: "requested",
      };
    },
  },
];
