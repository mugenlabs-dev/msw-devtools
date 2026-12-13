import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  TOTAL_OPERATIONS,
  waitForDemoReady,
} from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

test.describe("Mock Toggling", () => {
  test.beforeEach(async ({ page }) => {
    await stubLivePokeApi(page.context());
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
  });

  test("All On enables all mocks", async ({ page }) => {
    await page.locator("button").filter({ hasText: "All Off" }).click();
    await expect(page.locator(`text=0/${TOTAL_OPERATIONS} active`).first()).toBeVisible({
      timeout: 5000,
    });

    await page.locator("button").filter({ hasText: "All On" }).click();
    await expect(
      page.locator(`text=${TOTAL_OPERATIONS}/${TOTAL_OPERATIONS} active`).first()
    ).toBeVisible({ timeout: 5000 });
  });

  test("All Off disables all mocks", async ({ page }) => {
    await page.locator("button").filter({ hasText: "All Off" }).click();
    await expect(page.locator(`text=0/${TOTAL_OPERATIONS} active`).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("individual operation toggle via row switch", async ({ page }) => {
    const row = page.locator("[data-testid='operation-row']").filter({ hasText: "GET Gengar" });
    await expect(row).toBeVisible();

    const rowToggle = row.getByRole("button", { name: /Toggle.*mock/u });
    await expect(rowToggle).toBeVisible();
    await expect(rowToggle).toHaveAttribute("aria-pressed", "true");

    // Disable
    await rowToggle.click();
    await expect(rowToggle).toHaveAttribute("aria-pressed", "false");
    await expect(
      page.locator(`text=${TOTAL_OPERATIONS - 1}/${TOTAL_OPERATIONS} active`).first()
    ).toBeVisible({ timeout: 5000 });

    // Re-enable
    await rowToggle.click();
    await expect(rowToggle).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.locator(`text=${TOTAL_OPERATIONS}/${TOTAL_OPERATIONS} active`).first()
    ).toBeVisible({ timeout: 5000 });
  });
});
