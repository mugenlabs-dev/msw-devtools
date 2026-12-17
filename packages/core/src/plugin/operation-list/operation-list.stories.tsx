import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, waitFor } from "storybook/test";
import { withMockSeed } from "#/plugin/__stories__/decorators";
import {
  allDescriptors,
  allUnmockedRequests,
  buildOperations,
  delayedConfig,
  enabledConfig,
  rowNamed,
  unmockedBerry,
} from "#/plugin/__stories__/fixtures";
import { theme } from "#/plugin/theme";
import { useMockStore } from "#/store/store";
import { OperationList } from "./operation-list";

const meta: Meta<typeof OperationList> = {
  args: {
    onSelectOperation: fn(),
    onSelectUnmocked: fn(),
    onTabChange: fn(),
    selectedOperation: null,
    selectedUnmocked: null,
    tab: "mocks",
  },
  component: OperationList,
  decorators: [
    (Story) => (
      // A flex row, as in the panel: the list takes its height and scrolls inside it.
      <div style={{ background: theme.colors.background, display: "flex", height: "500px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Operation List/OperationList",
};

export default meta;
type Story = StoryObj<typeof OperationList>;

/**
 * What is saved for a mock that is not registered on this page, as for a route
 * that is not loaded, is not on the list: All on and All off leave it as it was.
 */
export const AllOnLeavesUnlistedMocksAlone: Story = {
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, { ...enabledConfig, enabled: false }),
        "GET /api/not-loaded": { ...enabledConfig, enabled: false },
        "GET /api/not-loaded-on": enabledConfig,
      },
    }),
  ],
  name: "All On Leaves Unlisted Mocks Alone",
  play: async ({ canvas, userEvent, step }) => {
    const saved = (name: string) => useMockStore.getState().operations[name]?.enabled;
    await step("All on switches on the seven listed mocks only", async () => {
      await canvas.findByText("0/7 on");
      await userEvent.click(canvas.getByRole("button", { name: "All on" }));
      await expect(await canvas.findByText("7/7 on")).toBeInTheDocument();
      await expect(saved("GET /api/users")).toBe(true);
      await expect(saved("GET /api/not-loaded")).toBe(false);
    });
    await step("All off switches off the seven listed mocks only", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "All off" }));
      await expect(await canvas.findByText("0/7 on")).toBeInTheDocument();
      await expect(saved("GET /api/users")).toBe(false);
      await expect(saved("GET /api/not-loaded-on")).toBe(true);
    });
  },
};

export const Default: Story = {
  decorators: [withMockSeed()],
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify initial render", async () => {
      await canvas.findByText("MSW Active");
      await canvas.findByText("0/7 on");
      await expect(canvas.getByRole("button", { name: "All 7" })).toBeInTheDocument();
      await expect(canvas.getAllByTestId("operation-row")).toHaveLength(7);
    });
    await step("Select operation", async () => {
      const row = canvas.getByRole("button", { name: rowNamed("GET /api/users") });
      await userEvent.click(row);
      await expect(args.onSelectOperation).toHaveBeenCalledWith("GET /api/users");
    });
    await step("Toggle operation mock", async () => {
      const toggle = canvas.getByRole("button", { name: "Toggle GET /api/users mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await userEvent.click(toggle);
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByText("1/7 on")).toBeInTheDocument();
    });
    await step("Enable all mocks", async () => {
      await userEvent.click(canvas.getByText("All on"));
      await waitFor(() => {
        expect(canvas.getByText("7/7 on")).toBeInTheDocument();
      });
    });
    await step("Filter to REST", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "REST 5" }));
      await waitFor(() => {
        expect(canvas.getAllByTestId("operation-row")).toHaveLength(5);
      });
      await expect(canvas.queryByText("GetUsers")).not.toBeInTheDocument();
    });
    await step("Filter to GraphQL", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GraphQL 2" }));
      await waitFor(() => {
        expect(canvas.getAllByTestId("operation-row")).toHaveLength(2);
      });
      await expect(canvas.getByText("GetUsers")).toBeInTheDocument();
      await expect(canvas.getByText("CreateUser")).toBeInTheDocument();
    });
  },
};

export const Empty: Story = {
  decorators: [withMockSeed({ descriptors: [] })],
  play: async ({ canvas, step }) => {
    await step("Verify empty state", async () => {
      await canvas.findByText("MSW Active");
      await canvas.findByText("0/0 on");
      await expect(canvas.queryAllByTestId("operation-row")).toHaveLength(0);
      await expect(canvas.getByTestId("empty-list")).toHaveTextContent(
        "No mocks are registered yet."
      );
      await expect(canvas.queryByRole("button", { name: "Show all" })).not.toBeInTheDocument();
    });
  },
};

export const AllEnabled: Story = {
  decorators: [
    withMockSeed({
      operations: buildOperations(allDescriptors, enabledConfig),
    }),
  ],
  play: async ({ canvas, step }) => {
    await step("Verify all enabled", async () => {
      await canvas.findByText("7/7 on");
      const toggles = canvas.getAllByRole("button", { name: /Toggle .* mock/u });
      for (const toggle of toggles) {
        await expect(toggle).toHaveAttribute("aria-pressed", "true");
      }
    });
  },
};

