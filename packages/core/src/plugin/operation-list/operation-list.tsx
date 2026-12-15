import { useMemo } from "react";
import { focusableInputStyle, theme } from "#/plugin/theme";
import { UnmockedList } from "#/plugin/unmocked";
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
import { countEdited, filterAndSortDescriptors, statusConfig } from "./utils";
import { WorkerStatusBar } from "./worker-status-bar";

const LIST_WIDTH = "280px";

/** Shown in place of the rows, so an empty list says why it is empty. */
const EmptyList = ({ hasMocks, onShowAll }: { hasMocks: boolean; onShowAll: () => void }) => (
  <div
    data-testid="empty-list"
    style={{
      alignItems: "center",
      color: theme.colors.textSecondary,
      display: "flex",
      flexDirection: "column",
      fontSize: theme.fontSize.md,
      gap: theme.spacing.lg,
      padding: `${theme.spacing.xl} ${theme.spacing.xl}`,
      textAlign: "center",
    }}
  >
    {hasMocks ? "No mock matches." : "No mocks are registered yet."}
    {hasMocks ? (
      <button
        data-msw-dt-input=""
        onClick={onShowAll}
        style={{
          background: "transparent",
          border: `1px solid ${theme.colors.borderInput}`,
          borderRadius: theme.radius.md,
          color: theme.colors.textPrimary,
          cursor: "pointer",
          fontSize: theme.fontSize.md,
          ...focusableInputStyle,
          padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
        }}
        type="button"
      >
        Show all
      </button>
    ) : null}
  </div>
);

export const OperationList = ({
  isFullWidth = false,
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
        listState.sort,
        listState.search
      ),
    [
      descriptors,
      store.operations,
      store.seenOperations,
      listState.filter,
      listState.sort,
      listState.search,
    ]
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
  const editedCount = useMemo(
    () => countEdited(descriptors, store.operations),
    [descriptors, store.operations]
  );
  const status = statusConfig[store.workerStatus];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        // Alone in a narrow panel the list takes all of it.
        ...(isFullWidth
          ? { flex: 1 }
          : {
              borderRight: `1px solid ${theme.colors.border}`,
              minWidth: LIST_WIDTH,
              width: LIST_WIDTH,
            }),
        overflow: "clip",
      }}
    >
      <WorkerStatusBar
        descriptorCount={descriptors.length}
        enabledCount={enabledCount}
        onDisableAll={handleDisableAll}
        onEnableAll={handleEnableAll}
        status={status}
        workerError={store.workerError}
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
            <FilterSortBar
              editedCount={editedCount}
              filter={listState.filter}
              isGrouped={listState.isGrouped}
              onFilterChange={listState.handleFilterChange}
              onGroupToggle={listState.handleGroupToggle}
              onSearchChange={listState.handleSearchChange}
              onSortChange={listState.handleSortChange}
              search={listState.search}
              sort={listState.sort}
            />

            {filteredDescriptors.length === 0 ? (
              <EmptyList hasMocks={descriptors.length > 0} onShowAll={listState.handleShowAll} />
            ) : (
              <GroupedOperationList
                descriptors={filteredDescriptors}
                grouped={listState.isGrouped}
                onSelectOperation={onSelectOperation}
                operations={store.operations}
                seenOperations={store.seenOperations}
                selectedOperation={selectedOperation}
                setEnabled={store.setEnabled}
              />
            )}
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
