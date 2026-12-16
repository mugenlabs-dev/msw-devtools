import { Layers } from "#/plugin/icons";
import { focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { FilterButtonProps, FilterOption, FilterSortBarProps } from "./types";

const FILTERS: { label: string; value: FilterOption }[] = [
  { label: "All", value: "all" },
  { label: "Live", value: "live" },
  { label: "On", value: "enabled" },
  { label: "Edited", value: "edited" },
  { label: "REST", value: "rest" },
  { label: "GraphQL", value: "graphql" },
];

const FilterButton = ({ isActive, label, onClick }: FilterButtonProps) => {
  const { hoverProps, isHovered } = useHover();

  let bg = "transparent";
  if (isActive) {
    bg = isHovered ? theme.colors.accentBgHover : theme.colors.accentBg;
  } else if (isHovered) {
    bg = theme.colors.surfaceHover;
  }

  return (
    <button
      aria-pressed={isActive}
      data-msw-dt-input=""
      onClick={onClick}
      style={{
        background: bg,
        border: `1px solid ${theme.colors.borderInput}`,
        borderRadius: theme.radius.md,
        color: isActive ? theme.colors.accentLight : theme.colors.textSecondary,
        cursor: "pointer",
        fontSize: theme.fontSize.md,
        fontWeight: isActive ? 600 : 400,
        ...focusableInputStyle,
        // Narrow, so the six filters fit on one line of the list.
        padding: theme.spacing.sm,
        transition: transition("background"),
      }}
      type="button"
      {...hoverProps}
    >
      {label}
    </button>
  );
};

const fieldStyle = {
  background: theme.colors.surface,
  border: `1px solid ${theme.colors.borderField}`,
  borderRadius: theme.radius.md,
  color: theme.colors.textPrimary,
  fontSize: theme.fontSize.md,
  ...focusableInputStyle,
  padding: `${theme.spacing.sm} ${theme.spacing.md}`,
} as const;

export const FilterSortBar = ({
  editedCount,
  filter,
  isGrouped,
  onFilterChange,
  onGroupToggle,
  onSearchChange,
  onSortChange,
  search,
  sort,
}: FilterSortBarProps) => {
  const groupHover = useHover();

  let groupBg = "transparent";
  if (isGrouped) {
    groupBg = groupHover.isHovered ? theme.colors.accentBgHover : theme.colors.accentBg;
  } else if (groupHover.isHovered) {
    groupBg = theme.colors.surfaceHover;
  }

  return (
    <div
      style={{
        borderBottom: `1px solid ${theme.colors.border}`,
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing.md,
        padding: `${theme.spacing.md} ${theme.spacing.xl}`,
      }}
    >
      <div style={{ alignItems: "center", display: "flex", gap: theme.spacing.md }}>
        <input
          aria-label="Find a mock"
          data-msw-dt-input=""
          onChange={onSearchChange}
          placeholder="Find a mock"
          style={{ ...fieldStyle, flex: 1, minWidth: 0 }}
          type="search"
          value={search}
        />
        <select
          aria-label="Sort mocks"
          data-msw-dt-input=""
          onChange={onSortChange}
          style={{ ...fieldStyle, cursor: "pointer" }}
          value={sort}
        >
          <option value="default">Default</option>
          <option value="a-z">A → Z</option>
          <option value="z-a">Z → A</option>
        </select>
        <button
          aria-pressed={isGrouped}
          data-msw-dt-input=""
          data-testid="group-toggle"
          onClick={onGroupToggle}
          style={{
            alignItems: "center",
            background: groupBg,
            border: `1px solid ${theme.colors.borderInput}`,
            borderRadius: theme.radius.md,
            color: isGrouped ? theme.colors.accentLight : theme.colors.textSecondary,
            cursor: "pointer",
            display: "inline-flex",
            flexShrink: 0,
            fontSize: theme.fontSize.md,
            fontWeight: isGrouped ? 600 : 400,
            gap: theme.spacing.xs,
            ...focusableInputStyle,
            padding: `${theme.spacing.sm} ${theme.spacing.md}`,
            transition: transition("background"),
          }}
          title={isGrouped ? "Show flat list" : "Show grouped"}
          type="button"
          {...groupHover.hoverProps}
        >
          <Layers size={12} /> Group
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: theme.spacing.sm }}>
        {FILTERS.map(({ label, value }) => (
          <FilterButton
            isActive={filter === value}
            key={value}
            label={value === "edited" && editedCount > 0 ? `${label} ${editedCount}` : label}
            onClick={() => {
              onFilterChange(value);
            }}
          />
        ))}
      </div>
    </div>
  );
};
