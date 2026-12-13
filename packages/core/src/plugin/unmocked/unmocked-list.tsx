import type { ReactElement } from "react";
import { memo, useCallback } from "react";

import { theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";
import type { UnmockedRequest } from "#/store/types";

import type { UnmockedListProps } from "./types";
import { unmockedAnswer, unmockedRequestKind, unmockedRequestName } from "./utils";

const UnmockedRowComponent = ({
  isSelected,
  onSelect,
  request,
}: {
  isSelected: boolean;
  onSelect: (key: string) => void;
  request: UnmockedRequest;
}): ReactElement => {
  const { hoverProps, isHovered } = useHover();
  const name = unmockedRequestName(request);
  const isGraphql = request.graphql !== null;

  const onClick = useCallback(() => {
    onSelect(request.key);
  }, [onSelect, request.key]);

  let background = "transparent";
  if (isSelected) {
    background = theme.colors.surfaceSelected;
  } else if (isHovered) {
    background = theme.colors.surfaceHover;
  }

  return (
    <button
      aria-current={isSelected ? "true" : undefined}
      aria-label={name}
      data-msw-dt-input=""
      data-testid="unmocked-row"
      onClick={onClick}
      style={{
        alignItems: "center",
        background,
        border: "none",
        borderLeft: `2px solid ${isSelected ? theme.colors.borderSelected : "transparent"}`,
        color: "inherit",
        cursor: "pointer",
        display: "flex",
        font: "inherit",
        gap: theme.spacing.lg,
        outlineOffset: "-2px",
        padding: `${theme.spacing.md} ${theme.spacing.xl}`,
        textAlign: "left",
        transition: transition("background"),
        width: "100%",
      }}
      type="button"
      {...hoverProps}
    >
      {/* A dashed ring where a mock has its status dot: nothing answers this one. */}
      <span
        style={{
          border: `1.5px dashed ${theme.colors.warning}`,
          borderRadius: theme.radius.round,
          boxSizing: "border-box",
          flexShrink: 0,
          height: "8px",
          width: "8px",
        }}
      />
      <span style={{ display: "block", flex: 1, minWidth: 0 }}>
        <span
          style={{
            color: theme.colors.textPrimary,
            display: "block",
            fontSize: theme.fontSize.base,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {name}
        </span>
        <span
          style={{
            alignItems: "center",
            color: theme.colors.textMuted,
            display: "flex",
            fontSize: theme.fontSize.sm,
            gap: theme.spacing.sm,
          }}
        >
          <span
            style={{
              background: isGraphql ? theme.colors.graphqlBg : theme.colors.restBg,
              borderRadius: theme.radius.sm,
              color: isGraphql ? theme.colors.graphql : theme.colors.rest,
              fontSize: theme.fontSize.xs,
              fontWeight: 600,
              lineHeight: "14px",
              padding: `0px ${theme.spacing.sm}`,
              textTransform: "uppercase",
            }}
          >
            {isGraphql ? "graphql" : "rest"}
          </span>
          <span>
            {unmockedRequestKind(request)} · {unmockedAnswer(request)}
          </span>
        </span>
      </span>
      <span
        style={{
          color: theme.colors.textSecondary,
          flexShrink: 0,
          fontFamily: theme.fontFamily.mono,
          fontSize: theme.fontSize.sm,
          fontVariantNumeric: "tabular-nums",
        }}
        title={`Seen ${request.count} ${request.count === 1 ? "time" : "times"}`}
      >
        ×{request.count}
      </span>
    </button>
  );
};

const UnmockedRow = memo(UnmockedRowComponent);

/** The requests the app made that no mock took, newest first, with a button to empty the list. */
export const UnmockedList = ({ onClear, onSelect, requests, selectedKey }: UnmockedListProps) => {
  const clearHover = useHover();
  const newestFirst = [...requests.values()].toReversed();

  return (
    <>
      <div
        style={{
          alignItems: "center",
          borderBottom: `1px solid ${theme.colors.border}`,
          display: "flex",
          flexShrink: 0,
          justifyContent: "space-between",
          minHeight: "38px",
          padding: `${theme.spacing.md} ${theme.spacing.xl}`,
        }}
      >
        <span style={{ color: theme.colors.textSecondary, fontSize: theme.fontSize.md }}>
          {newestFirst.length} {newestFirst.length === 1 ? "request" : "requests"} with no mock
        </span>
        {newestFirst.length > 0 && (
          <button
            onClick={onClear}
            style={{
              background: clearHover.isHovered ? theme.colors.surfaceHover : "transparent",
              border: `1px solid ${theme.colors.borderInput}`,
              borderRadius: theme.radius.md,
              color: theme.colors.textSecondary,
              cursor: "pointer",
              fontSize: theme.fontSize.sm,
              padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
              transition: transition("background"),
            }}
            type="button"
            {...clearHover.hoverProps}
          >
            Clear
          </button>
        )}
      </div>
      <div style={{ flex: 1, overflow: "auto", overscrollBehavior: "contain" }}>
        {newestFirst.length === 0 ? (
          <p
            style={{
              color: theme.colors.textDimmed,
              fontSize: theme.fontSize.md,
              lineHeight: 1.5,
              margin: 0,
              padding: theme.spacing.xl,
            }}
          >
            Nothing yet. A request your app makes that no mock takes shows up here, ready to be
            mocked.
          </p>
        ) : (
          newestFirst.map((request) => (
            <UnmockedRow
              isSelected={request.key === selectedKey}
              key={request.key}
              onSelect={onSelect}
              request={request}
            />
          ))
        )}
      </div>
    </>
  );
};
