import { expect, test } from "@playwright/test";

import { playgroundPersistenceKey } from "../apps/demo/src/playground-persistence";
import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  TOTAL_OPERATIONS,
  waitForDemoReady,
  waitForLiveBadges,
} from "./helpers";

const LIVE_BADGE_REGEX = /^LIVE$/u;

test.describe("DevTools Panel", () => {
  test.beforeEach(async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
  });

  test("MSW worker status is active", async ({ page }) => {
    await expect(page.locator("text=MSW Active").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("lists every registered operation", async ({ page }) => {
    const opRows = page.locator("[data-testid='operation-row']");
    await expect(opRows).toHaveCount(TOTAL_OPERATIONS, { timeout: 10_000 });

    const pageText = await page.textContent("body");
    expect(pageText).toContain("GetSnorlax");
    expect(pageText).toContain("GetPancham");
    expect(pageText).toContain("GetSalamence");
    expect(pageText).toContain("GET Gengar");
    expect(pageText).toContain("GET Charizard");
    expect(pageText).toContain("GET Tyranitar");
    expect(pageText).toContain("GET Mimikyu");
    expect(pageText).toContain("GET Mewtwo");
    expect(pageText).toContain("GetRayquaza");
    expect(pageText).toContain("GetEevee");
  });

  test("shows LIVE badges for fetched operations", async ({ page }) => {
    await waitForLiveBadges(page, 6);

    const liveBadges = page.locator("span").filter({ hasText: LIVE_BADGE_REGEX });
    const count = await liveBadges.count();
    expect(count).toBeGreaterThanOrEqual(6);
  });

  test("shows active/enabled count", async ({ page }) => {
    await expect(
      page.getByText(new RegExp(`\\d+/${TOTAL_OPERATIONS} on`, "u")).first()
    ).toBeVisible();
  });

  test("has All on and All off buttons", async ({ page }) => {
    await expect(page.locator("button").filter({ hasText: "All on" })).toBeVisible();
    await expect(page.locator("button").filter({ hasText: "All off" })).toBeVisible();
  });
});

test.describe("All on and All off", () => {
  test("leave what is saved for a mock that is not registered on the page", async ({ page }) => {
    const key = playgroundPersistenceKey("3");
    await enableAllMocksViaStorage(page);
    // Two mocks a route that is not loaded would register: one saved as on, one as off.
    await page.addInitScript((storageKey) => {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      const config = {
        activeVariantId: "variant-0",
        customHeaders: null,
        customJsonOverride: null,
        delay: 0,
        errorOverride: null,
        statusCode: null,
      };
      saved.state.operations["GET /elsewhere/on"] = { ...config, enabled: true };
      saved.state.operations["GET /elsewhere/off"] = { ...config, enabled: false };
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }, key);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    const saved = () =>
      page.evaluate((storageKey) => {
        const { operations } = JSON.parse(localStorage.getItem(storageKey) ?? "{}").state;
        return [
          operations["GET Gengar"].enabled,
          operations["GET /elsewhere/on"].enabled,
          operations["GET /elsewhere/off"].enabled,
        ];
      }, key);

    await page.getByRole("button", { name: "All off" }).click();
    await expect(page.getByText(`0/${TOTAL_OPERATIONS} on`)).toBeVisible();
    await expect.poll(saved).toStrictEqual([false, true, false]);

    await page.getByRole("button", { name: "All on" }).click();
    await expect(page.getByText(`${TOTAL_OPERATIONS}/${TOTAL_OPERATIONS} on`)).toBeVisible();
    await expect.poll(saved).toStrictEqual([true, true, false]);
  });
});
