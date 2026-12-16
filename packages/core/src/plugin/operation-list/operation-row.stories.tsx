import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import {
  graphqlMutationDescriptor,
  graphqlQueryDescriptor,
  restDeleteDescriptor,
  restGetDescriptor,
  restPostDescriptor,
  rowNamed,
} from "#/plugin/__stories__/fixtures";
import { theme } from "#/plugin/theme";
import { OperationRow } from "./operation-row";

const meta: Meta<typeof OperationRow> = {
  args: {
    descriptor: restGetDescriptor,
    isEnabled: false,
    isErrorVariant: false,
    isSeen: false,
    isSelected: false,
    marks: [],
    onSelect: fn(),
    onToggle: fn(),
    variantLabel: undefined,
  },
  component: OperationRow,
  decorators: [
    (Story) => (
      <div style={{ background: theme.colors.background, width: "280px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Operation List/OperationRow",
};

export default meta;
type Story = StoryObj<typeof OperationRow>;

export const Disabled: Story = {
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify rendered state", async () => {
      await expect(canvas.getByText("GET /api/users")).toBeInTheDocument();
      await expect(canvas.getByText("rest")).toBeInTheDocument();
      await expect(canvas.getByText("GET")).toBeInTheDocument();
      const toggle = canvas.getByRole("button", {
        name: "Toggle GET /api/users mock",
      });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(canvas.queryByTestId("override-mark")).not.toBeInTheDocument();
    });
    await step("The row's name is everything it shows, name first", async () => {
      await expect(
        canvas.getByRole("button", { name: rowNamed(restGetDescriptor.operationName) })
      ).toHaveAccessibleName("GET /api/users rest GET");
    });
    await step("Click row triggers onSelect", async () => {
      await userEvent.click(
        canvas.getByRole("button", { name: rowNamed(restGetDescriptor.operationName) })
      );
      await expect(args.onSelect).toHaveBeenCalledWith("GET /api/users");
    });
    await step("Click toggle triggers onToggle", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Toggle GET /api/users mock" }));
      await expect(args.onToggle).toHaveBeenCalledWith("GET /api/users", true);
      // The toggle is not inside the select button, so it does not select the row.
      await expect(args.onSelect).toHaveBeenCalledTimes(1);
    });
  },
};

export const Enabled: Story = {
  args: {
    isEnabled: true,
    variantLabel: "Default",
  },
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify enabled state", async () => {
      await expect(canvas.getByText("GET /api/users")).toBeInTheDocument();
      const toggle = canvas.getByRole("button", {
        name: "Toggle GET /api/users mock",
      });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByText(/· Default/u)).toBeInTheDocument();
    });
    await step("Keyboard Enter triggers onSelect", async () => {
      const row = canvas.getByRole("button", { name: rowNamed(restGetDescriptor.operationName) });
      row.focus();
      await userEvent.keyboard("{Enter}");
      await expect(args.onSelect).toHaveBeenCalledTimes(1);
    });
    await step("Keyboard Space triggers onSelect", async () => {
      const row = canvas.getByRole("button", { name: rowNamed(restGetDescriptor.operationName) });
      row.focus();
      await userEvent.keyboard(" ");
      await expect(args.onSelect).toHaveBeenCalledTimes(2);
    });
  },
};

export const Selected: Story = {
  args: {
    isSelected: true,
  },
  play: async ({ canvas, step }) => {
    await step("Verify selected state", async () => {
      const selectButton = canvas.getByRole("button", { name: rowNamed("GET /api/users") });
      await expect(selectButton).toHaveAttribute("aria-current", "true");
      const row = canvas.getByTestId("operation-row");
      await expect(getComputedStyle(row).borderLeft).toContain("2px");
    });
  },
};

export const WithLiveBadge: Story = {
  args: {
    isEnabled: true,
    isSeen: true,
    variantLabel: "Default",
  },
  play: async ({ canvas, step }) => {
    await step("Verify live badge", async () => {
      await expect(canvas.getByText("LIVE")).toBeInTheDocument();
      await expect(canvas.getByText(/· Default/u)).toBeInTheDocument();
      await expect(
        canvas.getByRole("button", { name: rowNamed(restGetDescriptor.operationName) })
      ).toHaveAccessibleName("GET /api/users LIVE rest GET · Default");
    });
  },
};

