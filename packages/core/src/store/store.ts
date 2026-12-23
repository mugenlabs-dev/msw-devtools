import { create } from "zustand";
import { devtools, type PersistStorage, persist } from "zustand/middleware";

import { dispatchMockUpdate } from "#/adapter/event-bus";

import { openPersistenceKey } from "./persistence-slot";
import { saveStatus } from "./save-status";
import type {
  CapturedResponse,
  ErrorOverride,
  FilterOption,
  MockStoreState,
  OperationMockConfig,
  PanelMock,
  SortOption,
} from "./types";
import { isSameConfig, updatesBetween } from "./updates-between";

export const defaultConfig: OperationMockConfig = {
  activeVariantId: "variant-0",
  customHeaders: null,
  customJsonOverride: null,
  delay: 0,
  enabled: false,
  errorOverride: null,
  statusCode: null,
};

/** The unmocked list keeps this many requests; the oldest make room for new ones. */
export const MAX_UNMOCKED_REQUESTS = 50;

/** Longest delay the panel accepts, so a typo cannot stall a request indefinitely. */
export const MAX_DELAY_MS = 60_000;

/** The `Response` constructor only accepts status codes in this range. */
export const MIN_STATUS_CODE = 200;
export const MAX_STATUS_CODE = 599;

/**
 * Whether a status override is one the handler serves. The status field can hold
 * any number, such as "4" on the way to "404": the others are left out of the answer.
 */
export const isServedStatus = (statusCode: number): boolean =>
  Number.isInteger(statusCode) && statusCode >= MIN_STATUS_CODE && statusCode <= MAX_STATUS_CODE;

const clampDelay = (delayMs: number): number =>
  Number.isFinite(delayMs) ? Math.min(Math.max(0, delayMs), MAX_DELAY_MS) : 0;

const FILTER_OPTIONS: readonly FilterOption[] = [
  "all",
  "live",
  "enabled",
  "edited",
  "rest",
  "graphql",
];
const SORT_OPTIONS: readonly SortOption[] = ["default", "a-z", "z-a"];
const ERROR_OVERRIDES: readonly ErrorOverride[] = [401, 404, 429, 500, "networkError", null];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isOneOf = <T>(options: readonly T[], value: unknown): value is T =>
  options.includes(value as T);

/**
 * Coerce a persisted operation config into a valid {@link OperationMockConfig},
 * dropping fields with the wrong shape.
 */
const sanitizeOperationConfig = (value: unknown): OperationMockConfig => {
  if (!isRecord(value)) {
    return { ...defaultConfig };
  }
  return {
    // An id no variant has (the pre-variant "success" included) resolves to
    // the first variant when it is read, so it is kept as it was saved.
    activeVariantId:
      typeof value.activeVariantId === "string"
        ? value.activeVariantId
        : defaultConfig.activeVariantId,
    customHeaders: typeof value.customHeaders === "string" ? value.customHeaders : null,
    ...(typeof value.customHeadersVariantId === "string"
      ? { customHeadersVariantId: value.customHeadersVariantId }
      : {}),
    customJsonOverride:
      typeof value.customJsonOverride === "string" ? value.customJsonOverride : null,
    ...(typeof value.customJsonOverrideVariantId === "string"
      ? { customJsonOverrideVariantId: value.customJsonOverrideVariantId }
      : {}),
    delay: typeof value.delay === "number" ? clampDelay(value.delay) : defaultConfig.delay,
    enabled: typeof value.enabled === "boolean" ? value.enabled : defaultConfig.enabled,
    errorOverride: isOneOf(ERROR_OVERRIDES, value.errorOverride) ? value.errorOverride : null,
    statusCode: typeof value.statusCode === "number" ? value.statusCode : null,
    ...(typeof value.statusCodeVariantId === "string"
      ? { statusCodeVariantId: value.statusCodeVariantId }
      : {}),
  };
};

