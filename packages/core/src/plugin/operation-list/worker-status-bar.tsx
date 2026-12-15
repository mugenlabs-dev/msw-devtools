import { focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { WorkerStatusBarProps } from "./types";

const BarButton = ({ label, onClick }: { label: string; onClick: () => void }) => {
  const { hoverProps, isHovered } = useHover();

  return (
    <button
      data-msw-dt-input=""
      onClick={onClick}
      style={{
        background: isHovered ? theme.colors.surfaceHoverStrong : "transparent",
        border: `1px solid ${theme.colors.borderInput}`,
        borderRadius: theme.radius.md,
        color: theme.colors.textDisabled,
        cursor: "pointer",
        flexShrink: 0,
        fontSize: theme.fontSize.md,
        ...focusableInputStyle,
        padding: `${theme.spacing.sm} ${theme.spacing.md}`,
        transition: transition("background"),
        whiteSpace: "nowrap",
      }}
      type="button"
      {...hoverProps}
    >
      {label}
    </button>
  );
};

export const WorkerStatusBar = ({
  descriptorCount,
  enabledCount,
  onDisableAll,
  onEnableAll,
  status,
  workerError,
  workerStatus,
}: WorkerStatusBarProps) => (
  <div
    style={{
      alignItems: "center",
      background: status.bg,
      borderBottom: `1px solid ${theme.colors.border}`,
      display: "flex",
      gap: theme.spacing.md,
      padding: `${theme.spacing.md} ${theme.spacing.xl}`,
    }}
  >
    <span
      style={{
        background: status.color,
        borderRadius: theme.radius.round,
        boxShadow: workerStatus === "active" ? `0 0 6px ${status.color}` : "none",
        flexShrink: 0,
        height: "8px",
        width: "8px",
      }}
    />
    <span
      style={{
        color: status.color,
        flexShrink: 0,
        fontSize: theme.fontSize.md,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {status.label}
    </span>
    {workerStatus === "error" ? (
      // Why the worker did not start: without it the bar only says that it failed.
      <span
        data-testid="worker-error"
        style={{
          color: theme.colors.textPrimary,
          fontSize: theme.fontSize.md,
          marginLeft: "auto",
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
        title={workerError ?? undefined}
      >
        {workerError ?? "The worker did not start"}
      </span>
    ) : (
      <>
        <span
          style={{
            color: theme.colors.textPrimary,
            fontSize: theme.fontSize.md,
            fontVariantNumeric: "tabular-nums",
            marginLeft: "auto",
            whiteSpace: "nowrap",
          }}
        >
          {enabledCount}/{descriptorCount} on
        </span>
        <BarButton label="All on" onClick={onEnableAll} />
        <BarButton label="All off" onClick={onDisableAll} />
      </>
    )}
  </div>
);
