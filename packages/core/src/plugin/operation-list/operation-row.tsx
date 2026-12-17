import type { ReactElement } from "react";
import { memo, useCallback } from "react";
import { Mark } from "#/plugin/mark";
import { Switch } from "#/plugin/switch";
import { chipStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { OperationRowProps } from "./types";

import { getOperationTypeBadge, getStatusDotColor } from "./utils";

const OperationRowComponent = ({
  descriptor,
  isSelected,
  isEnabled,
  isErrorVariant,
  isSeen,
  marks,
  variantLabel,
  onSelect,
  onToggle,
}: OperationRowProps): ReactElement => {
  const rowHover = useHover();

  const { operationName } = descriptor;

  const onSelectClick = useCallback(() => {
    onSelect(operationName);
  }, [onSelect, operationName]);

  const onToggleClick = useCallback(() => {
    onToggle(operationName, !isEnabled);
  }, [onToggle, operationName, isEnabled]);

  let rowBg = "transparent";
  if (isSelected) {
    rowBg = theme.colors.surfaceSelected;
  } else if (rowHover.isHovered) {
    rowBg = theme.colors.surfaceHover;
  }

  return (
    // The select button and the toggle are siblings: interactive elements
    // must not be nested inside one another.
    <div
      data-testid="operation-row"
      style={{
        alignItems: "center",
        background: rowBg,
        borderBottom: `1px solid ${theme.colors.border}`,
        borderLeft: `2px solid ${isSelected ? theme.colors.accent : "transparent"}`,
        display: "flex",
        gap: theme.spacing.lg,
        paddingRight: theme.spacing.xl,
        transition: transition("background"),
      }}
      {...rowHover.hoverProps}
    >
      <button
        aria-current={isSelected ? "true" : undefined}
        data-msw-dt-input=""
        onClick={onSelectClick}
        style={{
          alignItems: "center",
          background: "none",
          border: "none",
          color: "inherit",
          cursor: "pointer",
          display: "flex",
          flex: 1,
          font: "inherit",
          gap: theme.spacing.lg,
          minWidth: 0,
          padding: `${theme.spacing.md} 0 ${theme.spacing.md} ${theme.spacing.xl}`,
          textAlign: "left",
        }}
        type="button"
      >
        <span
          style={{
            background: getStatusDotColor(isEnabled, isErrorVariant),
            borderRadius: theme.radius.round,
            flexShrink: 0,
            height: "6px",
            width: "6px",
          }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              alignItems: "center",
              color: theme.colors.textPrimary,
              display: "flex",
              fontSize: theme.fontSize.base,
              gap: theme.spacing.md,
              minWidth: 0,
            }}
          >
            <span
              style={{
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {descriptor.operationName}
            </span>
            {isSeen ? <span style={chipStyle(theme.colors.tone.blue)}>LIVE</span> : null}
          </div>
          <div
            style={{
              alignItems: "center",
              color: theme.colors.textSecondary,
              display: "flex",
              // Marks that do not fit go to a line of their own.
              flexWrap: "wrap",
              fontSize: theme.fontSize.md,
              gap: theme.spacing.sm,
              marginTop: theme.spacing.xs,
            }}
          >
            <span
              style={{
                ...chipStyle(
                  descriptor.type === "graphql" ? theme.colors.tone.purple : theme.colors.tone.teal
                ),
                textTransform: "uppercase",
              }}
            >
              {descriptor.type === "graphql" ? "graphql" : "rest"}
            </span>
            <span>
              {getOperationTypeBadge(descriptor)}
              {isEnabled && variantLabel != null && variantLabel !== "" ? ` · ${variantLabel}` : ""}
            </span>
            {marks.map((mark) => (
              <Mark key={mark.label} label={mark.label} title={mark.title} tone={mark.tone} />
            ))}
          </div>
        </div>
      </button>
      <Switch isOn={isEnabled} label={`Toggle ${operationName} mock`} onToggle={onToggleClick} />
    </div>
  );
};

const sameMarks = (a: OperationRowProps["marks"], b: OperationRowProps["marks"]): boolean =>
  a.length === b.length &&
  a.every((mark, index) => mark.label === b[index]?.label && mark.tone === b[index]?.tone);

/** The marks are a new list on every render of the parent, so they are compared by what they say. */
const sameProps = (previous: OperationRowProps, next: OperationRowProps): boolean =>
  (Object.keys(next) as (keyof OperationRowProps)[]).every((key) =>
    key === "marks" ? sameMarks(previous.marks, next.marks) : Object.is(previous[key], next[key])
  );

/**
 * Memoised: every store update replaces the whole `operations` record, so
 * without this a single toggle would re-render every row in the list.
 */
export const OperationRow = memo(OperationRowComponent, sameProps);
