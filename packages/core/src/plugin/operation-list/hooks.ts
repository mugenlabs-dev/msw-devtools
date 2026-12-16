import { useCallback, useState, useSyncExternalStore } from "react";
import { dispatchMockUpdate } from "#/adapter/event-bus";
import { ALL_OPERATIONS } from "#/adapter/types";
import { mockRegistry } from "#/registry/registry";
import type { MockOperationDescriptor } from "#/registry/types";
import { useMockStore } from "#/store/store";
import type { FilterOption, SortOption } from "#/store/types";

const subscribeToRegistry = (cb: () => void) => mockRegistry.subscribe(cb);
const getRegistrySnapshot = () => mockRegistry.getAll();
const getRegistryServerSnapshot = () => [] as MockOperationDescriptor[];

export const useRegistryDescriptors = (): MockOperationDescriptor[] =>
  useSyncExternalStore(subscribeToRegistry, getRegistrySnapshot, getRegistryServerSnapshot);

export const useListStoreSelectors = () => ({
  clearUnmockedRequests: useMockStore((s) => s.clearUnmockedRequests),
  disableAll: useMockStore((s) => s.disableAll),
  enableAll: useMockStore((s) => s.enableAll),
  operations: useMockStore((s) => s.operations),
  seenOperations: useMockStore((s) => s.seenOperations),
  setEnabled: useMockStore((s) => s.setEnabled),
  unmockedRequests: useMockStore((s) => s.unmockedRequests),
  workerError: useMockStore((s) => s.workerError),
  workerStatus: useMockStore((s) => s.workerStatus),
});

export const useOperationListState = () => {
  const filter = useMockStore((s) => s.filter);
  const sort = useMockStore((s) => s.sort);
  const isGrouped = useMockStore((s) => s.isGrouped);
  const setFilter = useMockStore((s) => s.setFilter);
  const setSort = useMockStore((s) => s.setSort);
  const setIsGrouped = useMockStore((s) => s.setIsGrouped);
  // The typed text is not saved: a reload starts with the whole list.
  const [search, setSearch] = useState("");

  const handleSortChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      setSort(e.target.value as SortOption);
    },
    [setSort]
  );
  const handleGroupToggle = useCallback(() => {
    setIsGrouped(!isGrouped);
  }, [isGrouped, setIsGrouped]);

  const handleFilterChange = useCallback(
    (opt: FilterOption) => {
      setFilter(opt);
    },
    [setFilter]
  );

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  }, []);

  const handleShowAll = useCallback(() => {
    setFilter("all");
    setSearch("");
  }, [setFilter]);

  return {
    filter,
    handleFilterChange,
    handleGroupToggle,
    handleSearchChange,
    handleShowAll,
    handleSortChange,
    isGrouped,
    search,
    sort,
  };
};

const registeredNames = (): string[] =>
  mockRegistry.getAll().map((descriptor) => descriptor.operationName);

export const useBulkActions = () => {
  const enableAll = useMockStore((s) => s.enableAll);
  const disableAll = useMockStore((s) => s.disableAll);

  // The mocks the panel lists, which are the registered ones. What is saved for
  // a mock that is not registered here, as for a route that is not loaded, is
  // not on the list and is not switched.
  // One event for the whole registry: adapters refetch once instead of once
  // per operation, and per-operation listeners match via ALL_OPERATIONS.
  const handleEnableAll = useCallback(() => {
    enableAll(registeredNames());
    dispatchMockUpdate(ALL_OPERATIONS, "enable-all");
  }, [enableAll]);

  const handleDisableAll = useCallback(() => {
    disableAll(registeredNames());
    dispatchMockUpdate(ALL_OPERATIONS, "disable-all");
  }, [disableAll]);

  return { handleDisableAll, handleEnableAll };
};
