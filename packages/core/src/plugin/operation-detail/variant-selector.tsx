import { focusableInputStyle, theme } from "#/plugin/theme";

import type { VariantSelectorProps } from "./types";

export const VariantSelector = ({
  activeVariantId,
  onVariantChange,
  operationName,
  variants,
}: VariantSelectorProps) => (
  <div style={{ alignItems: "center", display: "flex", gap: theme.spacing.lg, minWidth: 0 }}>
    <label
      htmlFor={`variant-${operationName}`}
      style={{
        color: theme.colors.textSecondary,
        fontSize: theme.fontSize.md,
        fontWeight: 600,
        textTransform: "uppercase",
      }}
    >
      Variant
    </label>
    <select
      data-msw-dt-input=""
      id={`variant-${operationName}`}
      onChange={onVariantChange}
      style={{
        background: theme.colors.surface,
        border: `1px solid ${theme.colors.borderInput}`,
        borderRadius: theme.radius.lg,
        color: theme.colors.textPrimary,
        cursor: "pointer",
        maxWidth: "220px",
        minWidth: 0,
        fontSize: theme.fontSize.base,
        ...focusableInputStyle,
        padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
      }}
      value={activeVariantId}
    >
      {variants.map((v) => (
        <option key={v.id} value={v.id}>
          {v.label}
        </option>
      ))}
    </select>
  </div>
);
