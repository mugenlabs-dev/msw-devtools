import { Layers, Search } from "#/plugin/icons";
import { buttonStyle, focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { FilterButtonProps, FilterOption, FilterSortBarProps } from "./types";

/** Each filter in the colours of the badge it filters on. */
const FILTERS: { label: string; tone: FilterButtonProps["tone"]; value: FilterOption }[] = [
  { label: "All", tone: theme.colors.tone.gray, value: "all" },
  { label: "Live", tone: theme.colors.tone.blue, value: "live" },
  { label: "On", tone: theme.colors.tone.green, value: "enabled" },
  { label: "Edited", tone: theme.colors.tone.yellow, value: "edited" },
  { label: "REST", tone: theme.colors.tone.teal, value: "rest" },
  { label: "GraphQL", tone: theme.colors.tone.purple, value: "graphql" },
];

const COUNT_DURATION = "0.22s";

const FilterButton = ({ count, isActive, label, onClick, tone }: FilterButtonProps) => {
  const { hoverProps, isHovered } = useHover();

  return (
    <button
      aria-pressed={isActive}
      data-msw-dt-input=""
      data-msw-dt-motion=""
      onClick={onClick}
      style={{
        alignItems: "center",
        // The filter in force is filled with its colour, and the others tinted with it.
        background: isActive ? tone.color : tone.bg,
        border: "none",
        borderRadius: theme.radius.md,
        boxShadow: isHovered && !isActive ? `inset 0 0 0 1px ${tone.color}` : "none",
        color: isActive ? theme.colors.background : tone.color,
        cursor: "pointer",
        display: "inline-flex",
        fontSize: theme.fontSize.md,
        fontWeight: 500,
        height: "22px",
        ...focusableInputStyle,
        // Narrow, so the six filters fit on one line of the list, with a count of three digits.
        padding: "0 3px",
        transition: [transition("background-color"), transition("color")].join(", "),
        whiteSpace: "nowrap",
      }}
      type="button"
      {...hoverProps}
    >
      {label}
      {/*
        The count is seen on the filter in force only, and opens and closes as
        the filter changes: a grid track can be animated from nothing to the
        width of what is in it. It stays part of the button's name throughout.
      */}
      <span
        data-msw-dt-motion=""
        style={{
          display: "inline-grid",
          gridTemplateColumns: isActive ? "1fr" : "0fr",
          marginLeft: isActive ? theme.spacing.sm : 0,
          opacity: isActive ? 1 : 0,
          transition: [
            `grid-template-columns ${COUNT_DURATION} ${theme.ease.out}`,
            `margin-left ${COUNT_DURATION} ${theme.ease.out}`,
            transition("opacity"),
          ].join(", "),
        }}
      >
        <span
          style={{
            fontVariantNumeric: "tabular-nums",
            fontWeight: 700,
            minWidth: 0,
            overflow: "hidden",
          }}
        >
          {" "}
          {count}
        </span>
      </span>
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
} as const;

const CONTROL_HEIGHT = "24px";

export const FilterSortBar = ({
  counts,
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

  return (
    <div
      style={{
        borderBottom: `1px solid ${theme.colors.border}`,
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing.md,
        padding: `${theme.spacing.lg} ${theme.spacing.xl}`,
      }}
    >
      <div style={{ alignItems: "center", display: "flex", gap: theme.spacing.md }}>
        {/* The box shows the focus ring for the field inside it. */}
        <div
          data-msw-dt-input-box=""
          style={{
            ...fieldStyle,
            alignItems: "center",
            boxSizing: "border-box",
            display: "flex",
            flex: 1,
            gap: theme.spacing.sm,
            height: CONTROL_HEIGHT,
            minWidth: 0,
            padding: `0 ${theme.spacing.md}`,
          }}
        >
          <Search color={theme.colors.textSecondary} size={12} style={{ flexShrink: 0 }} />
          <input
            aria-label="Find a mock"
            onChange={onSearchChange}
            placeholder="Find a mock"
            style={{
              background: "transparent",
              border: "none",
              color: "inherit",
              flex: 1,
              font: "inherit",
              minWidth: 0,
              outline: "none",
              padding: 0,
            }}
            type="search"
            value={search}
          />
        </div>
        <select
          aria-label="Sort mocks"
          data-msw-dt-input=""
          onChange={onSortChange}
          style={{
            ...fieldStyle,
            boxSizing: "border-box",
            cursor: "pointer",
            height: CONTROL_HEIGHT,
            padding: `0 ${theme.spacing.sm}`,
          }}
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
            ...buttonStyle(groupHover.isHovered),
            alignItems: "center",
            boxSizing: "border-box",
            display: "inline-flex",
            flexShrink: 0,
            fontWeight: 500,
            gap: theme.spacing.sm,
            height: CONTROL_HEIGHT,
            ...focusableInputStyle,
            padding: `0 ${theme.spacing.md}`,
            ...(isGrouped
              ? {
                  background: theme.colors.tone.purple.bg,
                  border: `1px solid ${
                    groupHover.isHovered
                      ? theme.colors.tone.purple.color
                      : theme.colors.tone.purple.bg
                  }`,
                  color: theme.colors.tone.purple.color,
                }
              : {}),
          }}
          title={isGrouped ? "Show flat list" : "Show grouped"}
          type="button"
          {...groupHover.hoverProps}
        >
          <Layers size={12} /> Group
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: theme.spacing.sm }}>
        {FILTERS.map(({ label, tone, value }) => (
          <FilterButton
            count={counts[value]}
            isActive={filter === value}
            key={value}
            label={label}
            onClick={() => {
              onFilterChange(value);
            }}
            tone={tone}
          />
        ))}
      </div>
    </div>
  );
};
