import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, waitFor } from "storybook/test";
import { withMockSeed } from "#/plugin/__stories__/decorators";
import {
  allDescriptors,
  allUnmockedRequests,
  buildOperations,
  enabledConfig,
  unmockedBerry,
} from "#/plugin/__stories__/fixtures";
import { theme } from "#/plugin/theme";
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
      <div style={{ background: theme.colors.background, height: "500px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Operation List/OperationList",
};

export default meta;
type Story = StoryObj<typeof OperationList>;

export const Default: Story = {
  decorators: [withMockSeed()],
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify initial render", async () => {
      await canvas.findByText("MSW Active");
      await canvas.findByText("0/7 active");
      await expect(canvas.getByRole("button", { name: "all" })).toBeInTheDocument();
      await expect(canvas.getAllByTestId("operation-row")).toHaveLength(7);
    });
    await step("Select operation", async () => {
      const row = canvas.getByRole("button", { name: "GET /api/users" });
      await userEvent.click(row);
      await expect(args.onSelectOperation).toHaveBeenCalledWith("GET /api/users");
    });
    await step("Toggle operation mock", async () => {
      const toggle = canvas.getByRole("button", { name: "Toggle GET /api/users mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await userEvent.click(toggle);
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByText("1/7 active")).toBeInTheDocument();
    });
    await step("Enable all mocks", async () => {
      await userEvent.click(canvas.getByText("All On"));
      await waitFor(() => {
        expect(canvas.getByText("7/7 active")).toBeInTheDocument();
      });
    });
    await step("Filter to REST", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "rest" }));
      await waitFor(() => {
        expect(canvas.getAllByTestId("operation-row")).toHaveLength(5);
      });
      await expect(canvas.queryByText("GetUsers")).not.toBeInTheDocument();
    });
    await step("Filter to GraphQL", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "graphql" }));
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
      await canvas.findByText("0/0 active");
      await expect(canvas.queryAllByTestId("operation-row")).toHaveLength(0);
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
      await canvas.findByText("7/7 active");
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
      await canvas.findByText("0/7 active");
      const selectButton = canvas.getByRole("button", { name: "GET /api/users" });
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
      await expect(canvas.queryByText("All On")).not.toBeInTheDocument();
      await expect(canvas.getByRole("tabpanel", { name: "Unmocked 3" })).toBeInTheDocument();
    });
    await step("Marks the selected request", async () => {
      await expect(canvas.getByRole("button", { name: "GET /api/berries/1" })).toHaveAttribute(
        "aria-current",
        "true"
      );
    });
    await step("Selecting a request reports its key", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GetEvolutionChain" }));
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
