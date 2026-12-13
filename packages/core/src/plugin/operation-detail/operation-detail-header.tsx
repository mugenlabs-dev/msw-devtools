import { Switch } from "#/plugin/switch";
import { focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";

import type { OperationDetailHeaderProps } from "./types";

const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

const HeaderButton = ({
  isDestructive = false,
  label,
  onClick,
  title,
}: {
  isDestructive?: boolean;
  label: string;
  onClick: () => void;
  title: string;
}) => {
  const { hoverProps, isHovered } = useHover();
  const hoverColor = isDestructive ? theme.colors.error : theme.colors.textPrimary;

  let background = "transparent";
  if (isHovered) {
    background = isDestructive ? theme.colors.errorBg : theme.colors.surfaceHover;
  }

  return (
    <button
      data-msw-dt-input=""
      onClick={onClick}
      style={{
        background,
        border: `1px solid ${isHovered && isDestructive ? theme.colors.error : theme.colors.borderInput}`,
        borderRadius: theme.radius.lg,
        color: isHovered ? hoverColor : theme.colors.textSecondary,
        cursor: "pointer",
        flexShrink: 0,
        fontSize: theme.fontSize.md,
        ...focusableInputStyle,
        padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
        transition: transition("background"),
        whiteSpace: "nowrap",
      }}
      title={title}
      type="button"
      {...hoverProps}
    >
      {label}
    </button>
  );
};

export const OperationDetailHeader = ({
  config,
  onDelete,
  onResetAll,
  onToggle,
  operationName,
  typeBadge,
}: OperationDetailHeaderProps) => (
  <div style={{ alignItems: "center", display: "flex", gap: theme.spacing.lg, minWidth: 0 }}>
    {/*
      The name and the address share what the buttons leave. The address gives
      way first, then the name, so the buttons stay in view.
    */}
    <div
      style={{
        alignItems: "center",
        display: "flex",
        flex: "1 1 0",
        gap: theme.spacing.lg,
        minWidth: 0,
      }}
    >
      <span
        style={{
          color: theme.colors.textPrimary,
          flexShrink: 0,
          fontSize: theme.fontSize.xl,
          fontWeight: 600,
          maxWidth: "100%",
          ...ellipsis,
        }}
        title={operationName}
      >
        {operationName}
      </span>
      <span
        data-testid="detail-address"
        style={{
          background: typeBadge.bg,
          borderRadius: theme.radius.md,
          color: typeBadge.color,
          flex: "0 1 auto",
          fontSize: theme.fontSize.md,
          fontWeight: 600,
          minWidth: 0,
          padding: `${theme.spacing.xs} ${theme.spacing.md}`,
          textTransform: "uppercase",
          ...ellipsis,
        }}
        title={typeBadge.label}
      >
        {typeBadge.label}
      </span>
    </div>
    {onResetAll ? (
      <HeaderButton
        label="Reset all"
        onClick={onResetAll}
        title="Put back the delay, status, headers, body and error of this mock"
      />
    ) : null}
    {onDelete ? (
      <HeaderButton
        isDestructive
        label="Delete mock"
        onClick={onDelete}
        title="Remove this mock, which was created in the panel"
      />
    ) : null}
    <span
      data-testid="mock-state"
      style={{
        color: config.enabled ? theme.colors.success : theme.colors.textSecondary,
        flexShrink: 0,
        fontSize: theme.fontSize.md,
        whiteSpace: "nowrap",
      }}
    >
      {config.enabled ? "On" : "Off, real answer"}
    </span>
    <Switch isOn={config.enabled} label="Toggle mock" onToggle={onToggle} />
  </div>
);
