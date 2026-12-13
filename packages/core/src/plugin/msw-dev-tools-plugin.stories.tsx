import type { Meta, StoryObj } from "@storybook/react";
import { expect, waitFor, within } from "storybook/test";
import { withMockSeed, withPluginContainer } from "#/plugin/__stories__/decorators";
import {
  allDescriptors,
  allUnmockedRequests,
  buildOperations,
  enabledConfig,
} from "#/plugin/__stories__/fixtures";
import { MswDevToolsPlugin } from "./msw-dev-tools-plugin";

const meta: Meta<typeof MswDevToolsPlugin> = {
  component: MswDevToolsPlugin,
  decorators: [withPluginContainer],
  title: "Plugin/MswDevToolsPlugin",
};

export default meta;
type Story = StoryObj<typeof MswDevToolsPlugin>;

export const Default: Story = {
  decorators: [withMockSeed()],
  play: async ({ canvas, userEvent, step }) => {
    await step("Verify initial render", async () => {
      await canvas.findByText("MSW Active");
      await canvas.findByText("0/7 on");
      await expect(canvas.getByRole("button", { name: "All" })).toBeInTheDocument();
      await expect(canvas.getByText("GET /api/users")).toBeInTheDocument();
      await expect(canvas.getByText("POST /api/users")).toBeInTheDocument();
      await expect(canvas.getByText("DELETE /api/users/:id")).toBeInTheDocument();
      await expect(canvas.getByText("GET /api/products")).toBeInTheDocument();
      await expect(canvas.getByText("GET /api/orders")).toBeInTheDocument();
      await expect(canvas.getByText("GetUsers")).toBeInTheDocument();
      await expect(canvas.getByText("CreateUser")).toBeInTheDocument();
      await expect(canvas.getByText("Select an operation to configure")).toBeInTheDocument();
    });
    await step("Select operation shows detail pane", async () => {
      const rows = canvas.getAllByTestId("operation-row");
      await expect(rows.length).toBeGreaterThan(0);
      // The row holds two buttons: select (first) and the enable toggle.
      await userEvent.click(within(rows[0]).getAllByRole("button")[0]);
      const detailToggle = await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(detailToggle).toBeInTheDocument();
      await expect(canvas.queryByText("Select an operation to configure")).not.toBeInTheDocument();
    });
    await step("Select and toggle mock", async () => {
      const row = canvas
        .getAllByTestId("operation-row")
        .find((r) => r.getAttribute("aria-label") === "GET /api/users") as HTMLElement;
      await userEvent.click(row);
      const toggle = await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("Off, real answer");
      await userEvent.click(toggle);
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("On");
      await expect(canvas.getByText("1/7 on")).toBeInTheDocument();
    });
    await step("Select and set error override", async () => {
      const row = canvas
        .getAllByTestId("operation-row")
        .find((r) => r.getAttribute("aria-label") === "GET /api/users") as HTMLElement;
      await userEvent.click(row);
      await canvas.findByRole("button", { name: "Toggle mock" });
      await userEvent.click(canvas.getByRole("button", { name: "Set error override to 500" }));
      await waitFor(() => {
        expect(canvas.getByText(/Answering with error 500\./u)).toBeInTheDocument();
      });
    });
    await step("Enable all mocks", async () => {
      await userEvent.click(canvas.getByText("All on"));
      await waitFor(() => {
        expect(canvas.getByText("7/7 on")).toBeInTheDocument();
      });
    });
    await step("Filter REST operations", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "REST" }));
      await waitFor(() => {
        expect(canvas.queryByText("GetUsers")).not.toBeInTheDocument();
      });
      await expect(canvas.queryByText("CreateUser")).not.toBeInTheDocument();
      await expect(canvas.getAllByText("GET /api/users").length).toBeGreaterThan(0);
    });
    await step("Filter GraphQL operations", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GraphQL" }));
      await waitFor(() => {
        // Only GraphQL operation rows should remain in the list
        expect(canvas.getAllByTestId("operation-row")).toHaveLength(2);
      });
      await expect(canvas.getAllByText("GetUsers").length).toBeGreaterThan(0);
      await expect(canvas.getAllByText("CreateUser").length).toBeGreaterThan(0);
    });
    await step("Toggle grouping off", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "All" }));
      await waitFor(() => {
        expect(canvas.getAllByTestId("operation-row")).toHaveLength(7);
      });
      const groupToggle = canvas.getByTestId("group-toggle");
      await expect(groupToggle).toHaveAttribute("aria-pressed", "true");
      await userEvent.click(groupToggle);
      await expect(groupToggle).toHaveAttribute("aria-pressed", "false");
    });
  },
};

