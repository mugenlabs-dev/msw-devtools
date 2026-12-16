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
      await expect(canvas.queryByText("Reset")).not.toBeInTheDocument();
      await expect(canvas.queryByText("edited")).not.toBeInTheDocument();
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
      await expect(canvas.getByText("edited")).toBeInTheDocument();
      await expect(canvas.getByText("Reset")).toBeInTheDocument();
      const textarea = canvas.getByRole("textbox");
      await expect(textarea).toHaveValue('{"custom": true}');
    });
    await step("Click reset triggers callback", async () => {
      await userEvent.click(canvas.getByText("Reset"));
      await expect(args.onReset).toHaveBeenCalledTimes(1);
    });
  },
};

/** Reset puts the value back even when what was typed is not JSON. */
export const ResetAfterInvalidText: Story = {
  args: {
    hasOverride: true,
    value: '{"custom": true}',
  },
  name: "Reset After Invalid Text",
  play: async ({ canvas, userEvent, step, args }) => {
    const textarea = canvas.getByRole("textbox");
    await step("Text that is not JSON is marked", async () => {
      await userEvent.clear(textarea);
      await userEvent.type(textarea, "not valid json");
      await expect(canvas.getByText("Invalid JSON")).toBeInTheDocument();
      await expect(textarea).toHaveAttribute("aria-invalid", "true");
    });
    await step("Reset shows the value again, with no error", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
      await expect(args.onReset).toHaveBeenCalledTimes(1);
      await expect(textarea).toHaveValue('{"custom": true}');
      await expect(canvas.queryByText("Invalid JSON")).not.toBeInTheDocument();
      await expect(textarea).not.toHaveAttribute("aria-invalid");
    });
  },
};

/** Text typed just before Reset is dropped: saving it afterwards would bring the override back. */
export const ResetBeforeTheTextIsSaved: Story = {
  args: {
    hasOverride: true,
    value: '{"custom": true}',
  },
  name: "Reset Before The Text Is Saved",
  play: async ({ canvas, userEvent, step, args }) => {
    const textarea = canvas.getByRole("textbox");
    await step("Type JSON and reset before it is saved", async () => {
      await userEvent.clear(textarea);
      await userEvent.type(textarea, '{{"typed": 1}');
      await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
      await expect(textarea).toHaveValue('{"custom": true}');
    });
    await step("Nothing is saved once the wait is over", async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 900);
      });
      await expect(args.onChange).not.toHaveBeenCalled();
      await expect(textarea).toHaveValue('{"custom": true}');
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

const POKEMON = JSON.stringify(
  {
    held_item: null,
    id: 778,
    is_default: true,
    name: "mimikyu",
    sprites: { front_default: "https://example.com/sprites/778.png" },
    types: [{ type: { name: "ghost" } }, { type: { name: "fairy" } }],
    weight: 0.7,
  },
  null,
  2
);

/**
 * The field lies over the layer when both start at the same point and are as
 * wide, the field covers all of the layer, and the field shows all of its
 * text without scrolling. Returns what differs, or "aligned".
 */
const alignment = (textarea: HTMLTextAreaElement, layer: HTMLElement): string => {
  const field = textarea.getBoundingClientRect();
  const under = layer.getBoundingClientRect();
  const differences = [
    field.left === under.left ? null : `left ${field.left} / ${under.left}`,
    field.top === under.top ? null : `top ${field.top} / ${under.top}`,
    field.width === under.width ? null : `width ${field.width} / ${under.width}`,
    field.height >= under.height ? null : `height ${field.height} < ${under.height}`,
    textarea.scrollHeight === textarea.clientHeight
      ? null
      : `the field scrolls: ${textarea.scrollHeight} / ${textarea.clientHeight}`,
  ].filter((difference) => difference !== null);
  return differences.join(", ") || "aligned";
};

/** The colour a piece of the coloured layer is shown in. */
const colourOf = (layer: HTMLElement, text: string): string => {
  const piece = [...layer.querySelectorAll("span")].find((span) => span.textContent === text);
  return piece ? getComputedStyle(piece).color : `no piece for ${text}`;
};

