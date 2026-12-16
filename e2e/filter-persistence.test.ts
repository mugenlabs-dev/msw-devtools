import { expect, test } from "@playwright/test";

import { playgroundPersistenceKey } from "../apps/demo/src/playground-persistence";
import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  waitForDemoReady,
  waitForOperationCount,
} from "./helpers";

test.describe("Filter & Sort Persistence", () => {
  test("filter and sort state persists across page reload", async ({ page }) => {
    await enableAllMocksViaStorage(page, { seedOnce: true });
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    // Set filter to "rest"
    await page
      .locator("button")
      .filter({ hasText: /^rest \d+$/iu })
      .first()
      .click();
    await waitForOperationCount(page, 15);

    // Set sort to "a-z"
    await page.locator("select").first().selectOption("a-z");

    // Verify current state shows only REST operations
    const opTexts = await page.locator("[data-testid='operation-row']").allTextContents();
    const combinedText = opTexts.join(" ");
    expect(combinedText).toContain("GET Gengar");
    expect(combinedText).not.toContain("GetSnorlax");

    // Reload the page to verify persistence
    await page.reload();
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    // Verify filter is still "rest" — only REST operations visible
    await waitForOperationCount(page, 15);
    const opTextsAfter = await page.locator("[data-testid='operation-row']").allTextContents();
    const combinedTextAfter = opTextsAfter.join(" ");
    expect(combinedTextAfter).toContain("GET Gengar");
    expect(combinedTextAfter).not.toContain("GetSnorlax");

    // Verify sort is still "a-z"
    const sortSelect = page.locator("select").first();
    await expect(sortSelect).toHaveValue("a-z");
  });

  test("two tabs that hold the mocks in a different order do not rewrite each other's saved state", async ({
    context,
    page,
  }) => {
    const key = playgroundPersistenceKey("3");
    // Counts what each tab writes under the devtools' key.
    await context.addInitScript((storageKey) => {
      const counted = window as unknown as { savedWrites: number };
      counted.savedWrites = 0;
      const { setItem } = Storage.prototype;
      Storage.prototype.setItem = function countWrites(name: string, value: string) {
        if (name === storageKey) {
          counted.savedWrites += 1;
        }
        setItem.call(this, name, value);
      };
    }, key);
    const writes = (tab: typeof page) =>
      tab.evaluate(() => (window as unknown as { savedWrites: number }).savedWrites);
    const open = async (tab: typeof page) => {
      await enableAllMocksViaStorage(tab, { seedOnce: true });
      await tab.goto("./playground/query");
      await waitForDemoReady(tab);
      await openDevToolsPanel(tab);
    };

    await open(page);
    // Saved again with the mocks in the opposite order, as a tab that
    // registered them in that order would. The next tab starts from it.
    await page.evaluate((storageKey) => {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      saved.state.operations = Object.fromEntries(Object.entries(saved.state.operations).reverse());
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }, key);
    const other = await context.newPage();
    await open(other);

    const toggleIn = (tab: typeof page) =>
      tab
        .getByTestId("operation-row")
        .filter({ hasText: "GET Gengar" })
        .getByRole("button", { name: /Toggle.*mock/u });
    const before = [await writes(page), await writes(other)];
    await toggleIn(page).click();
    await expect(toggleIn(other)).toHaveAttribute("aria-pressed", "false");
    // Time for an answer to the write, and an answer to that.
    await page.waitForTimeout(1500);

    // One write: the change itself. The other tab reads it and writes nothing back.
    expect([await writes(page), await writes(other)]).toStrictEqual([before[0] + 1, before[1]]);

    // Requests in the other tab change what it shows as live, which is not
    // saved: it must not save the same settings again in its own order.
    await other.getByRole("link", { name: "SWR" }).click();
    await expect(other).toHaveURL(/playground\/swr/u);
    await waitForDemoReady(other);
    await other.waitForTimeout(500);
    expect([await writes(page), await writes(other)]).toStrictEqual([before[0] + 1, before[1]]);
  });
});
