import { defineConfig } from "vitest/config";
import { mswHasGraphqlSubpath } from "./src/test-utils/msw-exports";

/**
 * Runs only the oracle files, for the gap check:
 * `oracle-gaps --package packages/core --config vitest.oracle.config.mts`.
 * The root config also runs them, in its `unit` project, but the gap check
 * cannot load that config's Storybook project from this directory.
 */
const fromHere = (path: string): string => new URL(path, import.meta.url).pathname;

export default defineConfig({
  resolve: {
    alias: {
      "#": fromHere("src"),
      "msw/browser": fromHere("src/test-utils/msw-browser-stub.ts"),
      ...(mswHasGraphqlSubpath()
        ? {}
        : { "msw/graphql": fromHere("src/test-utils/msw-graphql-shim.ts") }),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.oracle.property.test.ts"],
  },
});