export const AllMocksEnabled: Story = {
  decorators: [
    withMockSeed({
      operations: buildOperations(allDescriptors, enabledConfig),
    }),
  ],
  name: "All Mocks Enabled",
  play: async ({ canvas, step }) => {
    await step("Verify all mocks enabled", async () => {
      await canvas.findByText("7/7 on");
    });
  },
};

export const EmptyState: Story = {
  decorators: [withMockSeed({ descriptors: [] })],
  name: "Empty (No Operations)",
  play: async ({ canvas, step }) => {
    await step("Verify empty state", async () => {
      await canvas.findByText("MSW Active");
      await canvas.findByText("0/0 on");
      await expect(canvas.queryAllByTestId("operation-row")).toHaveLength(0);
    });
  },
};

export const MockAnUnmockedRequest: Story = {
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  play: async ({ canvas, userEvent, step }) => {
    await step("The Unmocked tab lists requests no mock took", async () => {
      await userEvent.click(await canvas.findByRole("tab", { name: "Unmocked 3" }));
      await expect(canvas.getAllByTestId("unmocked-row")).toHaveLength(3);
      await expect(canvas.getByText("Select a request to mock it")).toBeInTheDocument();
    });
    await step("Selecting a request shows its last real answer", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GET /api/berries/1" }));
      await expect(await canvas.findByTestId("unmocked-response")).toHaveTextContent("cheri");
    });
    await step("Mocking it opens the new mock among the mocks, switched on", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Mock this request" }));
      await expect(await canvas.findByRole("tab", { name: "Mocks 8" })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(canvas.getByRole("tab", { name: "Unmocked 2" })).toBeInTheDocument();
      await expect(canvas.getByRole("button", { name: "Toggle mock" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("On");
      await expect(canvas.getByText("Created in the panel")).toBeInTheDocument();
      await expect(canvas.getByText("1/8 on")).toBeInTheDocument();
    });
    await step("The new mock starts with the captured answer", async () => {
      await waitFor(() => {
        expect(canvas.getByLabelText(/Response JSON/u)).toHaveValue(
          JSON.stringify({ id: 1, name: "cheri" }, null, 2)
        );
      });
    });
    await step("Deleting it removes the mock and clears the detail pane", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Delete mock" }));
      await expect(await canvas.findByRole("tab", { name: "Mocks 7" })).toBeInTheDocument();
      await expect(canvas.getByText("Select an operation to configure")).toBeInTheDocument();
      await expect(canvas.queryByText("Created in the panel")).not.toBeInTheDocument();
    });
    await step("A mock registered in code has no delete button", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GET /api/users" }));
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.queryByRole("button", { name: "Delete mock" })).not.toBeInTheDocument();
    });
  },
};

export const NarrowPanel: Story = {
  decorators: [
    withMockSeed({ operations: buildOperations(allDescriptors, enabledConfig) }),
    (Story) => (
      <div style={{ height: "100%", width: "420px" }}>
        <Story />
      </div>
    ),
  ],
  name: "Narrow Panel: List And Detail Take Turns",
  play: async ({ canvas, userEvent, step }) => {
    await step("The list is shown alone, as wide as the panel", async () => {
      await canvas.findByText("7/7 on");
      await waitFor(() =>
        expect(canvas.getByText("MSW Active").parentElement?.getBoundingClientRect().width).toBe(
          420
        )
      );
      await expect(canvas.queryByText("Select an operation to configure")).not.toBeInTheDocument();
    });
    await step("Choosing a mock shows its detail in place of the list", async () => {
      const row = canvas
        .getAllByTestId("operation-row")
        .find((r) => r.textContent?.includes("GET /api/products")) as HTMLElement;
      await userEvent.click(within(row).getByRole("button", { name: "GET /api/products" }));
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.queryByText("MSW Active")).not.toBeInTheDocument();
      const toggle = canvas.getByRole("button", { name: "Toggle mock" }).getBoundingClientRect();
      await expect(toggle.right).toBeLessThanOrEqual(420);
    });
    await step("The back button returns to the list", async () => {
      await userEvent.click(canvas.getByTestId("back-to-list"));
      await canvas.findByText("MSW Active");
      await expect(canvas.queryByRole("button", { name: "Toggle mock" })).not.toBeInTheDocument();
    });
  },
};
