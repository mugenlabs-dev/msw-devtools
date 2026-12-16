import { theme } from "./theme";

interface MarkProps {
  label: string;
  /** Said by a screen reader and shown on hover, for a label that is only a number. */
  title?: string | undefined;
  tone?: "changed" | "error";
}

/** A small outlined label for something the panel has changed on a mock. */
export const Mark = ({ label, title, tone = "changed" }: MarkProps) => {
  const color = tone === "error" ? theme.colors.error : theme.colors.warning;
  return (
    <span
      data-testid="override-mark"
      style={{
        border: `1px solid color-mix(in oklch, ${color} 55%, transparent)`,
        borderRadius: theme.radius.sm,
        color,
        flexShrink: 0,
        fontSize: theme.fontSize.md,
        fontWeight: 600,
        lineHeight: "14px",
        padding: `0 ${theme.spacing.sm}`,
        whiteSpace: "nowrap",
      }}
      title={title}
    >
      {label}
    </span>
  );
};
