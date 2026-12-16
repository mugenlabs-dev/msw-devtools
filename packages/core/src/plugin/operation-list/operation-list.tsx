import { useMemo } from "react";
import { buttonStyle, focusableInputStyle, theme } from "#/plugin/theme";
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
import { countByFilter, filterAndSortDescriptors, statusConfig } from "./utils";
import { WorkerStatusBar } from "./worker-status-bar";

const LIST_WIDTH = "280px";

/** The panel's name, written the way TanStack's own devtools write theirs. */
const Wordmark = () => (
  <div style={{ flexShrink: 0, fontWeight: 700, lineHeight: 1, userSelect: "none" }}>
    <div style={{ color: theme.colors.textPrimary, fontSize: theme.fontSize.xl }}>MSW</div>
    <div
      style={{
        backgroundClip: "text",
        backgroundImage: `linear-gradient(to right, ${theme.colors.wordmarkFrom}, ${theme.colors.wordmarkTo})`,
        // Kept under the gradient for whatever does not paint it.
        color: theme.colors.wordmarkFrom,
        fontSize: theme.fontSize.md,
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
      }}
    >
      DevTools
    </div>
  </div>
);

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
          ...buttonStyle(false),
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

  // Counts registered operations only: the store also keeps saved configs for
  // mocks that have not been registered yet.
  const counts = useMemo(
    () => countByFilter(descriptors, store.operations, store.seenOperations),
    [descriptors, store.operations, store.seenOperations]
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
      <div
        style={{
          alignItems: "center",
          borderBottom: `1px solid ${theme.colors.border}`,
          display: "flex",
          flexShrink: 0,
          gap: theme.spacing.lg,
          justifyContent: "space-between",
          padding: `${theme.spacing.lg} ${theme.spacing.xl}`,
        }}
      >
        <Wordmark />
        <ListTabs
          mockCount={descriptors.length}
          onTabChange={onTabChange}
          tab={tab}
          unmockedCount={store.unmockedRequests.size}
        />
      </div>

      <WorkerStatusBar
        descriptorCount={descriptors.length}
        enabledCount={counts.enabled}
        onDisableAll={handleDisableAll}
        onEnableAll={handleEnableAll}
        status={status}
        workerError={store.workerError}
        workerStatus={store.workerStatus}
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
              counts={counts}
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
