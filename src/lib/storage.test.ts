import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ALL_COMPATIBLE_SHOWING_OVERRIDES,
  getDefaultPreferences,
  setShowingOverrides,
} from "./fixtures";
import {
  LEGACY_DEFAULT_INSTRUCTIONS,
  STORAGE_KEY,
  createGuidedDemoState,
  createTourRequestDraft,
  loadState,
} from "./storage";
import type { AppState } from "./types";

const memory = new Map<string, string>();

function installLocalStorageMock() {
  memory.clear();
  const localStorage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
    clear: () => memory.clear(),
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage },
  });
}

function savePartial(partial: Partial<AppState>) {
  const base = createGuidedDemoState();
  const state: AppState = {
    ...base,
    ...partial,
    preferences: {
      ...base.preferences,
      ...partial.preferences,
    },
  };
  memory.set(STORAGE_KEY, JSON.stringify(state));
}

describe("loadState", () => {
  beforeEach(() => {
    installLocalStorageMock();
    setShowingOverrides(null);
  });

  afterEach(() => {
    setShowingOverrides(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).window;
  });

  it("returns the guided demo on first visit with empty instructions", () => {
    const state = loadState();
    expect(state.view).toBe("buyer");
    expect(state.buyerStep).toBe("watchlist");
    expect(state.selectedPropertyIds).toEqual([
      "salisbury",
      "piccadilly",
      "princess",
      "strand",
    ]);
    expect(state.preferences.instructions).toBe("");
    expect(state.tourRequest).toBeNull();
  });

  it("clears a legacy default note on load without touching custom text", () => {
    savePartial({
      preferences: {
        ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
        preferredDate: "2026-12-12",
        instructions: LEGACY_DEFAULT_INSTRUCTIONS[0],
      },
    });
    expect(loadState().preferences.instructions).toBe("");

    savePartial({
      preferences: {
        ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
        preferredDate: "2026-12-12",
        instructions: LEGACY_DEFAULT_INSTRUCTIONS[1],
      },
    });
    expect(loadState().preferences.instructions).toBe("");

    savePartial({
      preferences: {
        ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
        preferredDate: "2026-12-12",
        instructions: "Please meet at Salisbury first.",
      },
    });
    expect(loadState().preferences.instructions).toBe(
      "Please meet at Salisbury first."
    );
  });

  it("clears a legacy note inside a saved tourRequest preferences", () => {
    const prefs = {
      ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
      preferredDate: "2026-12-12",
      instructions: LEGACY_DEFAULT_INSTRUCTIONS[0],
    };
    const tourRequest = {
      ...createTourRequestDraft({
        selectedPropertyIds: ["salisbury", "piccadilly"],
        preferences: prefs,
      }),
      status: "requested" as const,
    };
    savePartial({ tourRequest, preferences: prefs });

    const state = loadState();
    expect(state.preferences.instructions).toBe("");
    expect(state.tourRequest?.preferences.instructions).toBe("");
  });

  it("reopens on Watched when saved on preferences", () => {
    savePartial({
      buyerStep: "preferences",
      selectedPropertyIds: ["salisbury", "piccadilly"],
      preferences: {
        ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
        preferredDate: "2026-12-12",
        earliestTime: "10:00",
        latestTime: "16:00",
        instructions: "Keep Salisbury first",
      },
    });

    const state = loadState();
    expect(state.view).toBe("buyer");
    expect(state.buyerStep).toBe("watchlist");
    expect(state.selectedPropertyIds).toEqual(["salisbury", "piccadilly"]);
    expect(state.preferences.instructions).toBe("Keep Salisbury first");
    expect(state.tourRequest).toBeNull();
  });

  it("reopens on Watched when saved on feasibility", () => {
    savePartial({
      buyerStep: "feasibility",
      demoScenario: "default_all_fit",
      showingOverrides: { ...ALL_COMPATIBLE_SHOWING_OVERRIDES },
    });

    const state = loadState();
    expect(state.view).toBe("buyer");
    expect(state.buyerStep).toBe("watchlist");
    expect(state.demoScenario).toBe("default_all_fit");
    expect(state.showingOverrides).toEqual(ALL_COMPATIBLE_SHOWING_OVERRIDES);
  });

  it("reopens on Watched when saved on status and keeps the request", () => {
    const prefs = {
      ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
      preferredDate: "2026-12-12",
      earliestTime: "10:00",
      latestTime: "16:00",
    };
    const tourRequest = {
      ...createTourRequestDraft({
        selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
        preferences: prefs,
      }),
      status: "requested" as const,
      submissionKey: "demo-key",
      agentPropertyState: {
        salisbury: { verification: "available" as const, proposedStartMinutes: 10 * 60 },
        piccadilly: { verification: "pending" as const },
        princess: { verification: "pending" as const },
        strand: { verification: "pending" as const },
      },
    };

    savePartial({
      buyerStep: "status",
      tourRequest,
    });

    const state = loadState();
    expect(state.view).toBe("buyer");
    expect(state.buyerStep).toBe("watchlist");
    expect(state.tourRequest?.id).toBe(tourRequest.id);
    expect(state.tourRequest?.status).toBe("requested");
    expect(state.tourRequest?.agentPropertyState.salisbury.verification).toBe(
      "available"
    );
    expect(state.tourRequest?.agentPropertyState.salisbury.proposedStartMinutes).toBe(
      10 * 60
    );
  });

  it("reopens on buyer Watched when saved on the agent view", () => {
    const prefs = {
      ...getDefaultPreferences(new Date("2026-12-08T12:00:00")),
      preferredDate: "2026-12-12",
    };
    const tourRequest = {
      ...createTourRequestDraft({
        selectedPropertyIds: ["salisbury", "piccadilly"],
        preferences: prefs,
      }),
      status: "under_review" as const,
    };

    savePartial({
      view: "agent",
      buyerStep: "status",
      selectedPropertyIds: ["salisbury", "piccadilly"],
      tourRequest,
    });

    const state = loadState();
    expect(state.view).toBe("buyer");
    expect(state.buyerStep).toBe("watchlist");
    expect(state.selectedPropertyIds).toEqual(["salisbury", "piccadilly"]);
    expect(state.tourRequest?.status).toBe("under_review");
  });
});
