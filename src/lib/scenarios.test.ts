import { afterEach, describe, expect, it } from "vitest";
import { setShowingOverrides } from "./fixtures";
import { createGuidedDemoState } from "./storage";
import { DEMO_SCENARIOS } from "./scenarios";

describe("demo scenarios instructions", () => {
  afterEach(() => setShowingOverrides(null));

  it("guided demo state starts with empty instructions", () => {
    expect(createGuidedDemoState().preferences.instructions).toBe("");
  });

  it("every sample scenario leaves instructions empty", () => {
    for (const scenario of DEMO_SCENARIOS) {
      const state = scenario.apply();
      expect(state.preferences.instructions, scenario.id).toBe("");
      if (state.tourRequest) {
        expect(state.tourRequest.preferences.instructions, scenario.id).toBe(
          ""
        );
      }
    }
  });
});