export const WithLiveBadges: Story = {
  decorators: [
    withMockSeed({
      seenOperations: new Set(["GET /api/users", "POST /api/users"]),
    }),
  ],
  play: async ({ canvas, step }) => {
    await step("Verify live badges", async () => {
      await canvas.findByText("MSW Active");
      await waitFor(() => {
        expect(canvas.getAllByText("LIVE")).toHaveLength(2);
      });
    });
  },
};

export const WithSelection: Story = {
  args: { selectedOperation: "GET /api/users" },
  decorators: [withMockSeed()],
  play: async ({ canvas, step }) => {
    await step("Verify selection highlight", async () => {
      await canvas.findByText("0/7 on");
      const selectButton = canvas.getByRole("button", { name: rowNamed("GET /api/users") });
      await expect(selectButton).toHaveAttribute("aria-current", "true");
      const selectedRow = selectButton.closest("[data-testid='operation-row']") as HTMLElement;
      await expect(getComputedStyle(selectedRow).borderLeft).toContain("2px");
    });
  },
};

export const TabsWithUnmockedRequests: Story = {
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  name: "Mocks Tab With Unmocked Requests Waiting",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Both tabs show their counts", async () => {
      const mocks = await canvas.findByRole("tab", { name: "Mocks 7" });
      await expect(mocks).toHaveAttribute("aria-selected", "true");
      await expect(canvas.getByRole("tab", { name: "Unmocked 3" })).toHaveAttribute(
        "aria-selected",
        "false"
      );
      await expect(canvas.getAllByTestId("operation-row")).toHaveLength(7);
      await expect(canvas.queryByTestId("unmocked-row")).not.toBeInTheDocument();
    });
    await step("Clicking the other tab asks for it", async () => {
      await userEvent.click(canvas.getByRole("tab", { name: "Unmocked 3" }));
      await expect(args.onTabChange).toHaveBeenCalledWith("unmocked");
    });
    await step("Arrow keys ask for the other tab", async () => {
      canvas.getByRole("tab", { name: "Mocks 7" }).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect(args.onTabChange).toHaveBeenCalledTimes(2);
    });
  },
};

export const UnmockedTab: Story = {
  args: { selectedUnmocked: unmockedBerry.key, tab: "unmocked" },
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Lists the unmocked requests in place of the mocks", async () => {
      await expect(await canvas.findByRole("tab", { name: "Unmocked 3" })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(canvas.getAllByTestId("unmocked-row")).toHaveLength(3);
      await expect(canvas.queryByTestId("operation-row")).not.toBeInTheDocument();
      // The mocks' own tools go with the mocks. The status bar, with All on and All off, stays.
      await expect(
        canvas.queryByRole("searchbox", { name: "Find a mock" })
      ).not.toBeInTheDocument();
      await expect(canvas.queryByRole("button", { name: /^Edited/u })).not.toBeInTheDocument();
      await expect(canvas.getByRole("button", { name: "All on" })).toBeInTheDocument();
      await expect(canvas.getByRole("tabpanel", { name: "Unmocked 3" })).toBeInTheDocument();
    });
    await step("Marks the selected request", async () => {
      await expect(
        canvas.getByRole("button", { name: rowNamed("GET /api/berries/1") })
      ).toHaveAttribute("aria-current", "true");
    });
    await step("Selecting a request reports its key", async () => {
      await userEvent.click(canvas.getByRole("button", { name: rowNamed("GetEvolutionChain") }));
      await expect(args.onSelectUnmocked).toHaveBeenCalledWith(
        "graphql query GetEvolutionChain https://api.example.com/graphql"
      );
    });
    await step("Clear empties the list and the tab's count", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
      await waitFor(() => {
        expect(canvas.queryByTestId("unmocked-row")).not.toBeInTheDocument();
      });
      await expect(canvas.getByRole("tab", { name: "Unmocked 0" })).toBeInTheDocument();
      await expect(canvas.getByText("0 requests with no mock")).toBeInTheDocument();
    });
  },
};

export const FindAndFilter: Story = {
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/orders": { ...delayedConfig },
      },
    }),
  ],
  name: "Find A Mock, Edited Filter, No Match",
  play: async ({ canvas, userEvent, step }) => {
    const search = await canvas.findByRole("searchbox", { name: "Find a mock" });
    await step("Typing keeps the mocks whose name or path has the text", async () => {
      await userEvent.type(search, "PRODUCT");
      await waitFor(() => expect(canvas.getAllByTestId("operation-row")).toHaveLength(1));
      await expect(canvas.getByText("GET /api/products")).toBeInTheDocument();
    });
    await step("Text that matches nothing says so, and Show all brings the list back", async () => {
      await userEvent.type(search, "zzz");
      await expect(await canvas.findByTestId("empty-list")).toHaveTextContent("No mock matches.");
      await userEvent.click(canvas.getByRole("button", { name: "Show all" }));
      await waitFor(() =>
        expect(canvas.getAllByTestId("operation-row")).toHaveLength(allDescriptors.length)
      );
      await expect(search).toHaveValue("");
    });
    await step("The Edited filter lists the one mock changed in the panel", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Edited 1" }));
      await waitFor(() => expect(canvas.getAllByTestId("operation-row")).toHaveLength(1));
      await expect(canvas.getByText("GET /api/orders")).toBeInTheDocument();
      await expect(canvas.getByTestId("override-mark")).toHaveTextContent(
        `${delayedConfig.delay} ms`
      );
    });
  },
};
