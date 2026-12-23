import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { openDevToolsPanel } from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

/** One card that uses fetch and one that uses axios, with the id its request asks for. */
const CARDS = [
  ["GET Mimikyu", "mimikyu", 778],
  ["GET Sylveon", "sylveon", 700],
] as const;

/** Counts the answers the page itself gets from the URL, the mock's included. Call it before `goto`. */
const countAnswers = async (page: Page, url: string) => {
  await page.addInitScript((counted) => {
    const send = window.fetch;
    window.fetch = async (input, init) => {
      const response = await send(input, init);
      const asked = input instanceof Request ? input.url : String(input);
      if (asked === counted) {
        document.documentElement.dataset.answers = String(
          Number(document.documentElement.dataset.answers ?? 0) + 1
        );
      }
      return response;
    };
  }, url);
  return () => page.evaluate(() => Number(document.documentElement.dataset.answers ?? 0));
};

test.describe("a live answer that comes after the mock was switched on", () => {
  for (const [operation, name, id] of CARDS) {
    test(`${operation}: the card keeps the mock's answer`, async ({ context, page }) => {
      test.setTimeout(60_000);
      await stubLivePokeApi(context, { force: true });
      // Registered last, so it wins: the live API holds its answer until the test lets it go.
      let answerNow: () => void = () => undefined;
      const held = new Promise<void>((resolve) => {
        answerNow = resolve;
      });
      const url = `https://pokeapi.co/api/v2/pokemon/${id}`;
      let asked = 0;
      await context.route(url, async (route) => {
        asked += 1;
        await held;
        await route.fulfill({
          body: JSON.stringify({ name: "late-live-answer", types: [] }),
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
        });
      });
      const answers = await countAnswers(page, url);
      await page.goto("./playground/fetch");
      await expect.poll(() => asked, { timeout: 30_000 }).toBeGreaterThan(0);
      await openDevToolsPanel(page);

      const row = page.locator("[data-testid='operation-row']").filter({ hasText: operation });
      await row.getByRole("button", { name: /Toggle.*mock/u }).click();
      const card = page.locator(".pokemon-card h3", { hasText: name });
      await expect(card).toBeVisible();

      const before = await answers();
      answerNow();
      await expect.poll(answers).toBe(before + asked);

      await expect(page.getByText("late-live-answer")).toHaveCount(0);
      await expect(card).toBeVisible();
    });
  }
});
