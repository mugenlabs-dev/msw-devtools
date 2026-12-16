import { focusableInputStyle, theme } from "#/plugin/theme";
import type { ErrorOverride } from "#/store/types";

interface ErrorOverrideNoticeProps {
  errorOverride: ErrorOverride;
  /** While the mock is off nothing of it answers, the error included. */
  isMockOn: boolean;
  onRemove: () => void;
}

/**
 * Says that a forced error answers alone. The editors stay under it, so nothing
 * typed in them is lost from view. It is red only while the error is what answers.
 */
export const ErrorOverrideNotice = ({
  errorOverride,
  isMockOn,
  onRemove,
}: ErrorOverrideNoticeProps) => {
  const forcedError =
    errorOverride === "networkError" ? "a network error" : `error ${errorOverride}`;
  const color = isMockOn ? theme.colors.error : theme.colors.textSecondary;
  const border = `1px solid ${isMockOn ? theme.colors.error : theme.colors.borderInput}`;

  return (
    <div
      data-testid="error-override-notice"
      role="status"
      style={{
        alignItems: "center",
        border,
        borderRadius: theme.radius.lg,
        color,
        display: "flex",
        fontSize: theme.fontSize.md,
        gap: theme.spacing.lg,
        padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
      }}
    >
      <span style={{ flex: 1 }}>
        {isMockOn
          ? `Answering with ${forcedError}. The status, headers and body below are not served.`
          : `The mock is off, so the real network answers. Once on, it answers with ${forcedError}.`}
      </span>
      <button
        data-msw-dt-input=""
        onClick={onRemove}
        style={{
          background: "transparent",
          border,
          borderRadius: theme.radius.md,
          color,
          cursor: "pointer",
          flexShrink: 0,
          fontSize: theme.fontSize.md,
          ...focusableInputStyle,
          padding: `${theme.spacing.xs} ${theme.spacing.lg}`,
        }}
        type="button"
      >
        {isMockOn ? "Turn off" : "Remove error"}
      </button>
    </div>
  );
};
