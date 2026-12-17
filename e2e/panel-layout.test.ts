import { expect, test } from "@playwright/test";

import {
  enableAllMocksViaStorage,
  openDevToolsPanel,
  selectOperation,
  TOTAL_OPERATIONS,
  waitForDemoReady,
  waitForOperationCount,
} from "./helpers";

const rows = "[data-testid='operation-row']";

test.describe("Panel layout", () => {
  test.beforeEach(async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
  });

  test("the status bar counts the mocks that are on, next to All on and All off", async ({
    page,
  }) => {
    const count = page.getByText(`${TOTAL_OPERATIONS}/${TOTAL_OPERATIONS} on`).first();
    const allOff = page.getByRole("button", { name: "All off" });
    const status = page.getByText("MSW Active").first();
    await expect(count).toBeVisible();

    // One bar: the status, the count and the buttons share a line.
    const middle = async (locator: typeof count) => {
      const box = await locator.boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0) / 2;
    };
    expect(Math.abs((await middle(status)) - (await middle(count)))).toBeLessThan(4);
    expect(Math.abs((await middle(status)) - (await middle(allOff)))).toBeLessThan(4);
  });

  test("Find a mock keeps the mocks whose name has the text, and says when none do", async ({
    page,
  }) => {
    const search = page.getByRole("searchbox", { name: "Find a mock" });

    await search.fill("gengar");
    await expect(page.locator(rows)).toHaveText([/GET Gengar/u]);

    await search.fill("no such mock");
    await expect(page.getByTestId("empty-list")).toContainText("No mock matches.");
    await expect(page.locator(rows)).toHaveCount(0);

    await page.getByRole("button", { name: "Show all" }).click();
    await waitForOperationCount(page, TOTAL_OPERATIONS);
    await expect(search).toHaveValue("");
  });

  test("a mock changed in the panel is marked in the list, and Reset all puts it back", async ({
    page,
  }) => {
    await selectOperation(page, "GET Gengar");
    const row = page.locator(rows).filter({ hasText: "GET Gengar" });
    const marks = row.getByTestId("override-mark");
    const resetAll = page.getByRole("button", { name: "Reset all" });
    await expect(marks).toHaveCount(0);
    await expect(resetAll).toHaveCount(0);

    await page.getByLabel("Delay").fill("1500");
    await page.getByLabel("Status").fill("503");
    const body = page.getByLabel("Response JSON");
    await body.fill('{"name":"edited"}');

    await expect(marks).toHaveText(["503", "1500 ms", "body"], { timeout: 5000 });
    await expect(page.getByRole("button", { name: "Edited 1" })).toBeVisible();

    // The Edited filter lists that mock alone.
    await page.getByRole("button", { name: "Edited 1" }).click();
    await expect(page.locator(rows)).toHaveText([/GET Gengar/u]);

    await resetAll.click();

    await expect(page.getByLabel("Delay")).toHaveValue("0");
    await expect(page.getByLabel("Status")).toHaveValue("200");
    await expect(body).not.toHaveValue('{"name":"edited"}', { timeout: 5000 });
    await expect(resetAll).toHaveCount(0);
    // Nothing is edited now, so the Edited filter has nothing to list.
    await expect(page.getByTestId("empty-list")).toContainText("No mock matches.");
    await expect(page.getByRole("button", { exact: true, name: "Edited 0" })).toBeVisible();
  });

  test("a status that is not served is said so in the field and in the list", async ({ page }) => {
    await selectOperation(page, "GET Gengar");
    const marks = page.locator(rows).filter({ hasText: "GET Gengar" }).getByTestId("override-mark");
    const status = page.getByLabel("Status");

    await status.fill("4");
    await expect(page.getByText("Not served: use 200 to 599")).toBeVisible();
    await expect(status).toHaveAttribute("aria-invalid", "true");
    await expect(marks).toHaveText(["4?"]);

    await status.fill("404");
    await expect(page.getByText("Not served: use 200 to 599")).toHaveCount(0);
    await expect(status).not.toHaveAttribute("aria-invalid");
    await expect(marks).toHaveText(["404"]);
  });

  test("Reset all is not undone by a keystroke that was still waiting to be saved", async ({
    page,
  }) => {
    await selectOperation(page, "GET Gengar");
    await page.getByLabel("Delay").fill("400");
    const body = page.getByLabel("Response JSON");
    await body.fill('{"name":"typed just before the reset"}');

    // The body is saved a moment after typing stops. Reset before that moment.
    await page.getByRole("button", { name: "Reset all" }).click();

    const row = page.locator(rows).filter({ hasText: "GET Gengar" });
    await expect(row.getByTestId("override-mark")).toHaveCount(0);
    // Longer than the wait before a typed body is saved.
    await page.waitForTimeout(1200);
    await expect(row.getByTestId("override-mark")).toHaveCount(0);
    await expect(body).not.toHaveValue('{"name":"typed just before the reset"}');
  });

  test("a body typed just before a variant switch does not land on the new variant", async ({
    page,
  }) => {
    await selectOperation(page, "GetSnorlax");
    const body = page.getByLabel("Response JSON");
    await body.fill('{"data":{"typed":"just before the switch"}}');

    // The body is saved a moment after typing stops. Switch before that moment.
    await page.getByRole("combobox", { name: "Variant" }).selectOption("Not Found (empty)");

    const row = page.locator(rows).filter({ hasText: "GetSnorlax" });
    await expect(row.getByTestId("override-mark")).toHaveCount(0);
    // Longer than the wait before a typed body is saved.
    await page.waitForTimeout(1200);
    await expect(row.getByTestId("override-mark")).toHaveCount(0);
    await expect(body).not.toHaveValue('{"data":{"typed":"just before the switch"}}');
  });

  test("says so while the browser's storage is full, and stops once a change is saved", async ({
    page,
  }) => {
    const notice = page.getByTestId("save-failed-notice");
    const toggle = page
      .locator(rows)
      .filter({ hasText: "GET Gengar" })
      .getByRole("button", { name: /Toggle.*mock/u });
    await expect(notice).toHaveCount(0);

    // Filled to the last character, so nothing longer than what is saved fits.
    await page.evaluate(() => {
      let chunk = "x".repeat(1024 * 1024);
      let filler = "";
      while (chunk.length > 0) {
        try {
          localStorage.setItem("filler", filler + chunk);
          filler += chunk;
        } catch {
          chunk = chunk.slice(0, Math.floor(chunk.length / 2));
        }
      }
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(notice).toContainText("Changes are not being saved.");

    // With room again, the next change is saved.
    await page.evaluate(() => localStorage.removeItem("filler"));
    await selectOperation(page, "GET Gengar");
    await page.getByLabel("Delay").fill("300");
    await expect(notice).toHaveCount(0);
  });

  test("the body is in view when a mock is opened, with the headers behind a button", async ({
    page,
  }) => {
    await selectOperation(page, "GET Gengar");

    await expect(page.getByLabel("Response JSON")).toBeInViewport();
    await expect(page.locator("textarea[id^='headers-']")).toHaveCount(0);

    const headers = page.getByRole("button", { exact: true, name: "Headers" });
    await headers.click();
    await expect(headers).toHaveAttribute("aria-expanded", "true");
    // What the mock itself sends is listed, so an empty editor does not read as "no headers".
    const own = page.getByRole("list", { name: "Headers from the mock" });
    await expect(own).toContainText("content-type: application/json");
    const editor = page.getByLabel("Headers to add or replace");
    await expect(editor).toHaveValue("{}");
    await editor.fill('{"x-test":"1"}');

    await expect(page.getByRole("button", { name: "Headers (edited)" })).toBeVisible({
      timeout: 5000,
    });
    const row = page.locator(rows).filter({ hasText: "GET Gengar" });
    await expect(row.getByTestId("override-mark")).toHaveText(["headers"]);
    // The list stays the mock's own: the typed header is not one of them.
    await expect(own).not.toContainText("x-test");
  });

  test("a long address is cut short and the switch stays in view", async ({ page }) => {
    await page.setViewportSize({ height: 800, width: 700 });
    await selectOperation(page, "GET Gengar");

    const address = page.getByTestId("detail-address");
    await expect(address).toHaveAttribute("title", /pokeapi\.co\/api\/v2\/pokemon\/94/u);
    expect(await address.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(page.getByRole("button", { name: "Toggle mock" })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("Panel layout in a narrow window", () => {
  test.use({ viewport: { height: 800, width: 500 } });

  test("the list and the detail take turns", async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.goto("./playground/query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    // The list alone, as wide as the panel.
    const status = page.getByText("MSW Active").first();
    await expect(status).toBeVisible();
    await expect(page.getByRole("button", { name: "Toggle mock" })).toHaveCount(0);
    const firstRow = page.locator(rows).first();
    expect((await firstRow.boundingBox())?.width).toBeGreaterThan(400);

    // A mock's detail takes the list's place.
    await selectOperation(page, "GET Gengar");
    await expect(status).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Toggle mock" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel("Response JSON")).toBeVisible();

    // Back to the list, with the mock still chosen.
    await page.getByTestId("back-to-list").click();
    await expect(status).toBeVisible();
    await expect(
      page.locator(rows).filter({ hasText: "GET Gengar" }).getByRole("button").first()
    ).toHaveAttribute("aria-current", "true");
  });
});
