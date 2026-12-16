import { expect, type Locator, test } from "@playwright/test";
import axe from "axe-core";

import { WCAG_RULES } from "../packages/core/.storybook/accessibility-rules";
import { enableAllMocksViaStorage, openDevToolsPanel, waitForDemoReady } from "./helpers";
import { stubLivePokeApi } from "./live-api-stub";

/** One line per failing element of the panel, so a failure reads as what to fix. */
const panelFailures = (panel: Locator): Promise<string[]> =>
  panel.evaluate(async (root, rules) => {
    const results = await (globalThis as unknown as { axe: typeof import("axe-core") }).axe.run(
      root,
      rules
    );
    return results.violations.flatMap((violation) =>
      violation.nodes.map((node) => {
        const measured = [...node.any, ...node.all, ...node.none].map((check) => check.message);
        return `${violation.id} at ${node.target.join(" ")}: ${measured.join(" ") || violation.help}`;
      })
    );
  }, WCAG_RULES);

// The stories check every state of the panel on its own. This checks the panel where it
// runs: inside the devtools, on a page with its own styles, in the theme the devtools take
// from the system.
for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`Accessibility in a ${colorScheme} system`, () => {
    test.use({ colorScheme });

    test("the open panel passes axe on both tabs, with a row selected", async ({ page }) => {
      await stubLivePokeApi(page.context(), { force: true });
      await enableAllMocksViaStorage(page);
      await page.goto("./playground/fetch");
      await waitForDemoReady(page);
      await openDevToolsPanel(page);
      await page.evaluate(axe.source);
      const panel = page.getByTestId("msw-devtools-panel");
      // The panel is drawn in the theme of the devtools around it.
      await expect(panel).toHaveAttribute("data-msw-dt-theme", colorScheme);

      await panel.getByTestId("operation-row").first().getByRole("button").first().click();
      await expect(panel.getByRole("button", { name: "Toggle mock" })).toBeVisible();
      expect(await panelFailures(panel)).toStrictEqual([]);

      await panel.getByRole("tab", { name: /Unmocked/u }).click();
      await panel.getByTestId("unmocked-row").first().click();
      await expect(panel.getByRole("button", { name: "Mock this request" })).toBeVisible();
      expect(await panelFailures(panel)).toStrictEqual([]);
    });
  });
}
