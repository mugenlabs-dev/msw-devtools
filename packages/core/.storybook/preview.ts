import type { Preview } from "@storybook/react";
import { createElement } from "react";
import { ensurePluginStyles } from "../src/plugin/plugin-styles";
import { palettes, themeVariables } from "../src/plugin/theme";

ensurePluginStyles();

const preview: Preview = {
  decorators: [
    // What the panel's root does for the panel: a story of one part has no root to do it.
    // The accessibility check repaints this in the light palette for its second pass.
    (Story) =>
      createElement(
        "div",
        { "data-msw-dt-theme": "dark", style: { ...themeVariables("dark"), display: "contents" } },
        createElement(Story)
      ),
  ],
  parameters: {
    backgrounds: {
      default: "dark",
      values: [
        { name: "dark", value: palettes.dark.background },
        { name: "light", value: palettes.light.background },
      ],
    },
    layout: "fullscreen",
  },
};

export default preview;
