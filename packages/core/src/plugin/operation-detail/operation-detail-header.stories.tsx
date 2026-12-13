import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import { theme } from "#/plugin/theme";
import { OperationDetailHeader } from "./operation-detail-header";

const meta: Meta<typeof OperationDetailHeader> = {
  args: {
    config: { enabled: true },
    onToggle: fn(),
    operationName: "GET /api/users",
    typeBadge: {
      bg: theme.colors.methodGet.bg,
      color: theme.colors.methodGet.color,
      label: "GET /api/users",
    },
  },
  component: OperationDetailHeader,
  decorators: [
    (Story) => (
      <div style={{ background: theme.colors.background, padding: "12px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Operation Detail/OperationDetailHeader",
};

export default meta;
type Story = StoryObj<typeof OperationDetailHeader>;

export const EnabledRest: Story = {
  name: "Enabled (REST GET)",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify enabled state", async () => {
      await expect(canvas.queryByRole("button", { name: "Delete mock" })).not.toBeInTheDocument();
      await expect(canvas.queryByRole("button", { name: "Reset all" })).not.toBeInTheDocument();
      const matches = canvas.getAllByText("GET /api/users");
      await expect(matches.length).toBeGreaterThanOrEqual(1);
      const toggle = canvas.getByRole("button", { name: "Toggle mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("On");
    });
    await step("Click toggle triggers callback", async () => {
      const toggle = canvas.getByRole("button", { name: "Toggle mock" });
      await userEvent.click(toggle);
      await expect(args.onToggle).toHaveBeenCalledTimes(1);
    });
  },
};

export const CreatedInThePanel: Story = {
  args: { onDelete: fn() },
  name: "Created In The Panel (deletable)",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Offers to delete the mock", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Delete mock" }));
      await expect(args.onDelete).toHaveBeenCalledTimes(1);
      await expect(args.onToggle).not.toHaveBeenCalled();
    });
  },
};

export const DisabledPost: Story = {
  args: {
    config: { enabled: false },
    operationName: "POST /api/users",
    typeBadge: {
      bg: theme.colors.methodPost.bg,
      color: theme.colors.methodPost.color,
      label: "POST /api/users",
    },
  },
  name: "Disabled (REST POST)",
  play: async ({ canvas, step }) => {
    await step("Verify disabled state", async () => {
      const matches = canvas.getAllByText("POST /api/users");
      await expect(matches.length).toBeGreaterThanOrEqual(1);
      const toggle = canvas.getByRole("button", { name: "Toggle mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("Off, real answer");
    });
  },
};

export const GraphQLQuery: Story = {
  args: {
    operationName: "GetUsers",
    typeBadge: {
      bg: theme.colors.gqlQuery.bg,
      color: theme.colors.gqlQuery.color,
      label: "query",
    },
  },
  name: "GraphQL Query",
  play: async ({ canvas, step }) => {
    await step("Verify GraphQL query rendering", async () => {
      await expect(canvas.getByText("GetUsers")).toBeInTheDocument();
      await expect(canvas.getByText("query")).toBeInTheDocument();
    });
  },
};

export const Edited: Story = {
  args: { onResetAll: fn() },
  name: "Edited (Reset All)",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Reset all calls back", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Reset all" }));
      await expect(args.onResetAll).toHaveBeenCalledTimes(1);
    });
  },
};

export const LongAddress: Story = {
  args: {
    onDelete: fn(),
    onResetAll: fn(),
    operationName: "GET /api/v2/organisations/:organisationId/members",
    typeBadge: {
      bg: theme.colors.methodGet.bg,
      color: theme.colors.methodGet.color,
      label: "GET https://api.example.com/api/v2/organisations/:organisationId/members/:memberId",
    },
  },
  decorators: [
    (Story) => (
      <div data-testid="narrow-header" style={{ overflow: "hidden", width: "420px" }}>
        <Story />
      </div>
    ),
  ],
  name: "Long Name And Address",
  play: async ({ canvas, step }) => {
    await step("The switch and the buttons stay in view", async () => {
      const box = canvas.getByTestId("narrow-header").getBoundingClientRect();
      for (const name of ["Toggle mock", "Delete mock", "Reset all"]) {
        const button = canvas.getByRole("button", { name }).getBoundingClientRect();
        await expect(button.right).toBeLessThanOrEqual(box.right);
        await expect(button.left).toBeGreaterThanOrEqual(box.left);
      }
    });
    await step("The name stops before the buttons", async () => {
      const name = canvas.getByTitle("GET /api/v2/organisations/:organisationId/members");
      const firstButton = canvas.getByRole("button", { name: "Reset all" });
      await expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(
        firstButton.getBoundingClientRect().left
      );
      await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    });
    await step("The address is cut short and whole on hover", async () => {
      const address = canvas.getByTestId("detail-address");
      await expect(address.scrollWidth).toBeGreaterThan(address.clientWidth);
      await expect(address).toHaveAttribute(
        "title",
        "GET https://api.example.com/api/v2/organisations/:organisationId/members/:memberId"
      );
    });
  },
};
