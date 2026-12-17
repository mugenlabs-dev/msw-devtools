import { useCallback, useRef } from "react";

import { chipStyle, focusableInputStyle, theme, transition } from "#/plugin/theme";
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

  const color = isSelected || isHovered ? theme.colors.textPrimary : theme.colors.textSecondary;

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
        background: isSelected ? theme.colors.surfaceRaised : "transparent",
        border: "none",
        color,
        cursor: "pointer",
        display: "inline-flex",
        fontSize: theme.fontSize.base,
        fontWeight: 500,
        gap: theme.spacing.md,
        justifyContent: "center",
        ...focusableInputStyle,
        // Inside the edge of the switch, which cuts off whatever is outside it.
        outlineOffset: "-2px",
        padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
        transition: [transition("background"), transition("color")].join(", "),
        whiteSpace: "nowrap",
      }}
      tabIndex={isSelected ? 0 : -1}
      type="button"
      {...hoverProps}
    >
      {label}
      <span
        style={
          isHighlighted
            ? { ...chipStyle(theme.colors.tone.yellow), fontVariantNumeric: "tabular-nums" }
            : { color: theme.colors.textSecondary, fontVariantNumeric: "tabular-nums" }
        }
      >
        {count}
      </span>
    </button>
  );
};

/**
 * Switches the list between registered mocks and requests no mock took. Drawn
 * as one control in two halves, and still a tab list to whatever reads it.
 */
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
      style={{
        background: theme.colors.surfaceBar,
        border: `1px solid ${theme.colors.borderInput}`,
        borderRadius: theme.radius.md,
        display: "flex",
        flexShrink: 0,
        overflow: "hidden",
      }}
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
