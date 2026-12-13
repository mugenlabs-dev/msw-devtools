import type { Meta, StoryObj } from "@storybook/react";
import { expect } from "storybook/test";
import { theme } from "#/plugin/theme";
import { statusConfig } from "./utils";
import { WorkerStatusBar } from "./worker-status-bar";

const meta: Meta<typeof WorkerStatusBar> = {
  args: {
    status: statusConfig.idle,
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
  play: async ({ canvas, step }) => {
    await step("Verify active state", async () => {
      await expect(canvas.getByText("MSW Active")).toBeInTheDocument();
    });
  },
};

export const WorkerError: Story = {
  args: {
    status: statusConfig.error,
    workerStatus: "error",
  },
  name: "Error",
  play: async ({ canvas, step }) => {
    await step("Verify error state", async () => {
      await expect(canvas.getByText("MSW Error")).toBeInTheDocument();
    });
  },
};