/** A persisted panel-made mock, or undefined when any of it has the wrong shape. */
const sanitizePanelMock = (value: unknown): PanelMock | undefined => {
  if (
    !isRecord(value) ||
    typeof value.body !== "string" ||
    typeof value.method !== "string" ||
    typeof value.status !== "number" ||
    typeof value.url !== "string"
  ) {
    return undefined;
  }
  const { graphql } = value;
  if (graphql === null || graphql === undefined) {
    return {
      body: value.body,
      graphql: null,
      method: value.method,
      status: value.status,
      url: value.url,
    };
  }
  if (
    !isRecord(graphql) ||
    typeof graphql.operationName !== "string" ||
    !(graphql.operationType === "query" || graphql.operationType === "mutation")
  ) {
    return undefined;
  }
  return {
    body: value.body,
    graphql: { operationName: graphql.operationName, operationType: graphql.operationType },
    method: value.method,
    status: value.status,
    url: value.url,
  };
};

export interface PersistedMockState {
  collapsedGroups: string[];
  filter: FilterOption;
  isGrouped: boolean;
  operations: Record<string, OperationMockConfig>;
  panelMocks: Record<string, PanelMock>;
  sort: SortOption;
}

/**
 * The saved configs, then this tab's configs for operations that are not
 * saved. Saved order first: two tabs that hold the same settings then write
 * the same text, and a tab does not save again what another tab just saved.
 */
const inSavedOrder = (
  saved: Record<string, OperationMockConfig>,
  own: Record<string, OperationMockConfig>
): Record<string, OperationMockConfig> => {
  const merged = { ...saved };
  for (const [name, config] of Object.entries(own)) {
    if (!Object.hasOwn(saved, name)) {
      merged[name] = config;
    }
  }
  return merged;
};

/**
 * @internal — Validate whatever came out of storage before it reaches the
 * store. Corrupt or hand-edited localStorage must never throw at import time,
 * because that would take down the host application. Not part of the public API.
 */
export const sanitizePersistedState = (
  persisted: unknown,
  fallback: PersistedMockState
): PersistedMockState => {
  if (!isRecord(persisted)) {
    return fallback;
  }
  const operations: Record<string, OperationMockConfig> = {};
  if (isRecord(persisted.operations)) {
    for (const [name, config] of Object.entries(persisted.operations)) {
      operations[name] = sanitizeOperationConfig(config);
    }
  }
  // What is saved is the whole set: a mock deleted in another tab is not in
  // it, and must not come back from this tab's copy.
  let { panelMocks } = fallback;
  if (isRecord(persisted.panelMocks)) {
    panelMocks = {};
    for (const [name, value] of Object.entries(persisted.panelMocks)) {
      const mock = sanitizePanelMock(value);
      if (mock) {
        panelMocks[name] = mock;
      }
    }
  }
  return {
    collapsedGroups: Array.isArray(persisted.collapsedGroups)
      ? persisted.collapsedGroups.filter((group): group is string => typeof group === "string")
      : fallback.collapsedGroups,
    filter: isOneOf(FILTER_OPTIONS, persisted.filter) ? persisted.filter : fallback.filter,
    isGrouped: typeof persisted.isGrouped === "boolean" ? persisted.isGrouped : fallback.isGrouped,
    operations: inSavedOrder(operations, fallback.operations),
    panelMocks,
    sort: isOneOf(SORT_OPTIONS, persisted.sort) ? persisted.sort : fallback.sort,
  };
};

