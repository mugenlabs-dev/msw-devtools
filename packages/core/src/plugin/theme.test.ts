import type { Palette } from "./theme";
import { palettes, theme, themeVariables } from "./theme";

type Rgb = [number, number, number];

/** A `#rrggbb` colour as linear light. */
const hexToLinear = (token: string): Rgb => {
  if (!/^#[\da-f]{6}$/u.test(token)) {
    throw new Error(`Not a #rrggbb colour: ${token}`);
  }
  return [1, 3, 5].map((start) => {
    const byte = Number.parseInt(token.slice(start, start + 2), 16) / 255;
    return byte <= 0.040_45 ? byte / 12.92 : ((byte + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
};

const luminance = (token: string): number => {
  const [red, green, blue] = hexToLinear(token);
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

type Pairs = Record<string, { color: string; on: Record<string, string> }>;

/** Where a row of the list can sit: at rest, under the pointer, selected. */
const rowSurfacesOf = (colors: Palette) => ({
  background: colors.background,
  surfaceHover: colors.surfaceHover,
  surfaceSelected: colors.surfaceSelected,
});

/** The bar that heads a section or a group, at rest and under the pointer. */
const barsOf = (colors: Palette) => ({
  surfaceBar: colors.surfaceBar,
  surfaceBarHover: colors.surfaceBarHover,
});

/** A button, at rest and under the pointer. */
const controlsOf = (colors: Palette) => ({
  control: colors.control,
  controlHover: colors.controlHover,
});

/** Each text colour of the panel, with every surface it is drawn on. */
const textOf = (colors: Palette): Pairs => {
  const rowSurfaces = rowSurfacesOf(colors);
  const bars = barsOf(colors);
  const controls = controlsOf(colors);
  const everySurface = {
    ...rowSurfaces,
    ...bars,
    ...controls,
    surface: colors.surface,
    surfaceRaised: colors.surfaceRaised,
  };
  const tones = Object.fromEntries(
    Object.entries(colors.tone).flatMap(([name, tone]) => [
      [`tone.${name}.color`, { color: tone.color, on: { bg: tone.bg } }],
      // A selected filter swaps the two: the panel's colour on the tone's.
      [`background on tone.${name}`, { color: colors.background, on: { color: tone.color } }],
    ])
  );

  return {
    borderActive: { color: colors.borderActive, on: { background: colors.background } },
    error: {
      color: colors.error,
      on: {
        ...rowSurfaces,
        ...controls,
        errorBg: colors.errorBg,
        errorBgHover: colors.errorBgHover,
        surfaceBar: colors.surfaceBar,
      },
    },
    // The JSON editor draws its text over a layer axe cannot see through, so only this test
    // measures these.
    "json.key": { color: colors.json.key, on: { surface: colors.surface } },
    "json.literal": { color: colors.json.literal, on: { surface: colors.surface } },
    "json.number": { color: colors.json.number, on: { surface: colors.surface } },
    "json.punctuation": { color: colors.json.punctuation, on: { surface: colors.surface } },
    "json.string": { color: colors.json.string, on: { surface: colors.surface } },
    pink: { color: colors.pink, on: controls },
    success: { color: colors.success, on: { background: colors.background } },
    textPrimary: { color: colors.textPrimary, on: everySurface },
    textSecondary: { color: colors.textSecondary, on: everySurface },
    ...tones,
    warning: {
      color: colors.warning,
      on: { ...rowSurfaces, ...controls, surface: colors.surface, surfaceBar: colors.surfaceBar },
    },
    white: {
      color: colors.white,
      on: { accentSolid: colors.accentSolid, accentSolidHover: colors.accentSolidHover },
    },
    // "DevTools" is written in a gradient, which axe does not measure: both ends are.
    wordmarkFrom: { color: colors.wordmarkFrom, on: { background: colors.background } },
    wordmarkTo: { color: colors.wordmarkTo, on: { background: colors.background } },
  };
};

/**
 * What marks a control out without being text, with every surface it is drawn on: axe has
 * no rule for these.
 */
const shapesOf = (colors: Palette): Pairs => {
  const rowSurfaces = rowSurfacesOf(colors);
  const field = { background: colors.background, surface: colors.surface };

  return {
    // The outline of a field the panel has changed.
    borderActive: { color: colors.borderActive, on: field },
    borderField: { color: colors.borderField, on: field },
    // The outline of a field that holds something not served.
    error: { color: colors.error, on: field },
    toggleOff: { color: colors.toggleOff, on: { ...rowSurfaces, white: colors.white } },
    toggleOffHover: { color: colors.toggleOffHover, on: { ...rowSurfaces, white: colors.white } },
    toggleOn: { color: colors.toggleOn, on: rowSurfaces },
    toggleOnHover: { color: colors.toggleOnHover, on: rowSurfaces },
    // The outline of the editor when its JSON does not match the schema.
    warning: { color: colors.warning, on: field },
  };
};

const pairsOf = (colours: Pairs) =>
  Object.entries(colours).flatMap(([name, { color, on }]) =>
    Object.entries(on).map(([surface, background]) => ({ background, color, name, surface }))
  );

describe("theme contrast", () => {
  it("reads a colour the way a browser paints it", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#6366f1", "#ffffff")).toBeCloseTo(4.47, 2);
  });

  describe.each(Object.entries(palettes))("the %s palette", (_name, colors) => {
    it.each(pairsOf(textOf(colors)))(
      "$name on $surface has 4.5:1 for text",
      ({ background, color }) => {
        expect(contrast(color, background)).toBeGreaterThanOrEqual(4.5);
      }
    );

    it.each(pairsOf(shapesOf(colors)))(
      "$name on $surface has 3:1 for a shape",
      ({ background, color }) => {
        expect(contrast(color, background)).toBeGreaterThanOrEqual(3);
      }
    );

    it.each(Object.entries(rowSurfacesOf(colors)))(
      "the focus ring on %s has 3:1",
      (_surface, surface) => {
        expect(contrast(colors.accent, surface)).toBeGreaterThanOrEqual(3);
      }
    );
  });
});

describe("theme variables", () => {
  it("gives every colour the panel reads a value, in both palettes", () => {
    const read = JSON.stringify(theme.colors).match(/--msw-dt-[\w-]+/gu) ?? [];

    expect(read.length).toBeGreaterThan(0);
    for (const name of ["dark", "light"] as const) {
      const declared = themeVariables(name) as Record<string, string>;
      expect(read.filter((variable) => declared[variable] === undefined)).toStrictEqual([]);
    }
  });
});
