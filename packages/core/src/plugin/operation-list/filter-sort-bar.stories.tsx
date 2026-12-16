import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";
import { theme } from "#/plugin/theme";
import { FilterSortBar } from "./filter-sort-bar";

const meta: Meta<typeof FilterSortBar> = {
  args: {
    counts: { all: 7, edited: 0, enabled: 3, graphql: 3, live: 2, rest: 4 },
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
      const allBtn = canvas.getByRole("button", { name: "All 7" });
      await expect(allBtn).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByRole("button", { name: "REST 4" })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
      await expect(canvas.getByRole("button", { name: "GraphQL 3" })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
      await expect(canvas.getByTestId("group-toggle")).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByRole("combobox")).toHaveValue("default");
    });
    await step("Click REST filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "REST 4" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("rest");
    });
    await step("Click GraphQL filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "GraphQL 3" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("graphql");
    });
    await step("Click enabled filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "On 3" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("enabled");
    });
    await step("Click live filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Live 2" }));
      await expect(args.onFilterChange).toHaveBeenCalledWith("live");
    });
    await step("Click edited filter", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Edited 0" }));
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
      await expect(canvas.getByRole("button", { name: "REST 4" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      await expect(canvas.getByRole("button", { name: "All 7" })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
    });
  },
};

/** The count inside a filter: seen on the one in force, and part of the name of each. */
const countOf = (filter: HTMLElement): HTMLElement => {
  const count = filter.querySelector("span");
  if (!count) {
    throw new Error("The filter has no count");
  }
  return count;
};

export const CountOnTheFilterInForce: Story = {
  args: { filter: "rest" },
  name: "Count On The Filter In Force",
  play: async ({ canvas, step }) => {
    await step("The filter in force shows how many mocks it lets through", async () => {
      const count = countOf(canvas.getByRole("button", { name: "REST 4" }));
      await expect(getComputedStyle(count).opacity).toBe("1");
      await expect(count.getBoundingClientRect().width).toBeGreaterThan(0);
    });
    await step("The others keep theirs out of sight", async () => {
      for (const name of ["All 7", "Live 2", "On 3", "Edited 0", "GraphQL 3"]) {
        const count = countOf(canvas.getByRole("button", { name }));
        await expect(getComputedStyle(count).opacity).toBe("0");
        await expect(count.getBoundingClientRect().width).toBe(0);
      }
    });
  },
};

export const FilteredByGraphQL: Story = {
  args: { filter: "graphql" },
  name: "Filtered: GraphQL",
  play: async ({ canvas, step }) => {
    await step("Verify GraphQL filter active", async () => {
      await expect(canvas.getByRole("button", { name: "GraphQL 3" })).toHaveAttribute(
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
  args: {
    counts: { all: 1250, edited: 12, enabled: 3, graphql: 3, live: 2, rest: 4 },
    filter: "edited",
  },
  name: "Edited Count On One Line",
  play: async ({ canvas, step }) => {
    await step("The Edited filter says how many mocks are edited", async () => {
      const edited = canvas.getByRole("button", { name: "Edited 12" });
      await expect(getComputedStyle(countOf(edited)).opacity).toBe("1");
    });
    await step("All six filters fit on one line of the 280px list", async () => {
      const tops = ["All 1250", "Live 2", "On 3", "Edited 12", "REST 4", "GraphQL 3"].map(
        (name) => canvas.getByRole("button", { name }).getBoundingClientRect().top
      );
      await expect(new Set(tops).size).toBe(1);
    });
  },
};

export const LongestCountOnOneLine: Story = {
  args: {
    counts: { all: 1250, edited: 12, enabled: 3, graphql: 3, live: 2, rest: 4 },
    filter: "all",
  },
  name: "Longest Count On One Line",
  play: async ({ canvas, step }) => {
    await step("The filters stay on one line with a four-digit count showing", async () => {
      const tops = ["All 1250", "Live 2", "On 3", "Edited 12", "REST 4", "GraphQL 3"].map(
        (name) => canvas.getByRole("button", { name }).getBoundingClientRect().top
      );
      await expect(new Set(tops).size).toBe(1);
    });
  },
};
