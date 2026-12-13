import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  selectOperation,
  waitForDemoReady,
} from "./helpers";

const MATCHING = JSON.stringify({
  height: 15,
  id: 94,
  name: "gengar-edited",
  sprites: { front_default: "https://example.invalid/gengar.png" },
  types: [{ type: { name: "ghost" } }],
  weight: 405,
});

test.describe("Response schema", () => {
  test.beforeEach(async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    await selectOperation(page, "GET Gengar");
  });

  test("the registered body matches its schema", async ({ page }) => {
    await expect(page.locator("textarea").last()).toHaveValue(/gengar/iu);
    await expect(page.getByTestId("schema-issues")).toHaveCount(0);
  });

  test("a body that does not match is listed, and is still served", async ({ page }) => {
    const editor = page.locator("textarea").last();
    await editor.fill(
      JSON.stringify({ ...JSON.parse(MATCHING), name: "gengar-mismatch", weight: "heavy" })
    );

    const issues = page.getByTestId("schema-issues");
    await expect(issues).toBeVisible();
    await expect(issues).toContainText("weight");
    await expect(issues).toContainText("Still served as written");
    // Warned, not blocked: the page shows the edited body.
    await expect(page.locator("h3", { hasText: "gengar-mismatch" })).toHaveCount(1);
  });

  test("the list goes away once the body matches again", async ({ page }) => {
    const editor = page.locator("textarea").last();
    await editor.fill('{"name":"gengar-short"}');
    await expect(page.getByTestId("schema-issues")).toBeVisible();

    await editor.fill(MATCHING);
    await expect(page.getByTestId("schema-issues")).toHaveCount(0);
    await expect(page.locator("h3", { hasText: "gengar-edited" })).toHaveCount(1);
  });
});