/** The operations of {@link mergeSettings}: this tab's changes on top of the saved ones. */
const mergeOperations = (
  base: PersistedMockState,
  own: PersistedMockState,
  saved: PersistedMockState,
  panelMocks: Record<string, PanelMock>
): Record<string, OperationMockConfig> => {
  const operations = { ...saved.operations };
  for (const name of Object.keys(base.operations)) {
    if (!Object.hasOwn(own.operations, name)) {
      delete operations[name];
    }
  }
  for (const [name, config] of Object.entries(own.operations)) {
    const before = base.operations[name];
    // The settings of a mock another tab deleted go with it, changed here or not.
    const isDeleted = Object.hasOwn(base.panelMocks, name) && !Object.hasOwn(panelMocks, name);
    const isChanged = !isSameConfig(before ?? defaultConfig, config);
    const isNew = !(before || Object.hasOwn(operations, name));
    if (!isDeleted && (isChanged || isNew)) {
      operations[name] = config;
    }
  }
  return operations;
};

/**
 * What is saved, with the changes this tab made since `base` on top. `base` is
 * what the tab held when it and the storage last agreed, so everything else it
 * holds is an older copy, which must not replace what another tab saved since.
 * A mock is the smallest thing that is merged: of two tabs that change one
 * mock at once, the later save is kept.
 */
const mergeSettings = (
  base: PersistedMockState,
  own: PersistedMockState,
  saved: PersistedMockState
): PersistedMockState => {
  const pick = <Key extends "filter" | "isGrouped" | "sort">(key: Key): PersistedMockState[Key] =>
    own[key] === base[key] ? saved[key] : own[key];

  const panelMocks = { ...saved.panelMocks };
  for (const name of Object.keys(base.panelMocks)) {
    if (!Object.hasOwn(own.panelMocks, name)) {
      delete panelMocks[name];
    }
  }
  for (const [name, mock] of Object.entries(own.panelMocks)) {
    // A panel mock is never edited, only made and deleted.
    if (mock !== base.panelMocks[name]) {
      panelMocks[name] = mock;
    }
  }

  const collapsedGroups = new Set(saved.collapsedGroups);
  for (const group of base.collapsedGroups) {
    if (!own.collapsedGroups.includes(group)) {
      collapsedGroups.delete(group);
    }
  }
  for (const group of own.collapsedGroups) {
    if (!base.collapsedGroups.includes(group)) {
      collapsedGroups.add(group);
    }
  }

  return {
    collapsedGroups: [...collapsedGroups],
    filter: pick("filter"),
    isGrouped: pick("isGrouped"),
    operations: mergeOperations(base, own, saved, panelMocks),
    panelMocks,
    sort: pick("sort"),
  };
};

const sameHeaders = (
  a: [string, string][] | undefined,
  b: [string, string][] | undefined
): boolean =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.length === b.length &&
    a.every(([name, value], index) => name === b[index]?.[0] && value === b[index]?.[1]));

/**
 * Sets the enabled flag of the named operations, or of every saved one when no
 * names are given. A name with nothing saved is left out: the panel passes the
 * mocks it lists, so what is saved for a mock that is not registered here, as
 * for a route that is not loaded, stays as it was.
 */
const setAllEnabled = (
  set: (fn: (state: MockStoreState) => Partial<MockStoreState>) => void,
  enabled: boolean,
  operationNames?: readonly string[]
): void => {
  set((state) => {
    const operations = { ...state.operations };
    for (const key of operationNames ?? Object.keys(operations)) {
      const config = operations[key];
      if (config) {
        operations[key] = { ...config, enabled };
      }
    }
    return { operations };
  });
};

/** Update a single operation's config fields within the store. */
const updateOperation = (
  set: (fn: (state: MockStoreState) => Partial<MockStoreState>) => void,
  operationName: string,
  update: Partial<OperationMockConfig>
): void => {
  set((state) => ({
    operations: {
      ...state.operations,
      [operationName]: {
        ...defaultConfig,
        ...state.operations[operationName],
        ...update,
      },
    },
  }));
};

/** The part of the state that is saved. */
const persistedPart = (state: MockStoreState): PersistedMockState => ({
  collapsedGroups: [...state.collapsedGroups],
  filter: state.filter,
  isGrouped: state.isGrouped,
  operations: state.operations,
  panelMocks: state.panelMocks,
  sort: state.sort,
});

