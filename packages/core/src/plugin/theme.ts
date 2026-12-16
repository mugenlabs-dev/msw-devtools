import type { CSSProperties } from "react";

/**
 * Internal plugin chrome tokens. Not part of the public package API.
 *
 * The colours follow TanStack Query Devtools, in a dark and a light palette.
 * Each is a hex colour, so `theme.test.ts` can measure its contrast.
 */
const dark = {
  /** The focus ring, the edge of a selected row, the selected tab. */
  accent: "#9b8afb",
  /** A button that is the main thing to do, under white text. */
  accentSolid: "#6938ef",
  accentSolidHover: "#5925dc",
  background: "#191c24",
  border: "#292e3d",
  /** The outline of a field the panel has changed, and its Reset link. */
  borderActive: "#53b1fd",
  // The outline of a text field or select: all that marks one out, so 3:1 on the panel.
  borderField: "#667085",
  borderInput: "#313749",
  /** A button at rest and under the pointer. */
  control: "#212530",
  controlHover: "#292e3d",
  error: "#fca5a5",
  errorBg: "#7f1d1d",
  errorBgHover: "#8b1c1c",
  /** JSON in the editor. */
  json: {
    key: "#d0d5dd",
    literal: "#5fe9d0",
    number: "#fec84b",
    punctuation: "#98a2b3",
    string: "#9b8afb",
  },
  /** The network error preset. */
  pink: "#f472b6",
  success: "#32d583",
  /** A text field, and the JSON editor. */
  surface: "#111318",
  /** A bar that heads a section or a group. */
  surfaceBar: "#212530",
  surfaceBarHover: "#292e3d",
  surfaceHover: "#212530",
  /** The selected half of the Mocks / Unmocked switch. */
  surfaceRaised: "#313749",
  surfaceSelected: "#292e3d",
  textPrimary: "#d0d5dd",
  textSecondary: "#98a2b3",
  // 3:1 on a row at rest, under the pointer and selected, and under the white knob.
  toggleOff: "#7a8499",
  toggleOffHover: "#808ba0",
  toggleOn: "#12b76a",
  toggleOnHover: "#32d583",
  /** A chip: a filter, a badge, a count. A selected filter swaps the two. */
  tone: {
    blue: { bg: "#194185", color: "#84caff" },
    gray: { bg: "#344054", color: "#d0d5dd" },
    green: { bg: "#054f31", color: "#6ce9a6" },
    purple: { bg: "#3e1c96", color: "#bdb4fe" },
    teal: { bg: "#134e48", color: "#5fe9d0" },
    yellow: { bg: "#7a2e0e", color: "#fec84b" },
  },
  warning: "#fec84b",
  white: "#ffffff",
  /** The two ends of the gradient that "DevTools" is written in. */
  wordmarkFrom: "#f97066",
  wordmarkTo: "#fdb022",
};

export type Palette = typeof dark;

const light: Palette = {
  accent: "#6938ef",
  accentSolid: "#6938ef",
  accentSolidHover: "#5925dc",
  background: "#f9fafb",
  border: "#d0d5dd",
  borderActive: "#175cd3",
  borderField: "#667085",
  borderInput: "#d0d5dd",
  control: "#f2f4f7",
  controlHover: "#eaecf0",
  error: "#b91c1c",
  errorBg: "#fee2e2",
  errorBgHover: "#fed7d7",
  json: {
    key: "#344054",
    literal: "#125d56",
    number: "#b54708",
    punctuation: "#475467",
    string: "#6938ef",
  },
  pink: "#be185d",
  success: "#027a48",
  surface: "#f2f4f7",
  surfaceBar: "#eaecf0",
  surfaceBarHover: "#d0d5dd",
  surfaceHover: "#eaecf0",
  surfaceRaised: "#f9fafb",
  surfaceSelected: "#eaecf0",
  textPrimary: "#344054",
  textSecondary: "#475467",
  toggleOff: "#667085",
  toggleOffHover: "#475467",
  toggleOn: "#039855",
  toggleOnHover: "#027a48",
  tone: {
    blue: { bg: "#d1e9ff", color: "#175cd3" },
    gray: { bg: "#eaecf0", color: "#344054" },
    green: { bg: "#d1fadf", color: "#027a48" },
    purple: { bg: "#ebe9fe", color: "#5925dc" },
    teal: { bg: "#ccfbef", color: "#125d56" },
    yellow: { bg: "#fef0c7", color: "#b54708" },
  },
  warning: "#b54708",
  white: "#ffffff",
  wordmarkFrom: "#b42318",
  wordmarkTo: "#b54708",
};

