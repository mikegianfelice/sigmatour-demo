import { test, expect } from "@playwright/test";

test.describe("SigmaTour buyer → agent workflow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.reload();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
  });

  test("opening screen shows an enabled start CTA above the fold", async ({
    page,
  }) => {
    const button = page.getByTestId("request-tour-button");
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(page.getByTestId("start-hint")).toContainText(/selected/i);

    const buttonBox = await button.boundingBox();
    expect(buttonBox).toBeTruthy();
    // Above the fold on desktop/mobile Playwright viewports
    expect(buttonBox!.y + buttonBox!.height).toBeLessThan(720);

    const salisbury = page.getByTestId("property-card-salisbury");
    const cardBox = await salisbury.boundingBox();
    expect(cardBox).toBeTruthy();
    // CTA sits in the hero above the cards — never overlays card content
    expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(
      cardBox!.y + 1
    );
  });

  test("unguided default path reaches confirmation without hidden clicks", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();

    await page.getByTestId("continue-feasibility").click();
    await expect(page.getByTestId("feasibility-review")).toBeVisible();
    await expect(page.getByTestId("assessment-salisbury")).toContainText(
      /compatible/i
    );
    await expect(page.getByTestId("assessment-piccadilly")).toContainText(
      /compatible/i
    );
    await expect(page.getByTestId("assessment-princess")).toContainText(
      /compatible/i
    );
    await expect(page.getByTestId("assessment-strand")).toContainText(
      /compatible/i
    );

    await expect(page.getByTestId("provisional-visit-order")).toBeVisible();
    await expect(page.getByTestId("provisional-visit-order")).toContainText(
      /Ordered by showing times/i
    );
    await expect(page.getByTestId("visit-order-map")).toBeVisible();
    await expect(page.getByTestId("visit-pin-salisbury")).toHaveAttribute(
      "data-stop",
      "1"
    );
    await expect(page.getByTestId("visit-pin-piccadilly")).toHaveAttribute(
      "data-stop",
      "2"
    );
    await expect(page.getByTestId("visit-pin-strand")).toHaveAttribute(
      "data-stop",
      "3"
    );
    await expect(page.getByTestId("visit-pin-princess")).toHaveAttribute(
      "data-stop",
      "4"
    );
    await expect(page.getByTestId("visit-order-totals")).toContainText(
      /15 min driving \+ 125 min viewing = 140 min/
    );

    await page.getByTestId("continue-review").click();
    await expect(page.getByTestId("review-provisional-order")).toContainText(
      /Salisbury/i
    );
    await expect(page.getByTestId("review-provisional-order")).toContainText(
      /ordered by showing times/i
    );
    await page.getByTestId("submit-request").click();
    await expect(page.getByTestId("request-status")).toBeVisible();
    await expect(page.getByTestId("buyer-next-step")).toContainText(/Agent/i);

    await page.getByTestId("switch-to-agent").click();
    await expect(page.getByTestId("agent-workspace")).toBeVisible();
    await expect(page.getByTestId("agent-next-step")).toContainText(
      /send itinerary/i
    );

    // One primary action — no separate verify click required
    await page.getByTestId("send-itinerary").click();
    await expect(page.getByTestId("agent-status-badge")).toContainText(
      /Proposal ready|Changes proposed/i
    );
    await expect(page.getByTestId("agent-action-message")).toContainText(
      /Buyer/i
    );

    await page.getByTestId("agent-view-buyer").click();
    await expect(page.getByTestId("proposed-itinerary")).toBeVisible();
    await expect(page.getByTestId("accept-itinerary")).toBeEnabled();
    await page.getByTestId("accept-itinerary").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /^Confirmed$/
    );
    await expect(page.getByTestId("confirmed-banner")).toBeVisible();
    await expect(page.getByTestId("request-pending-banner")).toHaveCount(0);

    const headerChip = page.getByTestId("header-status-chip");
    if (await headerChip.isVisible()) {
      await expect(headerChip).toContainText(/^Confirmed$/);
    }
  });

  test("conflict sample stays available and confirms as partial", async ({
    page,
  }) => {
    await page.getByTestId("sample-scenario").click();
    await page.getByRole("option", { name: /conflicts/i }).click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();

    await page.getByTestId("continue-feasibility").click();
    await expect(page.getByTestId("assessment-princess")).toContainText(
      /conflict/i
    );
    await expect(page.getByTestId("assessment-strand")).toContainText(
      /unverified|unknown/i
    );

    await page.getByTestId("continue-review").click();
    await expect(page.getByTestId("review-conflict-choices")).toContainText(
      /Princess/i
    );
    await expect(page.getByTestId("review-conflict-choices")).toContainText(
      /Strand/i
    );
    await page.getByTestId("submit-request").click();

    await page.getByTestId("switch-to-agent").click();
    await page.getByTestId("send-itinerary").click();

    // Princess: no fitting slot → Unavailable (Outside your hours)
    await expect(page.getByTestId("verify-princess")).toContainText(
      /^Unavailable$/i
    );
    await expect(page.getByTestId("unavailable-reason-princess")).toContainText(
      /Outside your hours/i
    );
    await expect(page.getByTestId("no-slot-hint-princess")).toHaveCount(0);
    await page.getByTestId("verify-princess").click();
    await expect(
      page.getByRole("option", { name: /^Available$/i })
    ).toBeDisabled();
    await page.keyboard.press("Escape");

    // Strand: awaiting seller, then mark Unavailable — Seller declined
    await expect(page.getByTestId("verify-strand")).toContainText(
      /Awaiting check/i
    );
    await expect(page.getByTestId("waiting-seller-strand")).toBeChecked();
    await page.getByTestId("verify-strand").click();
    await page.getByRole("option", { name: /^Unavailable$/i }).click();
    await page.getByTestId("unavailable-reason-strand").click();
    await page.getByRole("option", { name: /Seller declined/i }).click();
    await expect(page.getByTestId("unavailable-reason-strand")).toContainText(
      /Seller declined/i
    );

    // Re-send preserves manual Strand choice and keeps Salisbury/Piccadilly
    await page.getByTestId("send-itinerary").click();
    await expect(page.getByTestId("verify-strand")).toContainText(
      /^Unavailable$/i
    );
    await expect(page.getByTestId("unavailable-reason-strand")).toContainText(
      /Seller declined/i
    );
    await expect(page.getByTestId("verify-salisbury")).toContainText(
      /^Available$/i
    );
    await expect(page.getByTestId("slot-salisbury")).toBeVisible();

    await page.getByTestId("agent-view-buyer").click();
    await expect(page.getByTestId("proposed-itinerary")).toBeVisible();
    await expect(page.getByTestId("proposed-itinerary")).toContainText(
      /Salisbury/i
    );
    await expect(page.getByTestId("proposed-itinerary")).not.toContainText(
      /5:00 PM|Princess|Strand/i
    );
    await expect(page.getByTestId("buyer-verify-princess")).toContainText(
      /Outside your hours/i
    );
    await expect(page.getByTestId("buyer-verify-strand")).toContainText(
      /Seller declined/i
    );
    await expect(page.getByTestId("accept-itinerary")).toBeEnabled();
    await page.getByTestId("accept-itinerary").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Confirmed \(partial\)/i
    );
  });

  test("buyer change request requires a note and surfaces it to the agent", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();

    await page.getByTestId("switch-to-agent").click();
    await page.getByTestId("send-itinerary").click();

    await page.getByTestId("agent-view-buyer").click();
    await page.getByTestId("request-changes").click();
    await expect(page.getByTestId("change-error")).toContainText(/note/i);

    await page
      .getByTestId("change-request-note")
      .fill("Please drop Princess and try Sunday for Strand.");
    await page.getByTestId("request-changes").click();
    await expect(page.getByTestId("change-ack")).toBeVisible();
    await expect(page.getByTestId("buyer-change-note-echo")).toContainText(
      /drop Princess/i
    );
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Under review/i
    );

    await page.getByTestId("switch-to-agent").click();
    await expect(page.getByTestId("agent-buyer-change-note")).toContainText(
      /drop Princess/i
    );
  });

  test("clear selection disables request; reset restores guided start", async ({
    page,
  }) => {
    await expect(page.getByTestId("request-tour-button")).toBeEnabled();
    await page.getByTestId("clear-selection").click();
    await expect(page.getByTestId("request-tour-button")).toBeDisabled();

    await page.getByTestId("reset-demo").click();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
    await expect(page.getByTestId("request-tour-button")).toBeEnabled();
    const stored = await page.evaluate(() =>
      localStorage.getItem("sigmatour:v2")
    );
    if (stored) {
      const parsed = JSON.parse(stored);
      expect(parsed.selectedPropertyIds?.length).toBeGreaterThan(0);
      expect(parsed.tourRequest).toBeNull();
      expect(parsed.view).toBe("buyer");
      expect(parsed.buyerStep).toBe("watchlist");
    }

    // Reset from mid-flow also lands on Watched
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();
    await page.getByTestId("reset-demo").click();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
    await expect(page.getByTestId("tour-preferences")).toHaveCount(0);
  });

  test("duplicate submission is prevented", async ({ page }) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );

    await page.getByRole("button", { name: /Watched list/i }).click();
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await expect(
      page.getByText(/identical request was already submitted/i)
    ).toBeVisible();
  });

  test("buyer can cancel a request", async ({ page }) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await page.getByTestId("cancel-request").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Cancelled/i
    );
  });

  test("deselecting priority home clears priority but keeps custom instructions", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();
    await expect(page.getByTestId("instructions")).toHaveValue("");

    await page.getByTestId("instructions").fill("Meet at Piccadilly first.");
    await page.getByRole("button", { name: /Back to watched/i }).click();
    await page.getByTestId("property-card-salisbury").click();
    await page.getByTestId("request-tour-button").click();

    const priority = page.getByTestId("priority-property");
    await expect(priority).toContainText(/No priority|priority/i);
    await expect(priority).not.toContainText(/Salisbury/i);
    await expect(page.getByTestId("instructions")).toHaveValue(
      "Meet at Piccadilly first."
    );

    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await expect(page.getByTestId("submit-review")).toContainText(
      /No priority specified/i
    );
    await expect(page.getByTestId("submit-review")).toContainText(
      /Meet at Piccadilly first/i
    );
  });

  test("manual Waiting on seller survives check availability & send", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await page.getByTestId("switch-to-agent").click();

    await page.getByTestId("send-itinerary").click();
    await expect(page.getByTestId("verify-princess")).toContainText(
      /^Available$/i
    );

    await page.getByTestId("verify-princess").click();
    await page.getByRole("option", { name: /^Awaiting check$/i }).click();
    await page.getByTestId("waiting-seller-princess").click();
    await expect(page.getByTestId("waiting-seller-princess")).toBeChecked();
    await expect(page.getByTestId("agent-property-princess")).not.toContainText(
      /Available within your window/i
    );
    await expect(page.getByTestId("agent-property-princess")).toContainText(
      /Showing window:/i
    );

    await page.getByTestId("send-itinerary").click();
    await expect(page.getByTestId("verify-princess")).toContainText(
      /Awaiting check/i
    );
    await expect(page.getByTestId("waiting-seller-princess")).toBeChecked();
    await expect(page.getByTestId("agent-property-princess")).not.toContainText(
      /Available within your window/i
    );
  });

  test("HouseSigma agent path shows Requested agent in agent workspace", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("working-with-agent-yes").click();
    await page.getByTestId("agent-housesigma-yes").click();
    await page.getByTestId("housesigma-agent").click();
    await page.getByRole("option", { name: /Jordan Hale/i }).click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await expect(page.getByTestId("review-requested-agent")).toContainText(
      /Jordan Hale/i
    );
    await page.getByTestId("submit-request").click();

    await page.getByTestId("switch-to-agent").click();
    const requested = page.getByTestId("agent-requested-agent");
    await expect(requested).toContainText(/Jordan Hale/);
    await expect(requested).not.toContainText(/Requested agent: Jordan Hale/i);
    // Label once in the dt; value is the name only
    await expect(requested.locator("dd")).toHaveText(/^\s*Jordan Hale\s*$/);
    await expect(page.getByTestId("agent-property-salisbury")).toContainText(
      /MLS# X14239566/
    );
    await expect(page.getByTestId("agent-property-piccadilly")).toContainText(
      /MLS# X14230112/
    );
  });

  test("outside-agent path shows tour plan without sending a request", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("working-with-agent-yes").click();
    await page.getByTestId("agent-housesigma-no").click();
    await expect(page.getByTestId("outside-agent-hint")).toBeVisible();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();

    await expect(page.getByTestId("outside-agent-note")).toContainText(
      /won't send this as a HouseSigma request/i
    );
    await expect(page.getByTestId("submit-request")).toHaveCount(0);
    const plan = page.getByTestId("tour-plan-summary");
    await expect(plan).toContainText(/Salisbury/i);
    await expect(plan).toContainText(/MLS #X14239566/);
    await expect(plan).toContainText(/MLS #X14230112/);
    await expect(plan).toContainText(/MLS #X14216938/);
    await expect(plan).toContainText(/MLS #X14204242/);
    await expect(plan).not.toContainText(/\.invalid/i);
    await expect(plan).not.toContainText(/https?:\/\//i);

    await page.getByTestId("copy-tour-plan").click();
    await expect(page.getByTestId("copy-status")).toContainText(/Copied/i);

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("download-tour-plan").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.txt$/i);

    // No status-page handoff CTA — use the header view switcher
    const desktopAgent = page.getByTestId("view-agent");
    if (await desktopAgent.isVisible()) {
      await desktopAgent.click();
    } else {
      await page.getByTestId("view-agent-mobile").click();
    }
    await expect(page.getByTestId("agent-workspace")).toContainText(
      /No tour request yet/i
    );
  });

  test("visit-order map pins follow selection and order; single home has no legs", async ({
    page,
  }, testInfo) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await expect(page.getByTestId("visit-order-map")).toBeVisible();
    await expect(page.getByTestId("provisional-order-sequence")).toContainText(
      /Salisbury → Piccadilly → Strand → Princess/
    );
    await expect(page.getByTestId("visit-order-legs")).toContainText(
      /Salisbury to Piccadilly: 4 min, 2\.0 km/
    );
    await expect(page.getByTestId("visit-order-legs")).toContainText(
      /Strand to Princess: 8 min, 4\.3 km/
    );
    await expect(page.getByTestId("visit-order-caption")).toContainText(
      /not the driving route/i
    );
    await expect(
      page.getByRole("link", { name: /OpenStreetMap contributors/i })
    ).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");

    const mapCard = page.getByTestId("provisional-visit-order");
    const overflowX = await mapCard.evaluate((el) => {
      const root = el.closest("section") ?? el;
      return root.scrollWidth > root.clientWidth + 1;
    });
    expect(overflowX).toBe(false);

    await page.screenshot({
      path: `test-results/visit-map-${testInfo.project.name}.png`,
      fullPage: false,
    });
    await mapCard.screenshot({
      path: `/opt/cursor/artifacts/visit-order-map-${testInfo.project.name}.png`,
    });

    // Narrow to one home — pin only, no polyline legs
    await page.getByRole("button", { name: /Back to preferences/i }).click();
    await page.getByRole("button", { name: /Back to watched/i }).click();
    await page.getByTestId("clear-selection").click();
    await page.getByTestId("property-card-salisbury").click();
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();

    await expect(page.getByTestId("visit-pin-salisbury")).toHaveAttribute(
      "data-stop",
      "1"
    );
    await expect(page.getByTestId("visit-pin-piccadilly")).toHaveCount(0);
    await expect(page.getByTestId("visit-order-legs")).toHaveCount(0);
    await expect(page.getByTestId("visit-order-totals")).toContainText(
      /0 min driving \+ 30 min viewing = 30 min/
    );
  });

  test("reload from Request a Tour or agent view lands on Watched with selections", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
    await expect(page.getByTestId("request-tour-button")).toContainText(/\(4\)/);
    await expect(page.getByTestId("tour-preferences")).toHaveCount(0);

    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await page.getByTestId("switch-to-agent").click();
    await expect(page.getByTestId("agent-workspace")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
    await expect(page.getByTestId("agent-workspace")).toHaveCount(0);
    await expect(page.getByTestId("request-tour-button")).toContainText(/\(4\)/);
    await expect(page.getByTestId("view-request-status")).toBeVisible();
  });

  test("additional instructions start empty and stay empty after reset and samples", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("instructions")).toHaveValue("");

    await page.getByTestId("reset-demo").click();
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("instructions")).toHaveValue("");

    await page.getByTestId("sample-scenario").click();
    await page.getByRole("option", { name: /conflicts/i }).click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();
    await expect(page.getByTestId("instructions")).toHaveValue("");

    await page.getByTestId("sample-scenario").click();
    await page.getByRole("option", { name: /recommended/i }).click();
    await expect(page.getByTestId("instructions")).toHaveValue("");
  });

  test("legacy prefilled instructions clear on load; custom notes survive reload and reach agent", async ({
    page,
  }) => {
    // Persist a guided-like session with the old prefilled note (exact legacy string).
    await page.evaluate(() => {
      const existing = localStorage.getItem("sigmatour:v2");
      const parsed = existing ? JSON.parse(existing) : {};
      localStorage.setItem(
        "sigmatour:v2",
        JSON.stringify({
          ...parsed,
          view: "buyer",
          buyerStep: "watchlist",
          selectedPropertyIds: ["salisbury", "piccadilly", "princess", "strand"],
          preferences: {
            ...(parsed.preferences ?? {}),
            preferredDate: parsed.preferences?.preferredDate ?? "2026-12-19",
            alternativeDate: parsed.preferences?.alternativeDate ?? "2026-12-20",
            earliestTime: "10:00",
            latestTime: "16:00",
            flexible: false,
            priorityPropertyId: "salisbury",
            contactMethod: "email",
            workingWithAgent: false,
            agentIsHouseSigma: null,
            houseSigmaAgentId: null,
            instructions:
              "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.",
          },
          conflictResolutions: parsed.conflictResolutions ?? [],
          tourRequest: null,
          demoScenario: "default_all_fit",
          showingOverrides: parsed.showingOverrides ?? {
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
          },
        })
      );
    });
    await page.reload();
    await expect(page.getByTestId("request-tour-button")).toBeEnabled();
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("instructions")).toHaveValue("");

    await page
      .getByTestId("instructions")
      .fill("Custom note for the agent — start west.");
    await page.reload();
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("instructions")).toHaveValue(
      "Custom note for the agent — start west."
    );

    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await expect(page.getByTestId("submit-review")).toContainText(
      /Custom note for the agent/i
    );
    await page.getByTestId("submit-request").click();
    await page.getByTestId("switch-to-agent").click();
    await expect(page.getByTestId("agent-workspace")).toContainText(
      /Custom note for the agent/i
    );
  });

  test("reload after submit can reopen status without duplicating the request", async ({
    page,
  }) => {
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await expect(page.getByTestId("request-status")).toBeVisible();

    const requestId = await page.evaluate(() => {
      const raw = localStorage.getItem("sigmatour:v2");
      if (!raw) return null;
      return JSON.parse(raw).tourRequest?.id ?? null;
    });
    expect(requestId).toBeTruthy();

    await page.reload();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
    await expect(page.getByTestId("view-request-status")).toBeVisible();

    await page.getByTestId("view-request-status").click();
    await expect(page.getByTestId("request-status")).toBeVisible();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );

    const after = await page.evaluate(() => {
      const raw = localStorage.getItem("sigmatour:v2");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        id: parsed.tourRequest?.id ?? null,
        status: parsed.tourRequest?.status ?? null,
      };
    });
    expect(after?.id).toBe(requestId);
    expect(after?.status).toBe("requested");

    await page.getByRole("button", { name: /Watched list/i }).click();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
    await expect(page.getByTestId("view-request-status")).toBeVisible();
  });
});
