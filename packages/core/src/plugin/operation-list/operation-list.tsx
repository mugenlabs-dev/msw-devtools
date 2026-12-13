import { useMemo } from "react";
import { theme } from "#/plugin/theme";
import { UnmockedList } from "#/plugin/unmocked";
import { ControlsBar } from "./controls-bar";
import { FilterSortBar } from "./filter-sort-bar";
import { GroupedOperationList } from "./grouped-operation-list";
import {
  useBulkActions,
  useListStoreSelectors,
  useOperationListState,
  useRegistryDescriptors,
} from "./hooks";
import { ListTabs, listPanelId, listTabId } from "./list-tabs";
import type { OperationListProps } from "./types";
import { filterAndSortDescriptors, statusConfig } from "./utils";
import { WorkerStatusBar } from "./worker-status-bar";

export const OperationList = ({
  onSelectOperation,
  onSelectUnmocked,
  onTabChange,
  selectedOperation,
  selectedUnmocked,
  tab,
}: OperationListProps) => {
  const descriptors = useRegistryDescriptors();
  const store = useListStoreSelectors();
  const listState = useOperationListState();
  const { handleEnableAll, handleDisableAll } = useBulkActions();

  const filteredDescriptors = useMemo(
    () =>
      filterAndSortDescriptors(
        descriptors,
        store.operations,
        store.seenOperations,
        listState.filter,
        listState.sort
      ),
    [descriptors, store.operations, store.seenOperations, listState.filter, listState.sort]
  );

  // Count registered operations only: the store also keeps saved configs for
  // mocks that have not been registered yet.
  const enabledCount = useMemo(
    () =>
      descriptors.reduce(
        (count, d) => count + (store.operations[d.operationName]?.enabled ? 1 : 0),
        0
      ),
    [descriptors, store.operations]
  );
  const status = statusConfig[store.workerStatus];

  return (
    <div
      style={{
        borderRight: `1px solid ${theme.colors.border}`,
        display: "flex",
        flexDirection: "column",
        minWidth: "280px",
        overflow: "clip",
        width: "280px",
      }}
    >
      <WorkerStatusBar
        clearSeenOperations={store.clearSeenOperations}
        seenOperations={store.seenOperations}
        status={status}
        workerStatus={store.workerStatus}
      />

      <ListTabs
        mockCount={descriptors.length}
        onTabChange={onTabChange}
        tab={tab}
        unmockedCount={store.unmockedRequests.size}
      />

      <div
        aria-labelledby={listTabId(tab)}
        id={listPanelId(tab)}
        role="tabpanel"
        style={{ display: "flex", flex: 1, flexDirection: "column", minHeight: 0 }}
      >
        {tab === "mocks" ? (
          <>
            <ControlsBar
              descriptorCount={descriptors.length}
              enabledCount={enabledCount}
              onDisableAll={handleDisableAll}
              onEnableAll={handleEnableAll}
            />

            <FilterSortBar
              filter={listState.filter}
              isGrouped={listState.isGrouped}
              onFilterChange={listState.handleFilterChange}
              onGroupToggle={listState.handleGroupToggle}
              onSortChange={listState.handleSortChange}
              sort={listState.sort}
            />

            <GroupedOperationList
              descriptors={filteredDescriptors}
              grouped={listState.isGrouped}
              onSelectOperation={onSelectOperation}
              operations={store.operations}
              seenOperations={store.seenOperations}
              selectedOperation={selectedOperation}
              setEnabled={store.setEnabled}
            />
          </>
        ) : (
          <UnmockedList
            onClear={store.clearUnmockedRequests}
            onSelect={onSelectUnmocked}
            requests={store.unmockedRequests}
            selectedKey={selectedUnmocked}
          />
        )}
      </div>
    </div>
  );
};
