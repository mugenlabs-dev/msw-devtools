import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  expectUnmockedRequestBecomesMock,
  openDevToolsPanel,
  TOTAL_OPERATIONS,
  waitForDemoReady,
} from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

test.describe("Unmocked requests", () => {
  test("a request with no mock is listed, mocked from the panel, kept on reload and deleted", async ({
    page,
  }) => {
    await expectUnmockedRequestBecomesMock(page, { path: "./playground/fetch" });
  });

  test("a mocked request is not listed", async ({ page }) => {
    await stubLivePokeApi(page.context(), { force: true });
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    await expect(page.getByTestId("unmocked-example-answer")).toHaveText("pokemon-25");

    await page.getByRole("tab", { name: /Unmocked/u }).click();
    await expect(
      page.getByTestId("unmocked-row").filter({ hasText: "/api/v2/pokemon/25" })
    ).toBeVisible();
    // The six cards on this page are answered by mocks: none of their requests is listed.
    for (const id of ["778", "197", "196", "700", "150", "149"]) {
      await expect(
        page.getByTestId("unmocked-row").filter({ hasText: `/api/v2/pokemon/${id}` })
      ).toHaveCount(0);
    }
  });

  test("a mock switched off in the panel is not listed as unmocked", async ({ page }) => {
    await stubLivePokeApi(page.context(), { force: true });
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    const live = page.waitForResponse(
      (response) => response.url() === "https://pokeapi.co/api/v2/pokemon/778"
    );
    const row = page.getByTestId("operation-row").filter({ hasText: "GET Mimikyu" });
    await row.getByRole("button", { name: /Toggle.*mock/u }).click();
    await live;

    await page.getByRole("tab", { name: /Unmocked/u }).click();
    await expect(
      page.getByTestId("unmocked-row").filter({ hasText: "/api/v2/pokemon/25" })
    ).toBeVisible();
    await expect(
      page.getByTestId("unmocked-row").filter({ hasText: "/api/v2/pokemon/778" })
    ).toHaveCount(0);
  });

  test("the Mocks tab still lists every registered mock", async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    await expect(page.getByRole("tab", { name: /Mocks/u })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await expect(page.getByTestId("operation-row")).toHaveCount(TOTAL_OPERATIONS);
  });
});
