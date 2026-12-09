import { test, expect } from "@playwright/test";

test.describe("SigmaTour buyer → agent workflow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
  });

  test("happy path: select, submit, agent proposes, buyer accepts partial after verification", async ({
    page,
  }) => {
    await page.getByTestId("select-all").click();
    await page.getByTestId("request-tour-button").click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();

    await page.getByTestId("nl-input").fill(
      "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite."
    );
    await page.getByTestId("parse-nl").click();
    await expect(page.getByText(/Parsed \(deterministic rules/)).toBeVisible();

    await page.getByTestId("continue-feasibility").click();
    await expect(page.getByTestId("feasibility-review")).toBeVisible();
    await expect(page.getByTestId("assessment-salisbury")).toContainText(
      /compatible/i
    );
    await expect(page.getByTestId("assessment-piccadilly")).toContainText(
      /compatible/i
    );
    await expect(page.getByTestId("assessment-princess")).toContainText(
      /conflict/i
    );
    await expect(page.getByTestId("assessment-strand")).toContainText(
      /unverified|unknown/i
    );

    await page.getByTestId("continue-review").click();
    await expect(page.getByTestId("review-provisional-order")).toContainText(
      /Salisbury/i
    );
    await expect(page.getByTestId("review-alternative-date")).toBeVisible();
    await expect(page.getByTestId("review-conflict-choices")).toContainText(
      /Princess/i
    );
    await expect(page.getByTestId("review-conflict-choices")).toContainText(
      /Strand/i
    );
    await page.getByTestId("submit-request").click();
    await expect(page.getByTestId("request-status")).toBeVisible();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );
    await expect(page.getByTestId("request-pending-banner")).toBeVisible();

    // Persistence across refresh
    await page.reload();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );

    await page.getByRole("button", { name: "Agent", exact: true }).first().click();
    await expect(page.getByTestId("agent-workspace")).toBeVisible();
    await expect(page.getByTestId("agent-alternative-date")).toBeVisible();
    await expect(page.getByTestId("agent-provisional-order")).toContainText(
      /Salisbury/i
    );

    await page.getByTestId("verify-fixtures").click();
    // Princess must NOT be verified available for the buyer window
    await expect(page.getByTestId("verify-princess")).toContainText(
      /Outside buyer window/i
    );
    // Manual "Verified available" is not offered for outside-window homes
    await page.getByTestId("verify-princess").click();
    await expect(
      page.getByRole("option", { name: /^Verified available$/i })
    ).toHaveCount(0);
    await page.keyboard.press("Escape");
    // Strand still needs seller approval — mark verified for demo confirm path
    await page.getByTestId("verify-strand").click();
    await page.getByRole("option", { name: "Verified available" }).click();

    await page.getByTestId("send-itinerary").click();
    await expect(page.getByTestId("agent-status-badge")).toContainText(
      /Changes proposed/i
    );
    await expect(page.getByTestId("agent-action-message")).toContainText(
      /Princess/i
    );

    await page.getByRole("button", { name: "Buyer", exact: true }).first().click();
    await expect(page.getByTestId("proposed-itinerary")).toBeVisible();
    await expect(page.getByTestId("proposed-itinerary")).not.toContainText(
      /5:00 PM/i
    );
    await page.getByTestId("accept-itinerary").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Confirmed \(partial\)/i
    );
    await expect(page.getByTestId("confirmed-banner")).toBeVisible();
    await expect(page.getByTestId("request-pending-banner")).toHaveCount(0);
    const headerChip = page.getByTestId("header-status-chip");
    if (await headerChip.isVisible()) {
      await expect(headerChip).toContainText(/Confirmed \(partial\)/i);
    }

    await page.getByRole("button", { name: "Agent", exact: true }).first().click();
    await expect(page.getByTestId("agent-confirm")).toBeDisabled();
    await expect(page.getByTestId("agent-confirm")).toContainText(
      /Already confirmed/i
    );
  });

  test("request tour button stays below listing cards at scroll top", async ({
    page,
  }) => {
    await page.getByTestId("select-all").click();
    await page.evaluate(() => window.scrollTo(0, 0));
    const button = page.getByTestId("request-tour-button");
    const salisbury = page.getByTestId("property-card-salisbury");
    await expect(button).toBeVisible();
    await expect(salisbury).toBeVisible();
    const buttonBox = await button.boundingBox();
    const cardBox = await salisbury.boundingBox();
    expect(buttonBox).toBeTruthy();
    expect(cardBox).toBeTruthy();
    // Button is in document flow below the grid — never overlays card content
    expect(buttonBox!.y).toBeGreaterThanOrEqual(cardBox!.y + cardBox!.height - 1);
  });

  test("buyer change request requires a note and surfaces it to the agent", async ({
    page,
  }) => {
    await page.getByTestId("select-all").click();
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();

    await page.getByRole("button", { name: "Agent", exact: true }).first().click();
    await page.getByTestId("verify-fixtures").click();
    await page.getByTestId("verify-strand").click();
    await page.getByRole("option", { name: "Verified available" }).click();
    await page.getByTestId("send-itinerary").click();

    await page.getByRole("button", { name: "Buyer", exact: true }).first().click();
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

    await page.getByRole("button", { name: "Agent", exact: true }).first().click();
    await expect(page.getByTestId("agent-buyer-change-note")).toContainText(
      /drop Princess/i
    );
  });

  test("blocks request with no selection and supports reset", async ({
    page,
  }) => {
    await expect(page.getByTestId("request-tour-button")).toBeDisabled();
    await page.getByTestId("select-all").click();
    await expect(page.getByTestId("request-tour-button")).toBeEnabled();

    await page.getByTestId("reset-demo").click();
    await expect(page.getByTestId("request-tour-button")).toBeDisabled();
    const stored = await page.evaluate(() =>
      localStorage.getItem("sigmatour:v1")
    );
    // After reset, either cleared or back to empty selection draft
    if (stored) {
      const parsed = JSON.parse(stored);
      expect(parsed.selectedPropertyIds ?? []).toEqual([]);
      expect(parsed.tourRequest).toBeNull();
    }
  });

  test("duplicate submission is prevented", async ({ page }) => {
    await page.getByTestId("select-all").click();
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );

    // Navigate back and try identical submit via scenario path
    await page.getByRole("button", { name: /Watched list/i }).click();
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await expect(page.getByText(/identical request was already submitted/i)).toBeVisible();
  });

  test("buyer can cancel a request", async ({ page }) => {
    await page.getByTestId("select-all").click();
    await page.getByTestId("request-tour-button").click();
    await page.getByTestId("continue-feasibility").click();
    await page.getByTestId("continue-review").click();
    await page.getByTestId("submit-request").click();
    await page.getByTestId("cancel-request").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Cancelled/i
    );
  });

  test("all-fit sample scenario has no Princess conflict", async ({ page }) => {
    await page.getByTestId("sample-scenario").click();
    await page.getByRole("option", { name: /all fit/i }).click();
    await expect(page.getByTestId("tour-preferences")).toBeVisible();
    await page.getByTestId("continue-feasibility").click();
    await expect(page.getByTestId("assessment-princess")).toContainText(
      /compatible/i
    );
    await expect(page.getByTestId("assessment-strand")).toContainText(
      /compatible/i
    );
  });
});
