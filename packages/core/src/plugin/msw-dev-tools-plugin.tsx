import { useCallback, useEffect, useState } from "react";

import { startWorker } from "#/msw/worker-manager";
import { ChevronDown } from "./icons";
import { OperationDetail } from "./operation-detail";
import { OperationList } from "./operation-list";
import type { ListTab } from "./operation-list/types";
import { ensurePluginStyles } from "./plugin-styles";
import { SaveFailedNotice } from "./save-failed-notice";
import type { ThemeName } from "./theme";
import { focusableInputStyle, theme, themeVariables } from "./theme";
import { UnmockedDetail } from "./unmocked";
import { useIsNarrow } from "./use-is-narrow";

export interface MswDevToolsPluginProps {
  /**
   * The palette the panel is drawn in. `createMswDevToolsPlugin` passes the
   * theme of TanStack Devtools. Default: 'dark'
   */
  theme?: "dark" | "light";
}

/**
 * The panel as a React component, for rendering it without
 * `createMswDevToolsPlugin`. It starts the worker when it mounts.
 */
export const MswDevToolsPlugin = ({ theme: themeName = "dark" }: MswDevToolsPluginProps) => {
  const palette: ThemeName = themeName === "light" ? "light" : "dark";

  const [selectedOperation, setSelectedOperation] = useState<string | null>(null);
  const [selectedUnmocked, setSelectedUnmocked] = useState<string | null>(null);
  const [tab, setTab] = useState<ListTab>("mocks");

  // A request that was just mocked is a mock now: show it among the mocks.
  const showNewMock = useCallback((operationName: string) => {
    setSelectedOperation(operationName);
    setTab("mocks");
  }, []);

  const clearSelectedOperation = useCallback(() => {
    setSelectedOperation(null);
    setIsDetailOpen(false);
  }, []);

  // In a narrow panel the list and the detail take turns.
  const { isNarrow, ref } = useIsNarrow<HTMLDivElement>();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const selectOperation = useCallback((operationName: string) => {
    setSelectedOperation(operationName);
    setIsDetailOpen(true);
  }, []);
  const selectUnmocked = useCallback((key: string) => {
    setSelectedUnmocked(key);
    setIsDetailOpen(true);
  }, []);
  const backToList = useCallback(() => {
    setIsDetailOpen(false);
  }, []);
  const isListShown = !(isNarrow && isDetailOpen);
  const isDetailShown = !isNarrow || isDetailOpen;

  useEffect(() => {
    ensurePluginStyles();
    startWorker().catch(() => {
      // Error is already captured in the store as workerStatus: "error"
    });
  }, []);

  const detail =
    tab === "mocks" ? (
      <OperationDetail onDeleted={clearSelectedOperation} operationName={selectedOperation} />
    ) : (
      <UnmockedDetail onMocked={showNewMock} requestKey={selectedUnmocked} />
    );

  return (
    <div
      data-msw-dt-theme={palette}
      data-testid="msw-devtools-panel"
      ref={ref}
      style={{
        ...themeVariables(palette),
        background: theme.colors.background,
        // Draws the native parts of a field (a select's list, a number's arrows) to match.
        colorScheme: palette,
        color: theme.colors.textPrimary,
        display: "flex",
        flexDirection: "column",
        fontFamily: theme.fontFamily.sans,
        fontSize: theme.fontSize.base,
        height: "100%",
        overflow: "clip",
      }}
    >
      <SaveFailedNotice />
      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: isNarrow ? "column" : "row",
          minHeight: 0,
        }}
      >
        {isListShown ? (
          <OperationList
            isFullWidth={isNarrow}
            onSelectOperation={selectOperation}
            onSelectUnmocked={selectUnmocked}
            onTabChange={setTab}
            selectedOperation={selectedOperation}
            selectedUnmocked={selectedUnmocked}
            tab={tab}
          />
        ) : (
          <button
            data-msw-dt-input=""
            data-testid="back-to-list"
            onClick={backToList}
            style={{
              alignItems: "center",
              background: theme.colors.surfaceBar,
              border: "none",
              borderBottom: `1px solid ${theme.colors.border}`,
              color: theme.colors.textPrimary,
              cursor: "pointer",
              display: "flex",
              flexShrink: 0,
              fontSize: theme.fontSize.base,
              gap: theme.spacing.sm,
              ...focusableInputStyle,
              padding: `${theme.spacing.md} ${theme.spacing.xl}`,
              textAlign: "left",
            }}
            type="button"
          >
            <span style={{ display: "inline-flex", transform: "rotate(90deg)" }}>
              <ChevronDown color={theme.colors.textSecondary} size={12} />
            </span>
            {tab === "mocks" ? "Mocks" : "Unmocked"}
          </button>
        )}
        {isDetailShown ? detail : null}
      </div>
    </div>
  );
};
