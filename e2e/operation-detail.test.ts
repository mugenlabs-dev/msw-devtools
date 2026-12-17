import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  selectOperation,
  waitForDemoReady,
  waitForLiveBadges,
} from "./helpers";

test.describe("Operation Detail Panel", () => {
  test.beforeEach(async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
  });

  test("clicking an operation row opens the detail panel", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    await expect(page.locator("text=GET Gengar").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Toggle mock" })).toBeVisible();
  });

  test("variant dropdown shows options", async ({ page }) => {
    await selectOperation(page, "GetSnorlax");

    const variantSelect = page.locator("select[id^='variant-']");
    await expect(variantSelect).toBeVisible();

    const options = variantSelect.locator("option");
    const count = await options.count();
    expect(count).toBe(2);

    await variantSelect.selectOption({ label: "Not Found (empty)" });
    await expect(variantSelect).toHaveValue("not-found-empty");
  });

  test("the on/off switch in the detail header works", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    const toggleBtn = page.getByRole("button", { name: "Toggle mock" });
    await expect(toggleBtn).toBeVisible();
    const state = page.getByTestId("mock-state");
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
    await expect(state).toHaveText("On");

    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    await expect(state).toHaveText("Off, real answer");

    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
    await expect(state).toHaveText("On");
  });

  test("delay input accepts numeric values", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    const delayInput = page.locator("input[id^='delay-']");
    await expect(delayInput).toBeVisible();
    await expect(delayInput).toHaveValue("0");

    await delayInput.fill("500");
    await expect(delayInput).toHaveValue("500");
  });

  test("status code input allows override and shows Reset button", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    const statusInput = page.locator("input[id^='status-']");
    // The status the mock answered with, known from the moment it is registered.
    await expect(statusInput).toHaveValue("200");

    await statusInput.fill("418");

    const resetBtn = page.locator("button").filter({ hasText: /reset/iu }).first();
    await expect(resetBtn).toBeVisible({ timeout: 3000 });

    await resetBtn.click();

    await expect(page.locator("button").filter({ hasText: /reset/iu }).first()).not.toBeVisible({
      timeout: 2000,
    });
    await expect(statusInput).toHaveValue("200");
  });

  test("JSON editor displays captured response data after fetch", async ({ page }) => {
    await waitForLiveBadges(page, 6);
    await selectOperation(page, "GET Gengar");

    await expect(page.locator("text=Response JSON").first()).toBeVisible();

    const jsonTextarea = page.locator("textarea").last();
    await expect(jsonTextarea).toBeVisible();
    const jsonValue = await jsonTextarea.inputValue();
    expect(jsonValue).toContain("gengar");
  });

  test("editing JSON shows its Reset button", async ({ page }) => {
    await waitForLiveBadges(page, 6);
    await selectOperation(page, "GET Gengar");

    const jsonTextarea = page.locator("textarea").last();
    await expect(jsonTextarea).toBeVisible();

    const resetButton = page.getByRole("button", { exact: true, name: "Reset" });
    await expect(resetButton).not.toBeVisible();

    await jsonTextarea.fill('{"custom":"data"}');

    // Wait for debounce: the Reset button appears
    await expect(resetButton).toBeVisible({ timeout: 5000 });

    await resetButton.click();

    // Wait for store update to propagate back to the textarea
    await expect(jsonTextarea).not.toHaveValue('{"custom":"data"}', { timeout: 5000 });

    const resetValue = await jsonTextarea.inputValue();
    expect(resetValue).toContain("gengar");

    await expect(resetButton).not.toBeVisible();
  });

  test("Reset drops text that is not JSON", async ({ page }) => {
    await waitForLiveBadges(page, 6);
    await selectOperation(page, "GET Gengar");

    const jsonTextarea = page.locator("textarea").last();
    const resetButton = page.getByRole("button", { exact: true, name: "Reset" });
    await jsonTextarea.fill('{"custom":"data"}');
    await expect(resetButton).toBeVisible({ timeout: 5000 });

    await jsonTextarea.fill("not json");
    await expect(page.getByText("Invalid JSON")).toBeVisible();

    await resetButton.click();

    await expect(jsonTextarea).toHaveValue(/gengar/u, { timeout: 5000 });
    await expect(page.getByText("Invalid JSON")).not.toBeVisible();
    await expect(resetButton).not.toBeVisible();
  });

  test("the JSON editor colours its text and keeps the caret in view while typing at the end", async ({
    page,
  }) => {
    await waitForLiveBadges(page, 6);
    await selectOperation(page, "GET Gengar");

    const editor = page.locator("textarea").last();
    const layer = page.getByTestId("json-highlight");
    await expect(layer).toHaveText(await editor.inputValue());
    // A key and a string are each shown in their colour by the layer under the see-through
    // field. The page is light, so the devtools are, and so is the panel.
    await expect(layer.locator("span", { hasText: '"name"' }).first()).toHaveCSS(
      "color",
      "rgb(52, 64, 84)"
    );
    await expect(layer.locator("span", { hasText: '"gengar"' }).first()).toHaveCSS(
      "color",
      "rgb(105, 56, 239)"
    );
    await expect(editor).toHaveCSS("color", "rgba(0, 0, 0, 0)");

    // The box around the field scrolls, not the field. Typing at the end has to scroll it.
    // The search field has a box of the same kind: this is the one around the editor.
    const box = page.locator("[data-msw-dt-input-box]").filter({ has: layer });
    await editor.click();
    await page.keyboard.press("Meta+ArrowDown");
    await page.keyboard.press("Control+End");
    await page.keyboard.type("\n\n\n\n\n\n\n\n");

    await expect
      .poll(() => box.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
      .toBeLessThan(24);
    await expect(box).toHaveJSProperty("scrollLeft", 0);
    expect(await box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });

  test("error override buttons are visible and toggle correctly", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    for (const label of ["401", "404", "429", "500", "Network error"]) {
      await expect(
        page.getByRole("button", { name: `Set error override to ${label}` })
      ).toBeVisible();
    }

    const btn500 = page.getByRole("button", { name: "Set error override to 500" });
    await btn500.click();

    await expect(btn500).toHaveAttribute("aria-pressed", "true");
    const notice = page.getByTestId("error-override-notice");
    await expect(notice).toHaveText(
      "Answering with error 500. The status, headers and body below are not served.Turn off"
    );
    // The editors stay in view under the notice.
    await expect(page.getByLabel("Response JSON")).toBeVisible();
    await expect(page.getByLabel("Status")).toBeVisible();

    await btn500.click();

    await expect(btn500).toHaveAttribute("aria-pressed", "false");
    await expect(notice).toHaveCount(0);
    await expect(page.getByLabel("Response JSON")).toBeVisible();
  });

  test("Network error override says so, and Turn off ends it", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    const networkBtn = page.getByRole("button", {
      name: "Set error override to Network error",
    });
    await networkBtn.click();

    const notice = page.getByTestId("error-override-notice");
    await expect(notice).toContainText("Answering with a network error.");

    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(notice).toHaveCount(0);
    await expect(networkBtn).toHaveAttribute("aria-pressed", "false");
  });

  test("with the mock off, the error notice says the real network answers", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    await page.getByRole("button", { name: "Set error override to 500" }).click();
    const notice = page.getByTestId("error-override-notice");
    await expect(notice).toContainText("Answering with error 500.");

    await page.getByRole("button", { name: "Toggle mock" }).click();
    await expect(notice).toHaveText(
      "The mock is off, so the real network answers. Once on, it answers with error 500.Remove error"
    );

    await page.getByRole("button", { name: "Remove error" }).click();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Toggle mock" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });
});
