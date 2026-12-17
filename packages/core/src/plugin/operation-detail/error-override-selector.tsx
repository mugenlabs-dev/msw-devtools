import { useCallback } from "react";
import { buttonStyle, focusableInputStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";
import type { ErrorOverride } from "#/store/types";

/** Each error in the colour of its kind: the client's, the server's, the network's. */
const ERROR_OPTIONS: { color: string; label: string; value: Exclude<ErrorOverride, null> }[] = [
  { color: theme.colors.warning, label: "401", value: 401 },
  { color: theme.colors.warning, label: "404", value: 404 },
  { color: theme.colors.warning, label: "429", value: 429 },
  { color: theme.colors.error, label: "500", value: 500 },
  { color: theme.colors.pink, label: "Network error", value: "networkError" },
];

interface ErrorOverrideSelectorProps {
  onChange: (override: ErrorOverride) => void;
  operationName: string;
  value: ErrorOverride;
}

const ErrorOptionButton = ({
  color,
  isActive,
  label,
  onClick,
}: {
  color: string;
  isActive: boolean;
  label: string;
  onClick: () => void;
}) => {
  const { hoverProps, isHovered } = useHover();

  return (
    <button
      aria-label={`Set error override to ${label}`}
      aria-pressed={isActive}
      data-msw-dt-input=""
      onClick={onClick}
      style={{
        ...buttonStyle(isHovered),
        ...(isActive
          ? {
              background: isHovered ? theme.colors.errorBgHover : theme.colors.errorBg,
              border: `1px solid ${theme.colors.error}`,
            }
          : {}),
        alignItems: "center",
        // The one in force is red whatever its kind: it is what answers now.
        color: isActive ? theme.colors.error : color,
        display: "inline-flex",
        fontWeight: 500,
        gap: theme.spacing.md,
        ...focusableInputStyle,
        padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
        transition: [
          transition("background"),
          transition("border-color"),
          transition("color"),
        ].join(", "),
      }}
      type="button"
      {...hoverProps}
    >
      <span
        style={{
          background: "currentColor",
          borderRadius: theme.radius.round,
          height: "6px",
          width: "6px",
        }}
      />
      {label}
    </button>
  );
};

export const ErrorOverrideSelector = ({
  onChange,
  operationName,
  value,
}: ErrorOverrideSelectorProps) => {
  const handleClick = useCallback(
    (option: Exclude<ErrorOverride, null>) => {
      // Toggle: if already active, deselect (set to null)
      onChange(value === option ? null : option);
    },
    [value, onChange]
  );

  return (
    <fieldset
      aria-label={`Error override for ${operationName}`}
      style={{
        alignItems: "center",
        border: "none",
        display: "flex",
        flexWrap: "wrap",
        gap: theme.spacing.sm,
        margin: 0,
        minWidth: 0,
        padding: 0,
      }}
    >
      {/* Not a legend: a legend cannot sit on the same line as the buttons. */}
      <span
        aria-hidden="true"
        style={{
          color: theme.colors.textSecondary,
          fontSize: theme.fontSize.base,
          marginRight: theme.spacing.sm,
        }}
      >
        Error
      </span>
      {ERROR_OPTIONS.map((opt) => (
        <ErrorOptionButton
          color={opt.color}
          isActive={value === opt.value}
          key={opt.label}
          label={opt.label}
          onClick={() => {
            handleClick(opt.value);
          }}
        />
      ))}
    </fieldset>
  );
};
