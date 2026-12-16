import { expect, test } from "@playwright/test";

import { enableAllMocksViaStorage, openDevToolsPanel, waitForDemoReady } from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

test.describe("Adapter refetch", () => {
  test("toggling a mock triggers a TanStack Query client refetch", async ({ page }) => {
    await stubLivePokeApi(page.context());
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    await expect(page.locator("h3", { hasText: "Gengar" }).first()).toBeVisible();

    const row = page.locator("[data-testid='operation-row']").filter({ hasText: "GET Gengar" });
    const rowToggle = row.getByRole("button", { name: /Toggle.*mock/u });
    await expect(rowToggle).toHaveAttribute("aria-pressed", "true");

    const refetch = page.waitForRequest(
      (request) => request.url() === "https://pokeapi.co/api/v2/pokemon/94"
    );
    await rowToggle.click();
    await refetch;

    await expect(rowToggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("h3", { hasText: "Charizard" }).first()).toBeVisible();
  });

  test("a mock switched in another tab is refetched in this one", async ({ context, page }) => {
    await stubLivePokeApi(context);
    const open = async (tab: typeof page) => {
      await enableAllMocksViaStorage(tab, { seedOnce: true });
      await tab.goto("./playground/query");
      await waitForDemoReady(tab);
      await openDevToolsPanel(tab);
    };
    const toggleIn = (tab: typeof page) =>
      tab
        .getByTestId("operation-row")
        .filter({ hasText: "GET Gengar" })
        .getByRole("button", { name: /Toggle.*mock/u });

    await open(page);
    const other = await context.newPage();
    await open(other);
    await expect(page.locator("h3", { hasText: "Gengar" }).first()).toBeVisible();

    const refetch = page.waitForRequest(
      (request) => request.url() === "https://pokeapi.co/api/v2/pokemon/94"
    );
    await toggleIn(other).click();
    await refetch;

    // This tab shows the mock as off, and what it now answers with.
    await expect(toggleIn(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("h3", { hasText: "Charizard" }).first()).toBeVisible();
  });
});
