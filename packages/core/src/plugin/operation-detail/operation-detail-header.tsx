import { Switch } from "#/plugin/switch";
import { buttonStyle, chipStyle, focusableInputStyle, theme } from "#/plugin/theme";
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
  const isDanger = isHovered && isDestructive;

  return (
    <button
      data-msw-dt-input=""
      onClick={onClick}
      style={{
        ...buttonStyle(isHovered),
        ...(isDanger
          ? {
              background: theme.colors.errorBg,
              border: `1px solid ${theme.colors.error}`,
              color: theme.colors.error,
            }
          : {}),
        flexShrink: 0,
        ...focusableInputStyle,
        padding: `${theme.spacing.xs} ${theme.spacing.lg}`,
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
          fontSize: theme.fontSize.lg,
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
          color: theme.colors.textSecondary,
          flex: "0 1 auto",
          fontFamily: theme.fontFamily.mono,
          fontSize: theme.fontSize.base,
          minWidth: 0,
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
        ...chipStyle(config.enabled ? theme.colors.tone.green : theme.colors.tone.gray),
        fontSize: theme.fontSize.md,
        lineHeight: "20px",
        padding: `0 ${theme.spacing.md}`,
        whiteSpace: "nowrap",
      }}
    >
      {config.enabled ? "On" : "Off, real answer"}
    </span>
    <Switch isOn={config.enabled} label="Toggle mock" onToggle={onToggle} />
  </div>
);
