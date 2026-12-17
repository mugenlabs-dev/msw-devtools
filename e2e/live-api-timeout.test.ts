import { expect, test } from "@playwright/test";

import { playgroundPersistenceKey } from "../apps/demo/src/playground-persistence";
import { enableAllMocksViaStorage } from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

const GAVE_UP = "The live API did not answer.";

/** Each page with GraphQL cards, and how many it has. */
const GRAPHQL_CARDS = [
  ["query", 3],
  ["swr", 3],
  ["urql", 6],
  ["rtk-query", 3],
  ["apollo", 6],
] as const;

test.describe("a live API that does not answer", () => {
  test.beforeEach(async ({ context, page }) => {
    await stubLivePokeApi(context, { force: true });
    // Registered last, so it wins: the GraphQL API takes the request and never answers.
    await context.route("https://graphql.pokeapi.co/**", () => undefined);
    await page.clock.install();
  });

  for (const [slug, cards] of GRAPHQL_CARDS) {
    test(`${slug}: the GraphQL cards give up and say so`, async ({ page }) => {
      await page.goto(`./playground/${slug}`);
      await expect(page.getByRole("button", { name: "Refetch" })).toHaveCount(6, {
        timeout: 30_000,
      });
      await expect(page.getByText(GAVE_UP)).toHaveCount(0);

      await page.clock.fastForward(10_000);

      await expect(page.getByText(GAVE_UP)).toHaveCount(cards);
    });
  }

  test("a mock with a delay longer than the limit still answers", async ({ page }) => {
    await enableAllMocksViaStorage(page);
    await page.addInitScript((storageKey) => {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      saved.state.operations.GetEevee.delay = 12_000;
      localStorage.setItem(storageKey, JSON.stringify(saved));
    }, playgroundPersistenceKey("3"));
    await page.goto("./playground/urql");
    await expect(page.locator("h3", { hasText: /lapras/iu })).toBeVisible({ timeout: 30_000 });

    await page.clock.fastForward(11_000);
    await expect(page.getByText(GAVE_UP)).toHaveCount(0);

    await page.clock.fastForward(2000);
    await expect(page.locator("h3", { hasText: /eevee/iu })).toBeVisible();
  });
});
