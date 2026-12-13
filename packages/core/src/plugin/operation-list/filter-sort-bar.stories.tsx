import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import { theme } from "#/plugin/theme";
import { FilterSortBar } from "./filter-sort-bar";

const meta: Meta<typeof FilterSortBar> = {
  args: {
    editedCount: 0,
    filter: "all",
    isGrouped: true,
    onFilterChange: fn(),
    onGroupToggle: fn(),
    onSearchChange: fn(),
    onSortChange: fn(),
    search: "",
    sort: "default",
  },
  component: FilterSortBar,
  decorators: [
    (Story) => (
      <div style={{ background: theme.colors.background, width: "280px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Operation List/FilterSortBar",
};

export default meta;
type Story = StoryObj<typeof FilterSortBar>;

export const Default: Story = {
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Verify default filter state", async () => {
      const allBtn = canvas.getByRole("button", { name: "All" });
      await expect(allBtn).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByRole("button", { name: "REST" })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
      await expect(canvas.getByRole("button", { name: "GraphQL" })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
      await expect(canvas.getByTestId("group-toggle")).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByRole("combobox")).toHaveValue("default");
    });
    await step("Click REST filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "REST" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("rest");
    });
    await step("Click GraphQL filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GraphQL" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("graphql");
    });
    await step("Click enabled filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "On" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("enabled");
    });
    await step("Click live filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Live" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("live");
    });
    await step("Click edited filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Edited" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("edited");
    });
    await step("Type in the search field", async () => {
      await userEvent.type(canvas.getByRole("searchbox", { name: "Find a mock" }), "u");
      await expect(args.onSearchChange).toHaveBeenCalledTimes(1);
    });
    await step("Change sort", async () => {
      const select = canvas.getByRole("combobox");
      await userEvent.selectOptions(select, "a-z");
      await expect(args.onSortChange).toHaveBeenCalled();
    });
    await step("Toggle grouping", async () => {
      await userEvent.click(canvas.getByTestId("group-toggle"));
      await expect(args.onGroupToggle).toHaveBeenCalledTimes(1);
    });
  },
};

export const FilteredByRest: Story = {
  args: { filter: "rest" },
  name: "Filtered: REST",
  play: async ({ canvas, step }) => {
    await step("Verify REST filter active", async () => {
      await expect(canvas.getByRole("button", { name: "REST" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      await expect(canvas.getByRole("button", { name: "All" })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
    });
  },
};

export const FilteredByGraphQL: Story = {
  args: { filter: "graphql" },
  name: "Filtered: GraphQL",
  play: async ({ canvas, step }) => {
    await step("Verify GraphQL filter active", async () => {
      await expect(canvas.getByRole("button", { name: "GraphQL" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
    });
  },
};

export const SortedAToZ: Story = {
  args: { sort: "a-z" },
  name: "Sorted: A to Z",
  play: async ({ canvas, step }) => {
    await step("Verify sort value", async () => {
      await expect(canvas.getByRole("combobox")).toHaveValue("a-z");
    });
  },
};

export const GroupingOff: Story = {
  args: { isGrouped: false },
  name: "Grouping Disabled",
  play: async ({ canvas, step }) => {
    await step("Verify grouping disabled", async () => {
      await expect(canvas.getByTestId("group-toggle")).toHaveAttribute("aria-pressed", "false");
    });
  },
};

export const EditedCount: Story = {
  args: { editedCount: 12 },
  name: "Edited Count On One Line",
  play: async ({ canvas, step }) => {
    await step("The Edited filter says how many mocks are edited", async () => {
      await expect(canvas.getByRole("button", { name: "Edited 12" })).toBeInTheDocument();
    });
    await step("All six filters fit on one line of the 280px list", async () => {
      const tops = ["All", "Live", "On", "Edited 12", "REST", "GraphQL"].map(
        (name) => canvas.getByRole("button", { name }).getBoundingClientRect().top
      );
      await expect(new Set(tops).size).toBe(1);
    });
  },
};
