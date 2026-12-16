import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import {
  buildUnmockedRequests,
  rowNamed,
  unmockedAnonymous,
  unmockedBerry,
} from "#/plugin/__stories__/fixtures";
import { theme } from "#/plugin/theme";
import { UnmockedList } from "./unmocked-list";

const meta: Meta<typeof UnmockedList> = {
  args: {
    onClear: fn(),
    onSelect: fn(),
    requests: buildUnmockedRequests(),
    selectedKey: null,
  },
  component: UnmockedList,
  decorators: [
    (Story) => (
      <div
        style={{
          background: theme.colors.background,
          display: "flex",
          flexDirection: "column",
          fontFamily: theme.fontFamily.sans,
          height: "320px",
          width: "280px",
        }}
      >
        <Story />
      </div>
    ),
  ],
  title: "Unmocked/UnmockedList",
};

export default meta;
type Story = StoryObj<typeof UnmockedList>;

export const Default: Story = {
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Lists the newest request first", async () => {
      const rows = canvas.getAllByTestId("unmocked-row");
      await expect(rows).toHaveLength(3);
      // The name a screen reader says is everything the row shows, name first.
      await expect(rows[0]).toHaveAccessibleName("GET /api/berries/1 rest GET · 200 ×4");
      await expect(rows[1]).toHaveAccessibleName("GetEvolutionChain graphql query · 200 ×1");
      await expect(rows[2]).toHaveAccessibleName("POST /api/team rest POST · no answer ×2");
      await expect(canvas.getByText("3 requests with no mock")).toBeInTheDocument();
    });
    await step("Shows each request's kind, last answer and count", async () => {
      const [berry, evolution, team] = canvas.getAllByTestId("unmocked-row");
      await expect(berry).toHaveTextContent("restGET · 200×4");
      await expect(evolution).toHaveTextContent("graphqlquery · 200×1");
      await expect(team).toHaveTextContent("restPOST · no answer×2");
    });
    await step("Reports the selected request and the clear button", async () => {
      await userEvent.click(canvas.getByRole("button", { name: rowNamed("POST /api/team") }));
      await expect(args.onSelect).toHaveBeenCalledWith("POST https://api.example.com/api/team");
      await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
      await expect(args.onClear).toHaveBeenCalledTimes(1);
    });
  },
};

export const Selected: Story = {
  args: { selectedKey: unmockedBerry.key },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: rowNamed("GET /api/berries/1") })
    ).toHaveAttribute("aria-current", "true");
    await expect(
      canvas.getByRole("button", { name: rowNamed("POST /api/team") })
    ).not.toHaveAttribute("aria-current");
  },
};

export const Empty: Story = {
  args: { requests: new Map() },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("0 requests with no mock")).toBeInTheDocument();
    await expect(canvas.getByText(/Nothing yet/u)).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
  },
};

export const OneUnnamedOperation: Story = {
  args: { requests: buildUnmockedRequests([unmockedAnonymous]) },
  name: "One GraphQL Operation Without A Name",
  play: async ({ canvas }) => {
    await expect(canvas.getByText("1 request with no mock")).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: rowNamed("Unnamed operation") })
    ).toBeInTheDocument();
  },
};