/** What this tab knows of the storage it shares with other tabs of the app. */
const shared = {
  /** What this tab held when it and the storage last agreed, or null before it read any. */
  base: null as PersistedMockState | null,
  /**
   * True once this tab saved its changes next to ones it has not read yet. The
   * event of the other tab's save is on its way, and brings them.
   */
  isBehind: false,
  /** The text in storage when this tab last read or wrote it. */
  seen: null as string | null,
};

/**
 * What another tab saved that this one has not read yet, or null when there is
 * nothing of the kind. A text that cannot be read is replaced, not merged.
 */
const readUnseen = (text: string | null, own: PersistedMockState): PersistedMockState | null => {
  if (text === null || (text === shared.seen && !shared.isBehind)) {
    return null;
  }
  try {
    const saved: unknown = JSON.parse(text);
    return isRecord(saved) && isRecord(saved.state)
      ? sanitizePersistedState(saved.state, { ...own, operations: {} })
      : null;
  } catch {
    return null;
  }
};

/**
 * localStorage that never throws on a write and skips writes that change
 * nothing. Persist writes after every `set`, including the per-request "seen"
 * and captured-response updates that are not persisted, so most writes would
 * store what is already there. A full or blocked storage must not break the
 * request listener that triggered the write.
 *
 * Accessing `localStorage` throws during SSR; persist then goes without storage.
 */
const createSettingsStorage = (): PersistStorage<PersistedMockState> | undefined => {
  let storage: Storage;
  try {
    storage = localStorage;
  } catch {
    return undefined;
  }
  return {
    getItem: (name) => {
      try {
        shared.seen = storage.getItem(name);
      } catch {
        return null;
      }
      return shared.seen === null ? null : JSON.parse(shared.seen);
    },
    removeItem: (name) => {
      try {
        storage.removeItem(name);
        shared.seen = null;
      } catch {
        // Storage unavailable — nothing to remove
      }
    },
    setItem: (name, { state, version }) => {
      const { base } = shared;
      if (base && shared.seen !== null && JSON.stringify(state) === JSON.stringify(base)) {
        saveStatus.set(false);
        return;
      }
      try {
        const current = storage.getItem(name);
        const unseen = base && readUnseen(current, state);
        const next = base && unseen ? mergeSettings(base, state, unseen) : state;
        const text = JSON.stringify({ state: next, version });
        if (text !== current) {
          storage.setItem(name, text);
        }
        shared.base = state;
        shared.isBehind = unseen !== null;
        shared.seen = text;
        saveStatus.set(false);
      } catch {
        // Quota exceeded or storage blocked: the in-memory state is kept, and the panel says so.
        saveStatus.set(true);
      }
    },
  };
};

/**
 * The record without the key, or the record itself when it does not hold the
 * key: nothing that watches the record then has a change to act on.
 */
const withoutKey = <Value>(record: Record<string, Value>, key: string): Record<string, Value> => {
  if (!Object.hasOwn(record, key)) {
    return record;
  }
  const { [key]: _dropped, ...rest } = record;
  return rest;
};

/** Read once: persist and the cross-tab listener must agree on the key. */
const persistenceKey = openPersistenceKey();

