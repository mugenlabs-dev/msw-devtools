import { panelMockUrl } from "#/msw/panel-mocks";
import { theme } from "#/plugin/theme";
import type { HandlerVariant, MockOperationDescriptor } from "#/registry/types";
import { overridesFor, resolveActiveVariant } from "#/registry/types";
import { isServedStatus, MAX_STATUS_CODE, MIN_STATUS_CODE } from "#/store/store";
import type { OperationMockConfig, WorkerStatus } from "#/store/types";

import type { FilterOption, OverrideMark, SortOption } from "./types";

export const getOperationTypeBadge = (descriptor: MockOperationDescriptor): string => {
  if (descriptor.type === "graphql") {
    return descriptor.operationType;
  }
  return descriptor.method.toUpperCase();
};

export const getStatusDotColor = (
  isEnabled: boolean,
  isErrorVariant: boolean | undefined
): string => {
  if (!isEnabled) {
    return theme.colors.textSecondary;
  }
  if (isErrorVariant === true) {
    return theme.colors.error;
  }
  return theme.colors.success;
};

export const statusConfig: Record<WorkerStatus, { color: string; label: string }> = {
  active: { color: theme.colors.success, label: "MSW Active" },
  error: { color: theme.colors.error, label: "MSW Error" },
  idle: { color: theme.colors.textSecondary, label: "MSW Idle" },
  starting: { color: theme.colors.warning, label: "Starting..." },
};

/** Group descriptors by their group key into a Map. */
const groupDescriptorsByKey = (
  descriptors: MockOperationDescriptor[]
): Map<string | null, MockOperationDescriptor[]> => {
  const groupMap = new Map<string | null, MockOperationDescriptor[]>();
  for (const d of descriptors) {
    const key = d.group ?? null;
    if (!groupMap.has(key)) {
      groupMap.set(key, []);
    }
    groupMap.get(key)?.push(d);
  }
  return groupMap;
};

/** Convert a grouped map into an ordered array with ungrouped items first. */
const mapToOrderedGroups = (
  groupMap: Map<string | null, MockOperationDescriptor[]>
): { items: MockOperationDescriptor[]; name: string | null }[] => {
  const result: { items: MockOperationDescriptor[]; name: string | null }[] = [];
  const ungrouped = groupMap.get(null);
  if (ungrouped) {
    result.push({ items: ungrouped, name: null });
  }
  for (const [key, items] of groupMap) {
    if (key !== null) {
      result.push({ items, name: key });
    }
  }
  return result;
};

/** Build groups array from descriptors, with ungrouped items first. */
export const buildGroups = (
  descriptors: MockOperationDescriptor[]
): { items: MockOperationDescriptor[]; name: string | null }[] =>
  mapToOrderedGroups(groupDescriptorsByKey(descriptors));

/** What to type in place of a status that is not served. */
export const STATUS_RANGE_HINT = `use ${MIN_STATUS_CODE} to ${MAX_STATUS_CODE}`;

/**
 * What the panel has changed on a mock, for its row. `variant` is the one that
 * answers now: a status, headers or a body written for another variant are not
 * served and not listed. While an error is forced, the status override is not
 * served and not listed. A status override the handler does not serve is marked
 * as an error, so the row does not read as answering with it.
 */
export const getOverrideMarks = (
  saved: OperationMockConfig,
  variant: HandlerVariant | undefined
): OverrideMark[] => {
  const config = overridesFor(saved, variant);
  const marks: OverrideMark[] = [];
  if (config.errorOverride === "networkError") {
    marks.push({ label: "network error", title: "Answers with a network error", tone: "error" });
  } else if (config.errorOverride !== null) {
    const code = String(config.errorOverride);
    marks.push({ label: code, title: `Answers with error ${code}`, tone: "error" });
  } else if (config.statusCode !== null) {
    const code = String(config.statusCode);
    marks.push(
      isServedStatus(config.statusCode)
        ? { label: code, title: `Status set to ${code}`, tone: "changed" }
        : {
            label: `${code}?`,
            title: `Status ${code} is not served: ${STATUS_RANGE_HINT}`,
            tone: "error",
          }
    );
  }
  if (config.delay > 0) {
    marks.push({
      label: `${config.delay} ms`,
      title: `Delayed ${config.delay} ms`,
      tone: "changed",
    });
  }
  const body = config.customJsonOverride;
  if (body !== null && body !== "") {
    marks.push({ label: "body", title: "Body edited", tone: "changed" });
  }
  if (config.customHeaders !== null) {
    marks.push({ label: "headers", title: "Headers edited", tone: "changed" });
  }
  return marks;
};

