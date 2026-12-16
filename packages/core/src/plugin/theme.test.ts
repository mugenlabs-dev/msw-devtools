import { theme } from "./theme";

type Rgb = [number, number, number];

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** Linear sRGB of an OKLCH colour, cut to the sRGB range. */
const oklchToLinear = (lightness: number, chroma: number, hue: number): Rgb => {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.396_337_777_4 * a + 0.215_803_757_3 * b) ** 3;
  const m = (lightness - 0.105_561_345_8 * a - 0.063_854_172_8 * b) ** 3;
  const s = (lightness - 0.089_484_177_5 * a - 1.291_485_548 * b) ** 3;
  return [
    clamp(4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s),
    clamp(-1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s),
    clamp(-0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s),
  ];
};

const OKLCH = /oklch\((?<lightness>[\d.]+)% (?<chroma>[\d.]+) (?<hue>[\d.]+)\)/u;
const MIXED_WITH_WHITE = /^color-mix\(in oklch, .+ (?<percent>[\d.]+)%, oklch\(100% 0 0\)\)$/u;

/**
 * Reads the two forms the theme uses: `oklch(L% C H)`, and that colour mixed with
 * `oklch(100% 0 0)`. In the mix the hue moves too, by the shorter arc, towards 0.
 */
const toLinear = (token: string): Rgb => {
  const color = OKLCH.exec(token)?.groups;
  if (!color) {
    throw new Error(`Not an OKLCH colour: ${token}`);
  }
  const share = Number(MIXED_WITH_WHITE.exec(token)?.groups?.percent ?? 100) / 100;
  const hue = Number(color.hue);
  const hueToZero = hue > 180 ? 360 - hue : -hue;
  return oklchToLinear(
    (Number(color.lightness) / 100) * share + (1 - share),
    Number(color.chroma) * share,
    hue + hueToZero * (1 - share)
  );
};

/** The channel a screen shows, rounded to 8 bits, back as linear light. */
const shown = (linear: number): number => {
  const encoded = linear <= 0.003_130_8 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
  const byte = Math.round(encoded * 255) / 255;
  return byte <= 0.040_45 ? byte / 12.92 : ((byte + 0.055) / 1.055) ** 2.4;
};

/** A `#rrggbb` colour as linear light. */
const hexToLinear = (token: string): Rgb =>
  [1, 3, 5].map((start) => {
    const byte = Number.parseInt(token.slice(start, start + 2), 16) / 255;
    return byte <= 0.040_45 ? byte / 12.92 : ((byte + 0.055) / 1.055) ** 2.4;
  }) as Rgb;

