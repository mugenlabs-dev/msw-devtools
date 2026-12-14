import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  expectUnmockedQueryBecomesMock,
  expectUnmockedRequestBecomesMock,
  mockTheUnmockedRequest,
  openDevToolsPanel,
  TOTAL_OPERATIONS,
  UNMOCKED_MOCK_NAME,
  waitForDemoReady,
} from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

test.describe("Unmocked requests", () => {
  test("a request with no mock is listed, mocked from the panel, kept on reload and deleted", async ({
    page,
  }) => {
    await expectUnmockedRequestBecomesMock(page, { path: "./playground/fetch" });
  });

  test("a GraphQL query with no mock is listed, mocked from the panel, kept on reload and deleted", async ({
    page,
  }) => {
    await expectUnmockedQueryBecomesMock(page, { path: "./playground/fetch" });
  });

  test("a mock deleted in one tab does not come back from another tab", async ({
    context,
    page,
  }) => {
    await stubLivePokeApi(context, { force: true });
    await enableAllMocksViaStorage(page, { seedOnce: true });
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    const { mockRow } = await mockTheUnmockedRequest(page);

    // A second tab opens and takes the mock from the saved state.
    const other = await context.newPage();
    await enableAllMocksViaStorage(other, { seedOnce: true });
    await other.goto("./playground/fetch");
    await waitForDemoReady(other);
    await openDevToolsPanel(other);
    const otherMockRow = other.getByTestId("operation-row").filter({ hasText: UNMOCKED_MOCK_NAME });
    await expect(otherMockRow).toBeVisible();
    await expect(other.getByTestId("unmocked-example-answer")).toHaveText("mocked-pikachu");

    // Deleted in the first tab: gone from the second one too, without a reload.
    await otherMockRow.click();
    await page.getByRole("button", { name: "Delete mock" }).click();
    await expect(mockRow).toHaveCount(0);
    await expect(otherMockRow).toHaveCount(0);
    await expect(other.getByText("Select an operation to configure")).toBeVisible();

    // The second tab saves its state again. Its copy must not bring the mock back.
    const toggle = other
      .getByTestId("operation-row")
      .filter({ hasText: "GET Mimikyu" })
      .getByRole("button", { name: /Toggle.*mock/u });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    for (const tab of [page, other]) {
      await tab.reload();
      await waitForDemoReady(tab);
      await openDevToolsPanel(tab);
      await expect(tab.getByTestId("unmocked-example-answer")).toHaveText("pokemon-25");
      await expect(
        tab.getByTestId("operation-row").filter({ hasText: UNMOCKED_MOCK_NAME })
      ).toHaveCount(0);
    }
  });

  test("a mock made in one tab starts answering in another open tab", async ({ context, page }) => {
    await stubLivePokeApi(context, { force: true });
    const other = await context.newPage();
    for (const tab of [page, other]) {
      await enableAllMocksViaStorage(tab, { seedOnce: true });
      await tab.goto("./playground/fetch");
      await waitForDemoReady(tab);
      await openDevToolsPanel(tab);
      await expect(tab.getByTestId("unmocked-example-answer")).toHaveText("pokemon-25");
    }
    const otherUnmocked = other
      .getByTestId("unmocked-row")
      .filter({ hasText: "/api/v2/pokemon/25" });
    await other.getByRole("tab", { name: /Unmocked/u }).click();
    await expect(otherUnmocked).toBeVisible();

    await mockTheUnmockedRequest(page);

    // The other tab has the mock, and no longer lists its request as unmocked.
    await expect(otherUnmocked).toHaveCount(0);
    await other.getByRole("tab", { name: /Mocks/u }).click();
    await expect(
      other.getByTestId("operation-row").filter({ hasText: UNMOCKED_MOCK_NAME })
    ).toBeVisible();
    await other.reload();
    await waitForDemoReady(other);
    await expect(other.getByTestId("unmocked-example-answer")).toHaveText("mocked-pikachu");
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
