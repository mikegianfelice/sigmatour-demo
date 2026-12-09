import { test, expect } from "@playwright/test";

test.describe("SigmaTour buyer → agent workflow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId("watched-properties")).toBeVisible();
  });

  test("happy path: select, submit, agent proposes, buyer accepts after verification", async ({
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
    await page.getByTestId("submit-request").click();
    await expect(page.getByTestId("request-status")).toBeVisible();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );

    // Persistence across refresh
    await page.reload();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Requested/i
    );

    await page.getByRole("button", { name: "Agent", exact: true }).first().click();
    await expect(page.getByTestId("agent-workspace")).toBeVisible();
    await page.getByTestId("verify-fixtures").click();
    // Strand still needs seller approval — mark verified for demo confirm path
    await page.getByTestId("verify-strand").click();
    await page.getByRole("option", { name: "Verified available" }).click();
    // Princess conflict: mark separately by verifying evening alternative as available after agent resolution
    await page.getByTestId("verify-princess").click();
    await page.getByRole("option", { name: "Verified available" }).click();

    await page.getByTestId("send-itinerary").click();
    await expect(page.getByTestId("agent-status-badge")).toContainText(
      /Changes proposed/i
    );

    await page.getByRole("button", { name: "Buyer", exact: true }).first().click();
    await expect(page.getByTestId("proposed-itinerary")).toBeVisible();
    await page.getByTestId("accept-itinerary").click();
    await expect(page.getByTestId("request-status-badge")).toContainText(
      /Confirmed/i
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
});
