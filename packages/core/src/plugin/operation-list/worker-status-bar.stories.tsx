import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import { theme } from "#/plugin/theme";
import { statusConfig } from "./utils";
import { WorkerStatusBar } from "./worker-status-bar";

const meta: Meta<typeof WorkerStatusBar> = {
  args: {
    descriptorCount: 7,
    enabledCount: 3,
    onDisableAll: fn(),
    onEnableAll: fn(),
    status: statusConfig.idle,
    workerError: null,
    workerStatus: "idle",
  },
  component: WorkerStatusBar,
  decorators: [
    (Story) => (
      <div style={{ background: theme.colors.background, width: "280px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Operation List/WorkerStatusBar",
};

export default meta;
type Story = StoryObj<typeof WorkerStatusBar>;

export const Idle: Story = {
  play: async ({ canvas, step }) => {
    await step("Verify idle state", async () => {
      await expect(canvas.getByText("MSW Idle")).toBeInTheDocument();
      await expect(canvas.getByText("3/7 on")).toBeInTheDocument();
    });
  },
};

export const Starting: Story = {
  args: {
    status: statusConfig.starting,
    workerStatus: "starting",
  },
  play: async ({ canvas, step }) => {
    await step("Verify starting state", async () => {
      await expect(canvas.getByText("Starting...")).toBeInTheDocument();
    });
  },
};

export const Active: Story = {
  args: {
    status: statusConfig.active,
    workerStatus: "active",
  },
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify active state", async () => {
      await expect(canvas.getByText("MSW Active")).toBeInTheDocument();
      await expect(canvas.getByText("3/7 on")).toBeInTheDocument();
      await expect(canvas.queryByTestId("worker-error")).not.toBeInTheDocument();
    });
    await step("All on and All off call back", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "All on" }));
      await expect(args.onEnableAll).toHaveBeenCalledTimes(1);
      await expect(args.onDisableAll).not.toHaveBeenCalled();
      await userEvent.click(canvas.getByRole("button", { name: "All off" }));
      await expect(args.onDisableAll).toHaveBeenCalledTimes(1);
    });
  },
};

export const ManyMocks: Story = {
  args: {
    descriptorCount: 1250,
    enabledCount: 1250,
    status: statusConfig.active,
    workerStatus: "active",
  },
  name: "Many Mocks Fit In The Bar",
  play: async ({ canvas, step }) => {
    await step("The count and both buttons stay on one line, inside the 280px bar", async () => {
      const count = canvas.getByText("1250/1250 on").getBoundingClientRect();
      const allOff = canvas.getByRole("button", { name: "All off" }).getBoundingClientRect();
      await expect(
        Math.abs(count.top + count.height / 2 - (allOff.top + allOff.height / 2))
      ).toBeLessThan(4);
      await expect(allOff.right).toBeLessThanOrEqual(280);
    });
  },
};

export const WorkerError: Story = {
  args: {
    status: statusConfig.error,
    workerError: "Failed to register a ServiceWorker: the script was not found.",
    workerStatus: "error",
  },
  name: "Error",
  play: async ({ canvas, step }) => {
    await step("Verify error state and its reason", async () => {
      await expect(canvas.getByText("MSW Error")).toBeInTheDocument();
      const reason = canvas.getByTestId("worker-error");
      await expect(reason).toHaveTextContent("Failed to register a ServiceWorker");
      // The whole reason is on hover: the bar has room for only part of it.
      await expect(reason).toHaveAttribute(
        "title",
        "Failed to register a ServiceWorker: the script was not found."
      );
      await expect(canvas.queryByRole("button", { name: "All on" })).not.toBeInTheDocument();
    });
  },
};

export const ErrorWithoutReason: Story = {
  args: {
    status: statusConfig.error,
    workerStatus: "error",
  },
  name: "Error Without A Reason",
  play: async ({ canvas, step }) => {
    await step("Says that the worker did not start", async () => {
      await expect(canvas.getByTestId("worker-error")).toHaveTextContent(
        "The worker did not start"
      );
    });
  },
};
