import type { ReactElement } from "react";

import { createMswDevToolsPlugin, readShellTheme } from "./create-msw-dev-tools-plugin";

describe("readShellTheme", () => {
  it("reads the name TanStack Devtools 0.9 hands a plugin", () => {
    expect(readShellTheme("light")).toBe("light");
    expect(readShellTheme("dark")).toBe("dark");
  });

  it("reads the object TanStack Devtools 0.10 hands a plugin", () => {
    expect(readShellTheme({ devtoolsOpen: true, theme: "light" })).toBe("light");
    expect(readShellTheme({ devtoolsOpen: false, theme: "dark" })).toBe("dark");
  });

  it("is dark when no theme is handed over, or one the panel does not have", () => {
    expect(readShellTheme(undefined)).toBe("dark");
    expect(readShellTheme(null)).toBe("dark");
    expect(readShellTheme({})).toBe("dark");
    expect(readShellTheme("system")).toBe("dark");
    expect(readShellTheme({ theme: "sepia" })).toBe("dark");
  });
});

describe("createMswDevToolsPlugin", () => {
  const themeDrawnFor = (shell: unknown): unknown => {
    const { render } = createMswDevToolsPlugin();
    if (typeof render !== "function") {
      throw new TypeError("The plugin is drawn by a function, so it can be handed the theme");
    }
    const draw = render as (
      element: HTMLElement,
      shell: unknown
    ) => ReactElement<{ theme: string }>;
    return draw(document.createElement("div"), shell).props.theme;
  };

  it("draws the panel in the theme TanStack Devtools hands it", () => {
    expect(themeDrawnFor("light")).toBe("light");
    expect(themeDrawnFor({ devtoolsOpen: true, theme: "light" })).toBe("light");
    expect(themeDrawnFor({ devtoolsOpen: true, theme: "dark" })).toBe("dark");
    expect(themeDrawnFor(undefined)).toBe("dark");
  });

  it("keeps its name, id and open state by default, and takes the options given", () => {
    expect(createMswDevToolsPlugin()).toMatchObject({
      defaultOpen: true,
      id: "@mugenlabs/msw-devtools",
      name: "MSW Mocks",
    });
    expect(createMswDevToolsPlugin({ defaultOpen: false, name: "Mocks" })).toMatchObject({
      defaultOpen: false,
      name: "Mocks",
    });
  });
});
