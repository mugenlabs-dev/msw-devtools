import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import { customStatusConfig, defaultConfig } from "#/plugin/__stories__/fixtures";
import { theme } from "#/plugin/theme";
import { StatusCodeInput } from "./status-code-input";

const meta: Meta<typeof StatusCodeInput> = {
  args: {
    config: defaultConfig,
    effectiveStatusCode: 200,
    onStatusCodeChange: fn(),
    onStatusCodeReset: fn(),
    operationName: "GET /api/users",
  },
  component: StatusCodeInput,
  decorators: [
    (Story) => (
      <div
        style={{
          alignItems: "center",
          background: theme.colors.background,
          display: "flex",
          gap: "8px",
          padding: "12px",
        }}
      >
        <Story />
      </div>
    ),
  ],
  title: "Operation Detail/StatusCodeInput",
};

export default meta;
type Story = StoryObj<typeof StatusCodeInput>;

export const Default: Story = {
  name: "Default (200)",
  play: async ({ canvas, step }) => {
    await step("Verify default status code", async () => {
      await expect(canvas.getByText("Status")).toBeInTheDocument();
      const input = canvas.getByRole("spinbutton");
      await expect(input).toHaveValue(200);
      await expect(canvas.queryByText("Reset")).not.toBeInTheDocument();
    });
  },
};

export const NotKnownYet: Story = {
  args: { effectiveStatusCode: null },
  name: "Not Known Until The Variant Answers",
  play: async ({ canvas, step }) => {
    await step("The field is empty, with a dash in its place", async () => {
      const input = canvas.getByRole("spinbutton");
      await expect(input).toHaveValue(null);
      await expect(input).toHaveAttribute("placeholder", "—");
      await expect(canvas.queryByText("Reset")).not.toBeInTheDocument();
    });
  },
};

export const OwnStatus: Story = {
  args: { effectiveStatusCode: 404 },
  name: "The Variant's Own Status (404)",
  play: async ({ canvas, step }) => {
    await step(
      "The status the variant answered with, and no Reset: nothing is overridden",
      async () => {
        await expect(canvas.getByRole("spinbutton")).toHaveValue(404);
        await expect(canvas.queryByText("Reset")).not.toBeInTheDocument();
      }
    );
  },
};

/** The field holds whatever is typed. A status the handler does not serve is said so. */
export const NotServed: Story = {
  args: {
    config: { ...customStatusConfig, statusCode: 4 },
    effectiveStatusCode: 4,
  },
  name: "Not Served (4)",
  play: async ({ canvas, step }) => {
    await step("The field is marked and says what to type", async () => {
      const input = canvas.getByRole("spinbutton");
      await expect(input).toHaveValue(4);
      await expect(input).toHaveAttribute("aria-invalid", "true");
      await expect(input).toHaveAccessibleDescription("Not served: use 200 to 599");
      await expect(canvas.getByText("Not served: use 200 to 599")).toBeVisible();
      await expect(canvas.getByText("Reset")).toBeInTheDocument();
    });
  },
};

export const CustomOverride: Story = {
  args: {
    config: customStatusConfig,
    effectiveStatusCode: 201,
  },
  name: "Custom (201)",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify custom status code", async () => {
      const input = canvas.getByRole("spinbutton");
      await expect(input).toHaveValue(201);
      await expect(input).not.toHaveAttribute("aria-invalid");
      await expect(canvas.queryByText(/Not served/u)).not.toBeInTheDocument();
      await expect(canvas.getByText("Reset")).toBeInTheDocument();
    });
    await step("Click reset triggers callback", async () => {
      await userEvent.click(canvas.getByText("Reset"));
      await expect(args.onStatusCodeReset).toHaveBeenCalledTimes(1);
    });
  },
};

export const ChangesStatusCode: Story = {
  name: "Change Status Code",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Change status code value", async () => {
      const input = canvas.getByRole("spinbutton");
      await userEvent.clear(input);
      await userEvent.type(input, "404");
      await expect(args.onStatusCodeChange).toHaveBeenCalled();
    });
  },
};