/** @internal — Used by the plugin UI. Not part of the public API. */
export const useMockStore = create<MockStoreState>()(
  devtools(
    persist(
      (set) => ({
        addPanelMock: (operationName, mock) => {
          set((state) => ({ panelMocks: { ...state.panelMocks, [operationName]: mock } }));
        },

        /** Response data captured from handler execution (not persisted). */
        capturedResponseData: new Map<string, Map<string, CapturedResponse>>(),

        clearSeenOperations: () => {
          set({ seenOperations: new Set() });
        },

        clearUnmockedRequests: () => {
          set((state) =>
            state.unmockedRequests.size === 0 ? state : { unmockedRequests: new Map() }
          );
        },

        collapsedGroups: new Set<string>(),
        disableAll: (operationNames) => setAllEnabled(set, false, operationNames),
        enableAll: (operationNames) => setAllEnabled(set, true, operationNames),

        filter: "all" as FilterOption,

        forgetPanelMock: (operationName) => {
          set((state) => {
            const capturedResponseData = new Map(state.capturedResponseData);
            const seenOperations = new Set(state.seenOperations);
            return {
              capturedResponseData: capturedResponseData.delete(operationName)
                ? capturedResponseData
                : state.capturedResponseData,
              operations: withoutKey(state.operations, operationName),
              panelMocks: withoutKey(state.panelMocks, operationName),
              seenOperations: seenOperations.delete(operationName)
                ? seenOperations
                : state.seenOperations,
            };
          });
        },

        isGrouped: true,

        markOperationSeen: (operationName) => {
          set((state) => {
            if (state.seenOperations.has(operationName)) {
              return state;
            }
            const next = new Set(state.seenOperations);
            next.add(operationName);
            return { seenOperations: next };
          });
        },

        operations: {},

        panelMocks: {},

        recordUnmockedRequest: (request) => {
          set((state) => {
            const next = new Map(state.unmockedRequests);
            const listed = next.get(request.key);
            if (listed) {
              next.set(request.key, { ...listed, count: listed.count + 1 });
            } else {
              next.set(request.key, { ...request, count: 1, responseJson: null, status: null });
              // A Map keeps insertion order, so its first key is the oldest request.
              for (const oldest of next.keys()) {
                if (next.size <= MAX_UNMOCKED_REQUESTS) {
                  break;
                }
                next.delete(oldest);
              }
            }
            return { unmockedRequests: next };
          });
        },

        removePanelMock: (operationName) => {
          set((state) => {
            const { [operationName]: _mock, ...panelMocks } = state.panelMocks;
            const capturedResponseData = new Map(state.capturedResponseData);
            capturedResponseData.delete(operationName);
            return { capturedResponseData, panelMocks };
          });
        },

        removeUnmockedRequest: (key) => {
          set((state) => {
            if (!state.unmockedRequests.has(key)) {
              return state;
            }
            const next = new Map(state.unmockedRequests);
            next.delete(key);
            return { unmockedRequests: next };
          });
        },

        resetOverrides: (operationName) => {
          updateOperation(set, operationName, {
            customHeaders: null,
            customHeadersVariantId: undefined,
            customJsonOverride: null,
            customJsonOverrideVariantId: undefined,
            delay: 0,
            errorOverride: null,
            statusCode: null,
            statusCodeVariantId: undefined,
          });
        },

        seenOperations: new Set<string>(),

        setActiveVariant: (operationName, variantId) => {
          updateOperation(set, operationName, {
            activeVariantId: variantId,
            customHeaders: null,
            customHeadersVariantId: undefined,
            customJsonOverride: null,
            customJsonOverrideVariantId: undefined,
            errorOverride: null,
            statusCode: null,
            statusCodeVariantId: undefined,
          });
        },

        setCapturedResponse: (operationName, variantId, answer) => {
          set((state) => {
            const ofOperation = state.capturedResponseData.get(operationName);
            const known = ofOperation?.get(variantId);
            const held: CapturedResponse = { ...known, ...answer };
            if (answer.json === null && known?.json != null) {
              held.json = known.json;
            }
            if (
              known &&
              known.json === held.json &&
              known.status === held.status &&
              sameHeaders(known.headers, held.headers)
            ) {
              return state;
            }
            const next = new Map(state.capturedResponseData);
            next.set(operationName, new Map(ofOperation).set(variantId, held));
            return { capturedResponseData: next };
          });
        },

        setCustomHeaders: (operationName, headers, variantId) => {
          updateOperation(set, operationName, {
            customHeaders: headers,
            customHeadersVariantId: headers === null ? undefined : variantId,
          });
        },

        setCustomJsonOverride: (operationName, json, variantId) => {
          updateOperation(set, operationName, {
            customJsonOverride: json,
            customJsonOverrideVariantId: json === null ? undefined : variantId,
          });
        },

        setDelay: (operationName, delayMs) => {
          updateOperation(set, operationName, { delay: clampDelay(delayMs) });
        },

        setEnabled: (operationName, enabled) => {
          updateOperation(set, operationName, { enabled });
        },

        setErrorOverride: (operationName, override: ErrorOverride) => {
          updateOperation(set, operationName, { errorOverride: override });
        },

        setFilter: (filter) => {
          set({ filter });
        },

        setIsGrouped: (isGrouped) => {
          set({ isGrouped });
        },

        setSort: (sort) => {
          set({ sort });
        },

        setStatusCode: (operationName, statusCode, variantId) => {
          updateOperation(set, operationName, {
            statusCode,
            statusCodeVariantId: statusCode === null ? undefined : variantId,
          });
        },

        setUnmockedResponse: (key, status, responseJson) => {
          set((state) => {
            const listed = state.unmockedRequests.get(key);
            if (!listed) {
              return state;
            }
            const next = new Map(state.unmockedRequests);
            next.set(key, { ...listed, responseJson, status });
            return { unmockedRequests: next };
          });
        },

        setWorkerStatus: (workerStatus, error) => {
          set({ workerError: workerStatus === "error" ? (error ?? null) : null, workerStatus });
        },

        sort: "default" as SortOption,

        // Only adds defaults. Saved configs for operations that are not
        // registered yet are kept: mocks registered later (by a route or a
        // code-split bundle) must find their settings after a reload.
        syncWithRegistry: (operationNames) => {
          set((state) => {
            const missing = operationNames.filter((name) => !(name in state.operations));
            if (missing.length === 0) {
              return {};
            }
            const operations = { ...state.operations };
            for (const name of missing) {
              operations[name] = { ...defaultConfig };
            }
            return { operations };
          });
        },

        toggleGroupCollapsed: (group) => {
          set((state) => {
            const next = new Set(state.collapsedGroups);
            if (next.has(group)) {
              next.delete(group);
            } else {
              next.add(group);
            }
            return { collapsedGroups: next };
          });
        },

        unmockedRequests: new Map(),

        workerError: null,
        workerStatus: "idle",
      }),
      {
        merge: (persisted, current) => {
          const own = persistedPart(current);
          const base = shared.base ?? own;
          const saved = sanitizePersistedState(persisted, base);
          // A change that could not be saved is still this tab's: it stays.
          const settings = mergeSettings(base, own, saved);
          shared.base = saved;
          shared.isBehind = false;

          return {
            ...current,
            ...settings,
            collapsedGroups: new Set(settings.collapsedGroups),
          };
        },
        name: persistenceKey,
        partialize: persistedPart,
        storage: createSettingsStorage(),
      }
    )
  )
);

// Pick up changes made in another tab, so a stale tab does not overwrite them
// with its own copy on its next write. The mocks of this tab answer with them
// from then on, so the adapters are told, as they are for a change made here:
// without it the page keeps showing what it fetched before.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== persistenceKey) {
      return;
    }
    const before = useMockStore.getState().operations;
    void Promise.resolve(useMockStore.persist.rehydrate()).then(() => {
      if (saveStatus.hasFailed()) {
        // The other tab may have made room for the change this one could not save.
        useMockStore.setState({});
      }
      for (const update of updatesBetween(before, useMockStore.getState().operations)) {
        dispatchMockUpdate(update.operationName, update.changeType);
      }
    });
  });
}

/** @internal — Framework-agnostic store access. Not part of the public API. */
export const mockStore = useMockStore;
