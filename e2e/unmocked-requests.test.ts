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
import { stubLivePokeApi, usesLivePokeApi } from "./live-api-stub";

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
    await expect(other.getByTestId("unmocked-example-answer")).toHaveText("mocked-cheri");

    // Deleted in the first tab: gone from the second one too, without a reload.
    await otherMockRow.click();
    await page.getByRole("button", { name: "Delete mock" }).click();
    await expect(mockRow).toHaveCount(0);
    await expect(otherMockRow).toHaveCount(0);
    await expect(other.getByText("Select an operation to configure")).toBeVisible();
    // Its page is told, as the first tab's is: it asks again and the network answers.
    await expect(other.getByTestId("unmocked-example-answer")).toHaveText("berry-1");

    // The second tab saves its state again. Its copy must not bring the mock back.
    const toggle = other
      .getByTestId("operation-row")
      .filter({ hasText: "GET Mimikyu" })
      .getByRole("button", { name: /Toggle.*mock/u });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    // Nor does it bring back the deleted mock's settings, for a later mock of that name to take.
    const savedNames = await other.evaluate(() => {
      const key = Object.keys(localStorage).find((name) => name.startsWith("msw-devtools-store"));
      const saved = JSON.parse((key && localStorage.getItem(key)) || "{}");
      return Object.keys(saved.state?.operations ?? {});
    });
    expect(savedNames).toContain("GET Mimikyu");
    expect(savedNames).not.toContain(UNMOCKED_MOCK_NAME);

    for (const tab of [page, other]) {
      await tab.reload();
      await waitForDemoReady(tab);
      await openDevToolsPanel(tab);
      await expect(tab.getByTestId("unmocked-example-answer")).toHaveText("berry-1");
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
      await expect(tab.getByTestId("unmocked-example-answer")).toHaveText("berry-1");
    }
    const otherUnmocked = other.getByTestId("unmocked-row").filter({ hasText: "/api/v2/berry/1" });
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
    await expect(other.getByTestId("unmocked-example-answer")).toHaveText("mocked-cheri");
  });

  test("the playground's own unmocked request shows its real answer", async ({ page }) => {
    test.skip(!usesLivePokeApi(), "needs the real PokeAPI (E2E_LIVE_POKEAPI=1)");
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    // The real answer has to fit in what the panel keeps: a longer one is listed with no body.
    await page.getByRole("tab", { name: /Unmocked/u }).click();
    await page.getByTestId("unmocked-row").filter({ hasText: "/api/v2/berry/1" }).click();
    await expect(page.getByTestId("unmocked-response")).toContainText('"name": "cheri"');
  });

  test("a mocked request is not listed", async ({ page }) => {
    await stubLivePokeApi(page.context(), { force: true });
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/fetch");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    await expect(page.getByTestId("unmocked-example-answer")).toHaveText("berry-1");

    await page.getByRole("tab", { name: /Unmocked/u }).click();
    await expect(
      page.getByTestId("unmocked-row").filter({ hasText: "/api/v2/berry/1" })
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
      page.getByTestId("unmocked-row").filter({ hasText: "/api/v2/berry/1" })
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