export const WithErrorOverride: Story = {
  args: {
    isEnabled: true,
    isErrorVariant: true,
  },
  play: async ({ canvas, step }) => {
    await step("Verify error override state", async () => {
      const toggle = canvas.getByRole("button", {
        name: "Toggle GET /api/users mock",
      });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
    });
  },
};

export const GraphQLQuery: Story = {
  args: {
    descriptor: graphqlQueryDescriptor,
  },
  play: async ({ canvas, step }) => {
    await step("Verify GraphQL query rendering", async () => {
      await expect(canvas.getByText("GetUsers")).toBeInTheDocument();
      await expect(canvas.getByText("graphql")).toBeInTheDocument();
      await expect(canvas.getByText("query")).toBeInTheDocument();
    });
  },
};

export const GraphQLMutation: Story = {
  args: {
    descriptor: graphqlMutationDescriptor,
  },
  play: async ({ canvas, step }) => {
    await step("Verify GraphQL mutation rendering", async () => {
      await expect(canvas.getByText("CreateUser")).toBeInTheDocument();
      await expect(canvas.getByText("graphql")).toBeInTheDocument();
      await expect(canvas.getByText("mutation")).toBeInTheDocument();
    });
  },
};

export const RestPost: Story = {
  args: {
    descriptor: restPostDescriptor,
    isEnabled: true,
    variantLabel: "Default",
  },
  play: async ({ canvas, step }) => {
    await step("Verify REST POST rendering", async () => {
      await expect(
        canvas.getByRole("button", { name: rowNamed("POST /api/users") })
      ).toBeInTheDocument();
      await expect(canvas.getByText("rest")).toBeInTheDocument();
      await expect(canvas.getByText(/· Default/u)).toBeInTheDocument();
      const toggle = canvas.getByRole("button", { name: "Toggle POST /api/users mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
    });
  },
};

export const RestDelete: Story = {
  args: {
    descriptor: restDeleteDescriptor,
  },
  play: async ({ canvas, step }) => {
    await step("Verify REST DELETE rendering", async () => {
      await expect(canvas.getByText("DELETE /api/users/:id")).toBeInTheDocument();
      await expect(canvas.getByText("rest")).toBeInTheDocument();
      await expect(canvas.getByText("DELETE")).toBeInTheDocument();
    });
  },
};

/** A status the handler does not serve is marked as one, so the row does not read as answering with it. */
export const StatusNotServed: Story = {
  args: {
    isEnabled: true,
    marks: [{ label: "4?", title: "Status 4 is not served: use 200 to 599", tone: "error" }],
    variantLabel: "Default",
  },
  name: "Status Not Served",
  play: async ({ canvas, step }) => {
    await step("The mark says the status is not served", async () => {
      const mark = canvas.getByTestId("override-mark");
      await expect(mark).toHaveTextContent("4?");
      await expect(mark).toHaveAttribute("title", "Status 4 is not served: use 200 to 599");
    });
  },
};

export const Edited: Story = {
  args: {
    isEnabled: true,
    isErrorVariant: true,
    marks: [
      { label: "404", title: "Answers with error 404", tone: "error" },
      { label: "1500 ms", title: "Delayed 1500 ms", tone: "changed" },
      { label: "body", title: "Body edited", tone: "changed" },
    ],
    variantLabel: "Default",
  },
  name: "Edited In The Panel",
  play: async ({ canvas, step }) => {
    await step("The row lists what was changed", async () => {
      const marks = canvas.getAllByTestId("override-mark");
      await expect(marks.map((mark) => mark.textContent)).toEqual(["404", "1500 ms", "body"]);
      await expect(marks[0]).toHaveAttribute("title", "Answers with error 404");
      await expect(
        canvas.getByRole("button", { name: rowNamed(restGetDescriptor.operationName) })
      ).toHaveAccessibleName("GET /api/users rest GET · Default 404 1500 ms body");
    });
    await step("The switch stays inside the 280px row", async () => {
      const row = canvas.getByTestId("operation-row").getBoundingClientRect();
      const toggle = canvas
        .getByRole("button", { name: "Toggle GET /api/users mock" })
        .getBoundingClientRect();
      await expect(toggle.right).toBeLessThanOrEqual(row.right);
    });
  },
};
