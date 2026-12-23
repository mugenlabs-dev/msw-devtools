import type { MockChangeType, MockUpdateEvent } from "#/adapter/types";
import { ALL_OPERATIONS } from "#/adapter/types";

import type { OperationMockConfig } from "./types";

type Operations = Record<string, OperationMockConfig>;

/** Each field of a mock's configuration, with the change it is announced as. */
const CHANGES: readonly [keyof OperationMockConfig, MockChangeType][] = [
  ["enabled", "toggle"],
  ["activeVariantId", "variant"],
  ["errorOverride", "error-override"],
  ["statusCode", "status-override"],
  ["statusCodeVariantId", "status-override"],
  ["customHeaders", "headers-override"],
  ["customHeadersVariantId", "headers-override"],
  ["customJsonOverride", "json-override"],
  ["customJsonOverrideVariantId", "json-override"],
  ["delay", "delay-override"],
];

/**
 * The first thing that differs between two configurations of a mock, if any.
 * A mock that comes while it is off leaves its request to the network, as one
 * with no configuration does, so the adapters are told nothing. A mock that
 * went is a switch: the tab that deleted it told its adapters, on or off.
 */
const changeBetween = (
  before: OperationMockConfig | undefined,
  after: OperationMockConfig | undefined
): MockChangeType | undefined => {
  if (!before) {
    return after?.enabled ? "toggle" : undefined;
  }
  if (!after) {
    return "toggle";
  }
  return CHANGES.find(([field]) => before[field] !== after[field])?.[1];
};

/** @internal — Whether two configurations of a mock hold the same settings. */
export const isSameConfig = (a: OperationMockConfig, b: OperationMockConfig): boolean =>
  CHANGES.every(([field]) => a[field] === b[field]);

/**
 * @internal: What to tell the adapters once the mocks were replaced as a whole,
 * as when another tab saved them: nothing when no mock was changed, the
 * change of the one mock that was, or one event for all of them. The adapters
 * refetch on every event, so several mocks are told as one. Not part of the public API.
 */
export const updatesBetween = (before: Operations, after: Operations): MockUpdateEvent[] => {
  const changed: MockUpdateEvent[] = [];
  for (const operationName of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const changeType = changeBetween(before[operationName], after[operationName]);
    if (changeType !== undefined) {
      changed.push({ changeType, operationName });
    }
  }
  if (changed.length < 2) {
    return changed;
  }
  let changeType: MockChangeType = changed[0]?.changeType ?? "toggle";
  if (changed.every((change) => change.changeType === "toggle")) {
    const switches = new Set(changed.map((change) => after[change.operationName]?.enabled));
    if (switches.size === 1) {
      changeType = switches.has(true) ? "enable-all" : "disable-all";
    }
  }
  return [{ changeType, operationName: ALL_OPERATIONS }];
};