export const Highlighted: Story = {
  args: { value: POKEMON },
  name: "Coloured JSON",
  play: async ({ canvas, userEvent, step }) => {
    const textarea = canvas.getByRole<HTMLTextAreaElement>("textbox");
    const layer = canvas.getByTestId("json-highlight");

    await step(
      "The layer shows the field's text, and the field's own text is see-through",
      async () => {
        await expect(layer.textContent).toBe(POKEMON);
        await expect(getComputedStyle(textarea).color).toBe("rgba(0, 0, 0, 0)");
        await expect(layer).toHaveAttribute("aria-hidden", "true");
      }
    );
    await step("Keys, strings, numbers and literals each have their colour", async () => {
      await expect(colourOf(layer, '"name"')).toBe("rgb(147, 197, 253)");
      await expect(colourOf(layer, '"mimikyu"')).toBe("rgb(252, 165, 165)");
      await expect(colourOf(layer, "778")).toBe("rgb(252, 211, 77)");
      await expect(colourOf(layer, "true")).toBe("rgb(196, 181, 253)");
      await expect(colourOf(layer, "null")).toBe("rgb(196, 181, 253)");
    });
    await step("The field lies exactly over the layer", async () => {
      await expect(alignment(textarea, layer)).toBe("aligned");
    });
    await step("Typing colours the new text, valid JSON or not", async () => {
      await userEvent.clear(textarea);
      await userEvent.type(textarea, '{{"ok": tru');
      await expect(layer.textContent).toBe('{"ok": tru');
      await expect(colourOf(layer, '"ok"')).toBe("rgb(147, 197, 253)");
      await userEvent.type(textarea, "e");
      await expect(colourOf(layer, "true")).toBe("rgb(196, 181, 253)");
    });
    await step("A last empty line is as tall in the layer as in the field", async () => {
      const before = layer.getBoundingClientRect().height;
      await userEvent.type(textarea, "{Enter}");
      await expect(layer.getBoundingClientRect().height).toBeGreaterThan(before);
      await expect(alignment(textarea, layer)).toBe("aligned");
    });
  },
};

const LONG_BODY = JSON.stringify(
  Array.from({ length: 40 }, (_, id) => ({
    id,
    note: `A sentence long enough to wrap in a narrow panel, number ${id}, so that the lines of the two layers have to break at the same places.`,
  })),
  null,
  2
);

export const HighlightedLongBody: Story = {
  args: { value: LONG_BODY },
  decorators: [
    (Story) => (
      <div style={{ width: "420px" }}>
        <Story />
      </div>
    ),
  ],
  name: "Coloured JSON That Scrolls And Wraps",
  play: async ({ canvas, step }) => {
    const textarea = canvas.getByRole<HTMLTextAreaElement>("textbox");
    const layer = canvas.getByTestId("json-highlight");
    const box = textarea.closest<HTMLElement>("[data-msw-dt-input-box]");

    await step(
      "The box scrolls, and the field shows all of its text without scrolling itself",
      async () => {
        await expect(box?.clientHeight).toBeLessThan(300);
        await expect(box?.scrollHeight).toBeGreaterThan(1000);
      }
    );
    await step("The field lies exactly over the layer, wrapped lines included", async () => {
      await expect(alignment(textarea, layer)).toBe("aligned");
    });
    await step("Scrolling moves the two together", async () => {
      if (box) {
        box.scrollTop = 600;
      }
      await expect(box?.scrollTop).toBe(600);
      await expect(alignment(textarea, layer)).toBe("aligned");
    });
  },
};

export const TooLongToHighlight: Story = {
  args: { value: JSON.stringify("a".repeat(50_000)) },
  name: "Too Long To Colour",
  play: async ({ canvas, step }) => {
    await step("Text over the limit is shown in one colour", async () => {
      const textarea = canvas.getByRole<HTMLTextAreaElement>("textbox");
      const layer = canvas.getByTestId("json-highlight");
      await expect(layer.querySelectorAll("span")).toHaveLength(0);
      await expect(layer.textContent).toBe(textarea.value);
      await expect(alignment(textarea, layer)).toBe("aligned");
    });
  },
};
