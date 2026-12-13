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

  test("Mocked/Passthrough toggle works", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    const toggleBtn = page.getByRole("button", { name: "Toggle mock" });
    await expect(toggleBtn).toBeVisible();
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
    await expect(toggleBtn).toContainText("Mocked");

    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    await expect(toggleBtn).toContainText("Passthrough");

    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
    await expect(toggleBtn).toContainText("Mocked");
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
    await expect(statusInput).toBeVisible();

    await statusInput.fill("418");

    const resetBtn = page.locator("button").filter({ hasText: /reset/iu }).first();
    await expect(resetBtn).toBeVisible({ timeout: 3000 });

    await resetBtn.click();

    await expect(page.locator("button").filter({ hasText: /reset/iu }).first()).not.toBeVisible({
      timeout: 2000,
    });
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

  test("editing JSON shows Reset to Default button", async ({ page }) => {
    await waitForLiveBadges(page, 6);
    await selectOperation(page, "GET Gengar");

    const jsonTextarea = page.locator("textarea").last();
    await expect(jsonTextarea).toBeVisible();

    await expect(page.locator("button").filter({ hasText: "Reset to Default" })).not.toBeVisible();

    await jsonTextarea.fill('{"custom":"data"}');

    // Wait for debounce — "Reset to Default" button appears
    await expect(page.locator("button").filter({ hasText: "Reset to Default" })).toBeVisible({
      timeout: 5000,
    });

    await page.locator("button").filter({ hasText: "Reset to Default" }).click();

    // Wait for store update to propagate back to the textarea
    await expect(jsonTextarea).not.toHaveValue('{"custom":"data"}', { timeout: 5000 });

    const resetValue = await jsonTextarea.inputValue();
    expect(resetValue).toContain("gengar");

    await expect(page.locator("button").filter({ hasText: "Reset to Default" })).not.toBeVisible();
  });

  test("the JSON editor colours its text and keeps the caret in view while typing at the end", async ({
    page,
  }) => {
    await waitForLiveBadges(page, 6);
    await selectOperation(page, "GET Gengar");

    const editor = page.locator("textarea").last();
    const layer = page.getByTestId("json-highlight");
    await expect(layer).toHaveText(await editor.inputValue());
    // A key is shown in the key colour by the layer under the see-through field.
    await expect(layer.locator("span", { hasText: '"name"' }).first()).toHaveCSS(
      "color",
      "rgb(147, 197, 253)"
    );
    await expect(editor).toHaveCSS("color", "rgba(0, 0, 0, 0)");

    // The box around the field scrolls, not the field. Typing at the end has to scroll it.
    const box = page.locator("[data-msw-dt-input-box]");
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

    await expect(page.locator("text=Error Override").first()).toBeVisible();

    for (const label of ["401", "404", "429", "500", "Network Error"]) {
      await expect(
        page.getByRole("button", { name: `Set error override to ${label}` })
      ).toBeVisible();
    }

    const btn500 = page.getByRole("button", { name: "Set error override to 500" });
    await btn500.click();

    await expect(btn500).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("text=Response JSON")).not.toBeVisible();
    await expect(page.locator("text=Error override active: 500")).toBeVisible();

    await btn500.click();

    await expect(btn500).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("text=Response JSON").first()).toBeVisible();
  });

  test("Network Error override shows network error message", async ({ page }) => {
    await selectOperation(page, "GET Gengar");

    const networkBtn = page.getByRole("button", {
      name: "Set error override to Network Error",
    });
    await networkBtn.click();

    await expect(page.locator("text=Network error -- no response body")).toBeVisible();
    await expect(page.locator("text=Response JSON")).not.toBeVisible();
  });
});
