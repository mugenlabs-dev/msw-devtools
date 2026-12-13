import { useCallback, useRef } from "react";

import { focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { ListTab, ListTabsProps } from "./types";

const TABS: readonly { id: ListTab; label: string }[] = [
  { id: "mocks", label: "Mocks" },
  { id: "unmocked", label: "Unmocked" },
];

/** Ids that tie each tab to the list it shows. */
export const listTabId = (tab: ListTab): string => `msw-dt-tab-${tab}`;
export const listPanelId = (tab: ListTab): string => `msw-dt-panel-${tab}`;

const Tab = ({
  count,
  isHighlighted,
  isSelected,
  label,
  onSelect,
  tab,
}: {
  count: number;
  /** Draws the count in the warning colour: there is something to look at. */
  isHighlighted: boolean;
  isSelected: boolean;
  label: string;
  onSelect: (tab: ListTab) => void;
  tab: ListTab;
}) => {
  const { hoverProps, isHovered } = useHover();
  const onClick = useCallback(() => {
    onSelect(tab);
  }, [onSelect, tab]);

  let color: string = theme.colors.textSecondary;
  if (isSelected) {
    color = theme.colors.textPrimary;
  } else if (isHovered) {
    color = theme.colors.textDisabled;
  }

  return (
    <button
      aria-controls={listPanelId(tab)}
      aria-selected={isSelected}
      data-msw-dt-input=""
      id={listTabId(tab)}
      onClick={onClick}
      role="tab"
      style={{
        alignItems: "center",
        background: "none",
        border: "none",
        borderBottom: `2px solid ${isSelected ? theme.colors.borderSelected : "transparent"}`,
        color,
        cursor: "pointer",
        display: "inline-flex",
        flex: 1,
        fontSize: theme.fontSize.md,
        fontWeight: isSelected ? 600 : 400,
        gap: theme.spacing.md,
        justifyContent: "center",
        ...focusableInputStyle,
        outlineOffset: "-2px",
        padding: `${theme.spacing.lg} 0`,
        transition: transition("color"),
      }}
      tabIndex={isSelected ? 0 : -1}
      type="button"
      {...hoverProps}
    >
      {label}
      <span
        style={{
          background: isHighlighted ? theme.colors.warningBg : theme.colors.border,
          borderRadius: theme.radius.pill,
          color: isHighlighted ? theme.colors.warning : theme.colors.textLabel,
          fontSize: theme.fontSize.xs,
          fontVariantNumeric: "tabular-nums",
          fontWeight: 600,
          lineHeight: "15px",
          minWidth: "16px",
          padding: `0 ${theme.spacing.sm}`,
        }}
      >
        {count}
      </span>
    </button>
  );
};

/** Switches the list between registered mocks and requests no mock took. */
export const ListTabs = ({ mockCount, onTabChange, tab, unmockedCount }: ListTabsProps) => {
  const listRef = useRef<HTMLDivElement>(null);

  // Arrow keys move between tabs, as in any tab list.
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
      }
      event.preventDefault();
      const next: ListTab = tab === "mocks" ? "unmocked" : "mocks";
      onTabChange(next);
      listRef.current?.querySelector<HTMLElement>(`#${listTabId(next)}`)?.focus();
    },
    [onTabChange, tab]
  );

  const counts: Record<ListTab, number> = { mocks: mockCount, unmocked: unmockedCount };

  return (
    <div
      aria-label="Lists"
      onKeyDown={onKeyDown}
      ref={listRef}
      role="tablist"
      style={{ borderBottom: `1px solid ${theme.colors.border}`, display: "flex", flexShrink: 0 }}
    >
      {TABS.map(({ id, label }) => (
        <Tab
          count={counts[id]}
          isHighlighted={id === "unmocked" && unmockedCount > 0}
          isSelected={tab === id}
          key={id}
          label={label}
          onSelect={onTabChange}
          tab={id}
        />
      ))}
    </div>
  );
};
