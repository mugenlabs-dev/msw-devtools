import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, waitFor } from "storybook/test";
import { theme } from "#/plugin/theme";
import type { ResponseSchema } from "#/registry/response-schema";
import { JsonEditor } from "./json-editor";

/** A hand-written Standard Schema: `id` must be a number and `name` must be present. */
const userSchema: ResponseSchema = {
  "~standard": {
    validate: (value) => {
      const user = value as { id?: unknown; name?: unknown } | null;
      const issues: { message: string; path: string[] }[] = [];
      if (typeof user?.id !== "number") {
        issues.push({ message: "Expected number", path: ["id"] });
      }
      if (user?.name === undefined) {
        issues.push({ message: "Required", path: ["name"] });
      }
      return { issues };
    },
    vendor: "story",
    version: 1,
  },
};

const meta: Meta<typeof JsonEditor> = {
  args: {
    hasOverride: false,
    onChange: fn(),
    onReset: fn(),
    value: '{"users": [{"id": 1, "name": "Alice"}]}',
  },
  component: JsonEditor,
  decorators: [
    (Story) => (
      <div style={{ background: theme.colors.background, height: "300px", padding: "12px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Editors/JsonEditor",
};

export default meta;
type Story = StoryObj<typeof JsonEditor>;

export const Default: Story = {
  name: "Valid JSON",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify valid JSON state", async () => {
      await expect(canvas.getByText("Response JSON")).toBeInTheDocument();
      const textarea = canvas.getByRole("textbox");
      await expect(textarea).toHaveValue('{"users": [{"id": 1, "name": "Alice"}]}');
      await expect(canvas.queryByText("Reset to Default")).not.toBeInTheDocument();
      await expect(canvas.queryByText("Response JSON (custom)")).not.toBeInTheDocument();
      await expect(canvas.queryByText("Invalid JSON")).not.toBeInTheDocument();
    });
    await step("Type invalid JSON shows validation error", async () => {
      const textarea = canvas.getByRole("textbox");
      await userEvent.clear(textarea);
      await userEvent.type(textarea, "not valid json");
      await waitFor(() => {
        expect(canvas.getByText("Invalid JSON")).toBeInTheDocument();
      });
    });
    await step("Type valid JSON clears error and calls onChange", async () => {
      const textarea = canvas.getByRole("textbox");
      await userEvent.clear(textarea);
      await userEvent.type(textarea, '{{"valid": true}');
      await waitFor(() => {
        expect(canvas.queryByText("Invalid JSON")).not.toBeInTheDocument();
      });
      await waitFor(
        () => {
          expect(args.onChange).toHaveBeenCalled();
        },
        { timeout: 2000 }
      );
    });
  },
};

export const WithCustomOverride: Story = {
  args: {
    hasOverride: true,
    value: '{"custom": true}',
  },
  name: "Custom Override",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify custom override state", async () => {
      await expect(canvas.getByText("Response JSON (custom)")).toBeInTheDocument();
      await expect(canvas.getByText("Reset to Default")).toBeInTheDocument();
      const textarea = canvas.getByRole("textbox");
      await expect(textarea).toHaveValue('{"custom": true}');
    });
    await step("Click reset triggers callback", async () => {
      await userEvent.click(canvas.getByText("Reset to Default"));
      await expect(args.onReset).toHaveBeenCalledTimes(1);
    });
  },
};

export const WaitingForRequest: Story = {
  args: {
    value: "// Waiting for first request...",
  },
  name: "Waiting For First Request",
  play: async ({ canvas, step }) => {
    await step("Verify waiting state", async () => {
      const textarea = canvas.getByRole("textbox");
      await expect(textarea).toHaveValue("// Waiting for first request...");
    });
  },
};

export const MatchesSchema: Story = {
  args: {
    schema: userSchema,
    value: '{"id": 1, "name": "Alice"}',
  },
  name: "Matches Its Schema",
  play: async ({ canvas, step }) => {
    await step("Shows no schema message", async () => {
      await expect(canvas.getByRole("textbox")).toHaveValue('{"id": 1, "name": "Alice"}');
      await expect(canvas.queryByTestId("schema-issues")).not.toBeInTheDocument();
    });
  },
};

export const SchemaMismatch: Story = {
  args: {
    hasOverride: true,
    schema: userSchema,
    value: '{"id": "1"}',
  },
  name: "Doesn't Match Its Schema",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Lists where the JSON differs from the schema", async () => {
      await waitFor(() => {
        expect(canvas.getByTestId("schema-issues")).toBeInTheDocument();
      });
      const issues = canvas.getByTestId("schema-issues");
      await expect(issues).toHaveTextContent("Doesn't match the schema (2)");
      await expect(issues).toHaveTextContent("idExpected number");
      await expect(issues).toHaveTextContent("nameRequired");
      await expect(canvas.queryByText("Invalid JSON")).not.toBeInTheDocument();
    });
    await step("Still saves an edit that does not match", async () => {
      const textarea = canvas.getByRole("textbox");
      await userEvent.clear(textarea);
      await userEvent.type(textarea, '{{"id": 2}');
      await waitFor(() => {
        expect(canvas.getByTestId("schema-issues")).toHaveTextContent(
          "Doesn't match the schema (1)"
        );
      });
      await waitFor(
        () => {
          expect(args.onChange).toHaveBeenCalledWith('{"id": 2}');
        },
        { timeout: 2000 }
      );
    });
    await step("Clears the message once the JSON matches", async () => {
      const textarea = canvas.getByRole("textbox");
      await userEvent.clear(textarea);
      await userEvent.type(textarea, '{{"id": 2, "name": "Bob"}');
      await waitFor(() => {
        expect(canvas.queryByTestId("schema-issues")).not.toBeInTheDocument();
      });
    });
    await step("Leaves the schema out while the text is not JSON", async () => {
      const textarea = canvas.getByRole("textbox");
      await userEvent.clear(textarea);
      await userEvent.type(textarea, "not json");
      await waitFor(() => {
        expect(canvas.getByText("Invalid JSON")).toBeInTheDocument();
      });
      await expect(canvas.queryByTestId("schema-issues")).not.toBeInTheDocument();
    });
  },
};