export const palettes = { dark, light };

export type ThemeName = keyof typeof palettes;

interface Tokens {
  [name: string]: string | Tokens;
}

const VARIABLE_PREFIX = "--msw-dt";

/** The same tokens, each holding a reference to its CSS variable in place of a colour. */
const references = <T extends Tokens>(tokens: T, prefix = VARIABLE_PREFIX): T =>
  Object.fromEntries(
    Object.entries(tokens).map(([name, value]) => [
      name,
      typeof value === "string" ? `var(${prefix}-${name})` : references(value, `${prefix}-${name}`),
    ])
  ) as T;

const declarations = (tokens: Tokens, prefix = VARIABLE_PREFIX): [string, string][] =>
  Object.entries(tokens).flatMap(([name, value]): [string, string][] =>
    typeof value === "string"
      ? [[`${prefix}-${name}`, value]]
      : declarations(value, `${prefix}-${name}`)
  );

const variables: Record<ThemeName, Record<string, string>> = {
  dark: Object.fromEntries(declarations(dark)),
  light: Object.fromEntries(declarations(light)),
};

/**
 * The CSS variables of a palette, as a style. Whatever reads `theme.colors`
 * must be inside an element that has them: the panel's root sets them.
 */
export const themeVariables = (name: ThemeName): CSSProperties => variables[name] as CSSProperties;

export const theme = {
  /** Not colours but references to them: the palette in force gives each its value. */
  colors: references(dark),

  duration: {
    fast: "0.15s",
  },

  ease: {
    out: "cubic-bezier(0.22, 1, 0.36, 1)",
  },

  fontFamily: {
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    sans: "ui-sans-serif, Inter, system-ui, sans-serif",
  },

  fontSize: {
    base: "12px",
    lg: "13px",
    md: "11px",
    xl: "14px",
    xs: "10px",
  },

  radius: {
    md: "4px",
    pill: "10px",
    round: "50%",
    sm: "2px",
  },

  spacing: {
    lg: "8px",
    md: "6px",
    sm: "4px",
    xl: "12px",
    xs: "2px",
  },
} as const;

/** Named CSS transition with the shared ease-out token. */
export const transition = (property: string): string =>
  `${property} ${theme.duration.fast} ${theme.ease.out}`;

/**
 * Base styles for the six panel inputs that previously used outline:none.
 * Pair with `data-msw-dt-input` so injected CSS can apply :focus-visible rings
 * (`data-msw-dt-input-box` on a box that shows the ring for the field inside it).
 */
export const focusableInputStyle = {
  outline: "2px solid transparent",
  outlineOffset: "2px",
} as const;

/** A plain button of the panel, at rest or under the pointer. */
export const buttonStyle = (isHovered: boolean) =>
  ({
    background: isHovered ? theme.colors.controlHover : theme.colors.control,
    border: `1px solid ${theme.colors.borderInput}`,
    borderRadius: theme.radius.md,
    color: theme.colors.textPrimary,
    cursor: "pointer",
    fontSize: theme.fontSize.md,
    transition: transition("background"),
  }) as const;

/** The bar that names a section of the detail pane. */
export const sectionBarStyle = {
  alignItems: "center",
  background: theme.colors.surfaceBar,
  borderBottom: `1px solid ${theme.colors.border}`,
  color: theme.colors.textPrimary,
  display: "flex",
  flexShrink: 0,
  fontSize: theme.fontSize.base,
  fontWeight: 500,
  gap: theme.spacing.md,
  minHeight: "28px",
  padding: `0 ${theme.spacing.xl}`,
} as const;

/** A small filled label: a badge on a row, a count on a tab. */
export const chipStyle = (tone: { bg: string; color: string }) =>
  ({
    background: tone.bg,
    borderRadius: theme.radius.sm,
    color: tone.color,
    flexShrink: 0,
    fontSize: theme.fontSize.xs,
    fontWeight: 600,
    lineHeight: "16px",
    padding: `0 ${theme.spacing.sm}`,
  }) as const;
