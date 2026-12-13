import { useCallback, useEffect, useState } from "react";

import { startWorker } from "#/msw/worker-manager";

import { OperationDetail } from "./operation-detail";
import { OperationList } from "./operation-list";
import type { ListTab } from "./operation-list/types";
import { ensurePluginStyles } from "./plugin-styles";
import { theme } from "./theme";
import { UnmockedDetail } from "./unmocked";

export const MswDevToolsPlugin = () => {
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
  }, []);

  useEffect(() => {
    ensurePluginStyles();
    startWorker().catch(() => {
      // Error is already captured in the store as workerStatus: "error"
    });
  }, []);

  return (
    <div
      style={{
        background: theme.colors.background,
        color: theme.colors.textPrimary,
        display: "flex",
        fontFamily: theme.fontFamily.sans,
        height: "100%",
        overflow: "clip",
      }}
    >
      <OperationList
        onSelectOperation={setSelectedOperation}
        onSelectUnmocked={setSelectedUnmocked}
        onTabChange={setTab}
        selectedOperation={selectedOperation}
        selectedUnmocked={selectedUnmocked}
        tab={tab}
      />
      {tab === "mocks" ? (
        <OperationDetail onDeleted={clearSelectedOperation} operationName={selectedOperation} />
      ) : (
        <UnmockedDetail onMocked={showNewMock} requestKey={selectedUnmocked} />
      )}
    </div>
  );
};
