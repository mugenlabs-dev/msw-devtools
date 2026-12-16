import { useId } from "react";

import { RotateCcw } from "#/plugin/icons";
import { STATUS_RANGE_HINT } from "#/plugin/operation-list/utils";
import { focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";
import { isServedStatus, MAX_STATUS_CODE, MIN_STATUS_CODE } from "#/store/store";

import type { StatusCodeInputProps } from "./types";

export const StatusCodeInput = ({
  config,
  effectiveStatusCode,
  onStatusCodeChange,
  onStatusCodeReset,
  operationName,
}: StatusCodeInputProps) => {
  const resetHover = useHover();
  const hintId = useId();
  // The field holds whatever is typed. A status the handler does not serve is said so here.
  const isServed = config.statusCode === null || isServedStatus(config.statusCode);
  let statusBorderColor: string =
    config.statusCode === null ? theme.colors.borderField : theme.colors.borderActive;
  if (!isServed) {
    statusBorderColor = theme.colors.error;
  }

  return (
    <>
      <label
        htmlFor={`status-${operationName}`}
        style={{
          color: theme.colors.textSecondary,
          fontSize: theme.fontSize.md,
          fontWeight: 600,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        Status
      </label>
      <input
        aria-describedby={isServed ? undefined : hintId}
        aria-invalid={isServed ? undefined : true}
        data-msw-dt-input=""
        id={`status-${operationName}`}
        max={MAX_STATUS_CODE}
        min={MIN_STATUS_CODE}
        onChange={onStatusCodeChange}
        // No override and no answer yet: the variant's status is not known.
        placeholder="—"
        style={{
          background: theme.colors.surface,
          border: `1px solid ${statusBorderColor}`,
          borderRadius: theme.radius.lg,
          color: theme.colors.textPrimary,
          fontSize: theme.fontSize.base,
          ...focusableInputStyle,
          padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
          width: "64px",
        }}
        title={effectiveStatusCode === null ? "Shown once this variant has answered" : undefined}
        type="number"
        value={effectiveStatusCode ?? ""}
      />
      {isServed ? null : (
        <span
          id={hintId}
          style={{ color: theme.colors.error, fontSize: theme.fontSize.md, whiteSpace: "nowrap" }}
        >
          Not served: {STATUS_RANGE_HINT}
        </span>
      )}
      {config.statusCode !== null && (
        <button
          onClick={onStatusCodeReset}
          style={{
            alignItems: "center",
            background: "none",
            border: "none",
            color: theme.colors.borderActive,
            cursor: "pointer",
            display: "inline-flex",
            fontSize: theme.fontSize.md,
            gap: theme.spacing.xs,
            minHeight: "22px",
            opacity: resetHover.isHovered ? 0.85 : 1,
            padding: `0 ${theme.spacing.xs}`,
            transition: transition("opacity"),
          }}
          type="button"
          {...resetHover.hoverProps}
        >
          <RotateCcw size={11} /> Reset
        </button>
      )}
    </>
  );
};
