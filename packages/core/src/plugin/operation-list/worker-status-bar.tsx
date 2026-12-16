import { buttonStyle, focusableInputStyle, theme } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { WorkerStatusBarProps } from "./types";

const BarButton = ({ label, onClick }: { label: string; onClick: () => void }) => {
  const { hoverProps, isHovered } = useHover();

  return (
    <button
      data-msw-dt-input=""
      onClick={onClick}
      style={{
        ...buttonStyle(isHovered),
        flexShrink: 0,
        ...focusableInputStyle,
        padding: `${theme.spacing.xs} ${theme.spacing.md}`,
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
        flexShrink: 0,
        height: "6px",
        width: "6px",
      }}
    />
    <span
      style={{
        color: status.color,
        flexShrink: 0,
        fontSize: theme.fontSize.base,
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
            color: theme.colors.textSecondary,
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