/** Whether the panel has changed anything a reset would put back. */
export const hasOverrides = (
  config: OperationMockConfig,
  variant: HandlerVariant | undefined
): boolean => getOverrideMarks(config, variant).length > 0;

const isEdited = (
  descriptor: MockOperationDescriptor,
  operations: Record<string, OperationMockConfig>
): boolean => {
  const config = operations[descriptor.operationName];
  return (
    config !== undefined &&
    hasOverrides(config, resolveActiveVariant(descriptor, config.activeVariantId))
  );
};

/** Whether a mock's name, or the path of a REST mock, has the typed text in it. Case is ignored. */
export const matchesSearch = (descriptor: MockOperationDescriptor, search: string): boolean => {
  const text = search.trim().toLowerCase();
  if (text === "") {
    return true;
  }
  if (descriptor.operationName.toLowerCase().includes(text)) {
    return true;
  }
  if (descriptor.type !== "rest") {
    return false;
  }
  const path = panelMockUrl(descriptor.operationName) ?? String(descriptor.path);
  return path.toLowerCase().includes(text);
};

/** Apply a filter option to descriptors. */
const applyFilter = (
  descriptors: MockOperationDescriptor[],
  operations: Record<string, OperationMockConfig>,
  seenOperations: Set<string>,
  filter: FilterOption
): MockOperationDescriptor[] => {
  if (filter === "live") {
    return descriptors.filter((d) => seenOperations.has(d.operationName));
  }
  if (filter === "enabled") {
    return descriptors.filter((d) => operations[d.operationName]?.enabled);
  }
  if (filter === "edited") {
    return descriptors.filter((d) => isEdited(d, operations));
  }
  if (filter === "rest") {
    return descriptors.filter((d) => d.type === "rest");
  }
  if (filter === "graphql") {
    return descriptors.filter((d) => d.type === "graphql");
  }
  return descriptors;
};

const FILTER_OPTIONS: readonly FilterOption[] = [
  "all",
  "live",
  "enabled",
  "edited",
  "rest",
  "graphql",
];

/** How many of the mocks each filter lets through. */
export const countByFilter = (
  descriptors: MockOperationDescriptor[],
  operations: Record<string, OperationMockConfig>,
  seenOperations: Set<string>
): Record<FilterOption, number> =>
  Object.fromEntries(
    FILTER_OPTIONS.map((filter) => [
      filter,
      applyFilter(descriptors, operations, seenOperations, filter).length,
    ])
  ) as Record<FilterOption, number>;

/** Apply a sort option to descriptors. */
const applySort = (
  list: MockOperationDescriptor[],
  sort: SortOption
): MockOperationDescriptor[] => {
  if (sort === "a-z") {
    return [...list].toSorted((a, b) => a.operationName.localeCompare(b.operationName));
  }
  if (sort === "z-a") {
    return [...list].toSorted((a, b) => b.operationName.localeCompare(a.operationName));
  }
  return list;
};

/** Apply the filter, the typed text and the sort to the descriptors list. */
export const filterAndSortDescriptors = (
  descriptors: MockOperationDescriptor[],
  operations: Record<string, OperationMockConfig>,
  seenOperations: Set<string>,
  filter: FilterOption,
  sort: SortOption,
  search = ""
): MockOperationDescriptor[] =>
  applySort(
    applyFilter(descriptors, operations, seenOperations, filter).filter((d) =>
      matchesSearch(d, search)
    ),
    sort
  );
