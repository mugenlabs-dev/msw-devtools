import type { TanStackDevtoolsReactPlugin } from "@tanstack/react-devtools";
import { MswDevToolsPlugin } from "./msw-dev-tools-plugin";
import type { ThemeName } from "./theme";

export interface MswDevToolsPluginOptions {
  /** Whether to open the devtools panel by default. Default: true */
  defaultOpen?: boolean;
  /** Plugin display name. Default: 'MSW Mocks' */
  name?: string;
}

/**
 * The theme TanStack Devtools hands a plugin when it draws it: the name itself
 * (0.9), or an object that holds it (0.10). Dark when it hands neither.
 */
export const readShellTheme = (shell: unknown): ThemeName => {
  const name =
    typeof shell === "object" && shell !== null ? (shell as { theme?: unknown }).theme : shell;
  return name === "light" ? "light" : "dark";
};

/**
 * Creates a TanStack DevTools plugin config object for MSW DevTools.
 *
 * The panel is drawn in the theme of TanStack Devtools, light or dark, and
 * changes with it.
 *
 * Usage:
 * ```tsx
 * import { TanStackDevtools } from '@tanstack/react-devtools'
 * import { createMswDevToolsPlugin } from '@mugenlabs/msw-devtools'
 *
 * <TanStackDevtools plugins={[createMswDevToolsPlugin()]} />
 * ```
 */
export const createMswDevToolsPlugin = (
  options?: MswDevToolsPluginOptions
): TanStackDevtoolsReactPlugin => ({
  defaultOpen: options?.defaultOpen ?? true,
  id: "@mugenlabs/msw-devtools",
  name: options?.name ?? "MSW Mocks",
  render: (_element: HTMLElement, shell: unknown) => (
    <MswDevToolsPlugin theme={readShellTheme(shell)} />
  ),
});