const luminance = (token: string): number => {
  const [red, green, blue] = token.startsWith("#")
    ? hexToLinear(token)
    : (toLinear(token).map(shown) as Rgb);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** The WCAG contrast ratio of two colours. */
const contrast = (first: string, second: string): number => {
  const [lighter, darker] = [luminance(first), luminance(second)].toSorted((x, y) => y - x) as [
    number,
    number,
  ];
  return (lighter + 0.05) / (darker + 0.05);
};

const { colors } = theme;

/** Where a row of the list can sit: at rest, under the pointer, selected. */
const rowSurfaces = {
  background: colors.background,
  surfaceHover: colors.surfaceHover,
  surfaceSelected: colors.surfaceSelected,
};
const groupHeaders = {
  surfaceGroupHeader: colors.surfaceGroupHeader,
  surfaceGroupHeaderHover: colors.surfaceGroupHeaderHover,
};

/** Each text colour of the panel, with every surface it is drawn on. */
const text: Record<string, { color: string; on: Record<string, string> }> = {
  accentLight: {
    color: colors.accentLight,
    on: { accentBg: colors.accentBg, accentBgHover: colors.accentBgHover },
  },
  error: {
    color: colors.error,
    on: { ...rowSurfaces, errorBg: colors.errorBg, errorBgHover: colors.errorBgHover },
  },
  "gqlMutation.color": { color: colors.gqlMutation.color, on: { bg: colors.gqlMutation.bg } },
  "gqlQuery.color": { color: colors.gqlQuery.color, on: { bg: colors.gqlQuery.bg } },
  graphql: { color: colors.graphql, on: { graphqlBg: colors.graphqlBg } },
  // The JSON editor draws its text over a layer axe cannot see through, so only this test
  // measures these.
  "json.key": { color: colors.json.key, on: { surface: colors.surface } },
  "json.literal": { color: colors.json.literal, on: { surface: colors.surface } },
  "json.number": { color: colors.json.number, on: { surface: colors.surface } },
  "json.punctuation": { color: colors.json.punctuation, on: { surface: colors.surface } },
  "json.string": { color: colors.json.string, on: { surface: colors.surface } },
  "methodDelete.color": { color: colors.methodDelete.color, on: { bg: colors.methodDelete.bg } },
  "methodGet.color": { color: colors.methodGet.color, on: { bg: colors.methodGet.bg } },
  "methodPatch.color": { color: colors.methodPatch.color, on: { bg: colors.methodPatch.bg } },
  "methodPost.color": { color: colors.methodPost.color, on: { bg: colors.methodPost.bg } },
  "methodPut.color": { color: colors.methodPut.color, on: { bg: colors.methodPut.bg } },
  rest: { color: colors.rest, on: { background: colors.background, restBg: colors.restBg } },
  textDimmed: { color: colors.textDimmed, on: { background: colors.background, ...groupHeaders } },
  textLabel: { color: colors.textLabel, on: { border: colors.border } },
  textMuted: { color: colors.textMuted, on: rowSurfaces },
  textPrimary: { color: colors.textPrimary, on: { ...rowSurfaces, surface: colors.surface } },
  textSecondary: {
    color: colors.textSecondary,
    on: { ...rowSurfaces, ...groupHeaders, surface: colors.surface },
  },
  white: {
    color: colors.white,
    on: { accent: colors.accent, accentHover: colors.accentHover, info: colors.info },
  },
};

/**
 * What marks a control out without being text, with every surface it is drawn on: axe has
 * no rule for these.
 */
const shapes: Record<string, { color: string; on: Record<string, string> }> = {
  // The outline of a field that holds something not served.
  error: {
    color: colors.error,
    on: { background: colors.background, surface: colors.surface },
  },
  borderField: {
    color: colors.borderField,
    on: { background: colors.background, surface: colors.surface },
  },
  toggleOff: { color: colors.toggleOff, on: { ...rowSurfaces, white: colors.white } },
  toggleOffHover: { color: colors.toggleOffHover, on: { ...rowSurfaces, white: colors.white } },
};

const pairsOf = (colours: typeof text) =>
  Object.entries(colours).flatMap(([name, { color, on }]) =>
    Object.entries(on).map(([surface, background]) => ({ background, color, name, surface }))
  );

describe("theme contrast", () => {
  it("reads a colour the way a browser paints it", () => {
    expect(contrast("oklch(100% 0 0)", "oklch(0% 0 0)")).toBeCloseTo(21, 5);
    // #6366f1 on white
    expect(contrast("oklch(58.5% 0.204 277.1)", "oklch(100% 0 0)")).toBeCloseTo(4.47, 2);
    expect(contrast("#6366f1", "#ffffff")).toBeCloseTo(4.47, 2);
    // #3a3a5a lightened to #474463, under #a78bfa
    expect(
      contrast(
        "oklch(70.9% 0.159 293.5)",
        "color-mix(in oklch, oklch(36.3% 0.055 283.3) 93.5%, oklch(100% 0 0))"
      )
    ).toBeCloseTo(3.39, 2);
  });

  it.each(pairsOf(text))("$name on $surface has 4.5:1 for text", ({ background, color }) => {
    expect(contrast(color, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(pairsOf(shapes))("$name on $surface has 3:1 for a shape", ({ background, color }) => {
    expect(contrast(color, background)).toBeGreaterThanOrEqual(3);
  });

  it.each(Object.entries(rowSurfaces))("the focus ring on %s has 3:1", (_name, surface) => {
    expect(contrast(colors.accent, surface)).toBeGreaterThanOrEqual(3);
  });
});
