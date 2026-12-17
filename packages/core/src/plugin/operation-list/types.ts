import type { MockOperationDescriptor } from "#/registry/types";
import type { FilterOption, OperationMockConfig, SortOption, WorkerStatus } from "#/store/types";

export type { FilterOption, SortOption } from "#/store/types";

/** The two lists the panel's left column switches between. */
export type ListTab = "mocks" | "unmocked";

export interface OperationListProps {
  /** Set when the list is shown alone, in a narrow panel. */
  isFullWidth?: boolean;
  onSelectOperation: (operationName: string) => void;
  /** Called with the key of a request in the unmocked list. */
  onSelectUnmocked: (key: string) => void;
  onTabChange: (tab: ListTab) => void;
  selectedOperation: string | null;
  selectedUnmocked: string | null;
  tab: ListTab;
}

export interface ListTabsProps {
  mockCount: number;
  onTabChange: (tab: ListTab) => void;
  tab: ListTab;
  unmockedCount: number;
}

export interface OperationRowProps {
  descriptor: MockOperationDescriptor;
  isEnabled: boolean;
  isErrorVariant: boolean | undefined;
  isSeen: boolean;
  isSelected: boolean;
  /** What the panel has changed on the mock. */
  marks: readonly OverrideMark[];
  /** Stable across renders, so memoised rows only re-render when their own data changes. */
  onSelect: (operationName: string) => void;
  /** Called with the operation and its new enabled state. */
  onToggle: (operationName: string, enabled: boolean) => void;
  variantLabel: string | undefined;
}

/** Something the panel has changed on a mock, as a short label for its row. */
export interface OverrideMark {
  label: string;
  /** Said in full: a label can be only a number. */
  title: string;
  tone: "changed" | "error";
}

export interface GroupedOperationListProps {
  descriptors: MockOperationDescriptor[];
  grouped: boolean;
  onSelectOperation: (operationName: string) => void;
  operations: Record<string, OperationMockConfig>;
  seenOperations: Set<string>;
  selectedOperation: string | null;
  setEnabled: (operationName: string, enabled: boolean) => void;
}

export interface WorkerStatusBarProps {
  descriptorCount: number;
  enabledCount: number;
  onDisableAll: () => void;
  onEnableAll: () => void;
  status: { color: string; label: string };
  /** Why the worker did not start. */
  workerError: string | null;
  workerStatus: WorkerStatus;
}

export interface FilterButtonProps {
  /** How many mocks the filter lets through. Shown while the filter is the one in force. */
  count: number;
  isActive: boolean;
  label: string;
  onClick: () => void;
  /** The colours of what the filter is about: a filter looks like the badge it filters on. */
  tone: { bg: string; color: string };
}

export interface FilterSortBarProps {
  /** How many mocks each filter lets through, whatever is typed into "Find a mock". */
  counts: Record<FilterOption, number>;
  filter: FilterOption;
  isGrouped: boolean;
  onFilterChange: (opt: FilterOption) => void;
  onGroupToggle: () => void;
  onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSortChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  /** Text typed into "Find a mock". */
  search: string;
  sort: SortOption;
}
