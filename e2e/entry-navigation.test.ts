import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  REST_MISSINGNO,
  waitForDemoReady,
  waitForLiveBadges,
} from "./helpers";

test.describe("entry navigation", () => {
  test("header Playground link from the docs home serves mocks", async ({ page }) => {
    await enableAllMocksViaStorage(page, {
      overrides: { "GET Charizard": REST_MISSINGNO },
    });
    await page.goto("./");
    const scopesBefore = await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistrations()).map((registration) => registration.scope)
    );
    expect(scopesBefore).toEqual([]);

    await page.getByRole("link", { exact: true, name: "Playground" }).click();

    await expect(page).toHaveURL(/\/playground\/query\/?$/u);
    await waitForDemoReady(page);
    await expect(page.locator("h3", { hasText: /missingno/iu })).toHaveCount(1);
    await openDevToolsPanel(page);
    await waitForLiveBadges(page, 6);

    const controller = await page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL ?? ""
    );
    expect(controller).toMatch(/\/mockServiceWorker\.js$/u);
    expect(controller).not.toContain("/playground/");
  });

  test("the version switch keeps the open library", async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);

    await expect(page.getByTestId("msw-switch-3")).toHaveAttribute("href", "/playground/fetch");
    await expect(page.getByTestId("msw-switch-2")).toHaveAttribute("href", "/msw2/fetch");
  });

  test("code samples import graphql from the MSW 3 entry point", async ({ page }) => {
    await enableAllMocksViaStorage(page);

    for (const slug of ["query", "swr"]) {
      await page.goto(`./playground/${slug}`);
      await waitForDemoReady(page);
      await expect(page.locator("code", { hasText: "registerGraphqlMocks" })).toContainText(
        'import { graphql } from "msw/graphql";'
      );
    }
  });
});
