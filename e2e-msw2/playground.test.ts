import { expect, test } from "@playwright/test";

import { playgroundPersistenceKey } from "../apps/demo/src/playground-persistence";
import {
  enableAllMocksViaStorage,
  expectUnmockedQueryBecomesMock,
  expectUnmockedRequestBecomesMock,
  openDevToolsPanel,
  selectOperation,
  waitForDemoReady,
} from "../e2e/helpers";
import { stubLivePokeApi } from "../e2e/live-api-stub";

const msw2Storage = { persistenceKey: playgroundPersistenceKey("2") };

test.describe("MSW 2 playground", () => {
  test("query page shows Charizard and Gengar", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./query");
    await waitForDemoReady(page);
    await expect(page.locator("h3", { hasText: "Charizard" }).first()).toBeVisible();
    await expect(page.locator("h3", { hasText: "Gengar" }).first()).toBeVisible();
  });

  test("devtools panel lists operations and the MSW 2 pill is active", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    await expect(page.getByText("GET Charizard").first()).toBeAttached();
    await expect(page.getByText("GET Gengar").first()).toBeAttached();
    await expect(page.getByText("GetPancham").first()).toBeAttached();
    await expect(page.getByText("MSW Active").first()).toBeAttached();
    await expect(page.getByTestId("msw-switch-2")).toHaveAttribute("data-active", "true");
    await expect(page.getByTestId("msw-switch-2")).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("msw-switch-2")).toHaveText("2.x");
    await expect(page.getByTestId("msw-switch-3")).toHaveAttribute("data-active", "false");
    await expect(page.getByTestId("msw-switch-3")).toHaveText("3.x");
    await expect(page.getByTestId("msw-switch-2")).toHaveAttribute("href", "/msw2/query");
    await expect(page.getByTestId("msw-switch-3")).toHaveAttribute("href", "/playground/query");
  });

  test("turning a mock off refetches from PokeAPI", async ({ page }) => {
    await stubLivePokeApi(page.context());
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);

    const row = page.locator("[data-testid='operation-row']").filter({ hasText: "GET Gengar" });
    const rowToggle = row.getByRole("button", { name: /Toggle.*mock/u });
    await expect(rowToggle).toHaveAttribute("aria-pressed", "true");

    const refetch = page.waitForResponse(
      (response) => response.url() === "https://pokeapi.co/api/v2/pokemon/94"
    );
    await rowToggle.click();
    // Only network bodies carry `abilities`, so this one got past MSW.
    expect(await (await refetch).text()).toContain('"abilities"');

    await expect(rowToggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("h3", { hasText: "Gengar" }).first()).toBeVisible();
    await expect(page.locator("h3", { hasText: "Charizard" }).first()).toBeVisible();
  });

  test("a request with no mock is listed, mocked from the panel, kept on reload and deleted", async ({
    page,
  }) => {
    await expectUnmockedRequestBecomesMock(page, { ...msw2Storage, path: "./fetch" });
  });

  test("a GraphQL query with no mock is listed, mocked from the panel, kept on reload and deleted", async ({
    page,
  }) => {
    await expectUnmockedQueryBecomesMock(page, { ...msw2Storage, path: "./fetch" });
  });

  test("a body that does not match its schema is listed, and is still served", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./query");
    await waitForDemoReady(page);
    await openDevToolsPanel(page);
    await selectOperation(page, "GET Gengar");
    await expect(page.getByTestId("schema-issues")).toHaveCount(0);

    await page.locator("textarea").last().fill('{"name":"gengar-mismatch"}');

    await expect(page.getByTestId("schema-issues")).toContainText("weight");
    await expect(page.locator("h3", { hasText: "gengar-mismatch" })).toHaveCount(1);
  });

  test("library tabs open each shared page", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./query");
    await waitForDemoReady(page);

    const libraries = page.getByRole("navigation", { name: "Libraries" });
    const pages = [
      ["SWR", "SWR"],
      ["URQL", "URQL"],
      ["RTK Query", "RTK Query"],
      ["Apollo", "Apollo Client"],
      ["Fetch + Axios", "Fetch + Axios"],
      ["TanStack Query", "TanStack Query"],
    ] as const;

    for (const [tab, heading] of pages) {
      await libraries.getByRole("link", { exact: true, name: tab }).click();
      await expect(page.getByRole("heading", { exact: true, name: heading })).toBeVisible();
    }
  });

  test("the version switch keeps the open library", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./fetch");
    await waitForDemoReady(page);

    await expect(page.getByTestId("msw-switch-2")).toHaveAttribute("href", "/msw2/fetch");
    await expect(page.getByTestId("msw-switch-3")).toHaveAttribute("href", "/playground/fetch");
  });

  test("code samples import graphql from the MSW 2 entry point", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);

    for (const slug of ["query", "swr"]) {
      await page.goto(`./${slug}`);
      await waitForDemoReady(page);
      const sample = page.locator("code", { hasText: "registerGraphqlMocks" });
      await expect(sample).toContainText(/import \{ graphql.*\} from "msw";/u);
      await expect(sample).not.toContainText("msw/graphql");
    }
  });

  test("GraphQL cards give up on a live API that does not answer", async ({ context, page }) => {
    await stubLivePokeApi(context, { force: true });
    // Registered last, so it wins: the GraphQL API takes the request and never answers.
    await context.route("https://graphql.pokeapi.co/**", () => undefined);
    await page.clock.install();
    await page.goto("./apollo");
    await expect(page.getByRole("button", { name: "Refetch" })).toHaveCount(6, { timeout: 30_000 });

    await page.clock.fastForward(10_000);

    await expect(page.getByText("The live API did not answer.")).toHaveCount(6);
  });

  test("index opens the query page", async ({ page }) => {
    await enableAllMocksViaStorage(page, msw2Storage);
    await page.goto("./");
    await expect(page).toHaveURL(/\/msw2\/query\/?$/u);
    await waitForDemoReady(page);
    await expect(page.locator("h3", { hasText: "Charizard" }).first()).toBeVisible();
  });
});
