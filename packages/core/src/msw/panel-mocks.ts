import { HttpResponse, http } from "msw";

import { dispatchMockUpdate } from "#/adapter/event-bus";
import { mockRegistry, registerGraphqlMocks, registerRestMocks } from "#/registry/registry";
import type { MockOperationDescriptor } from "#/registry/types";
import { isGraphQLDescriptor } from "#/registry/types";
import { defaultConfig, useMockStore } from "#/store/store";
import type { PanelMock, UnmockedRequest } from "#/store/types";

import type { GraphqlHandlerLike } from "./msw-internals";
import { createGraphqlHandlerFrom } from "./msw-internals";
import { unmockedRequestKey } from "./unmocked-requests";

/** The group panel-made mocks are listed under. */
export const PANEL_MOCK_GROUP = "Created in the panel";

/** The label of a panel-made mock's only variant: the answer it was created from. */
const VARIANT_LABEL = "Captured";

/** What a mock answers with when its request never got a JSON answer. */
const EMPTY_BODY = { graphql: '{\n  "data": {}\n}', rest: "{}" } as const;

/** The HTTP methods MSW's `http` has a handler factory for. Any other method gets `http.all`. */
const REST_METHODS = ["delete", "get", "head", "options", "patch", "post", "put"] as const;

const isRestMethod = (method: string): method is (typeof REST_METHODS)[number] =>
  (REST_METHODS as readonly string[]).includes(method);

/** A URL MSW reads as plain text on both majors: no character its path patterns give a meaning. */
const PLAIN_URL = /^[a-z]+:\/\/[\w.-]+(?::\d+)?[\w\-.~%/]*$/iu;

const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;

/**
 * What MSW matches a panel-made mock's URL with. MSW reads a string as a
 * pattern, in which `:`, `*`, `(` and `+` among others have a meaning, so a
 * URL with such a character would answer other URLs, or none. That URL is
 * matched as an exact expression instead.
 */
const exactUrl = (url: string): string | RegExp =>
  PLAIN_URL.test(url) ? url : new RegExp(`^${url.replace(REGEXP_SPECIAL, "\\$&")}$`, "u");

/** What this module registered, by operation name. */
const registered = new Map<string, MockOperationDescriptor>();

/**
 * Names being registered right now. Registering tells the registry's
 * listeners before `registered` knows the new descriptor, and the worker's
 * listener restores saved mocks: it must not take this mock for the app's own.
 */
const registering = new Set<string>();

/**
 * Whether the mock registered under this name was created in the panel. A
 * mock the app's own code registered under the same name since is not.
 */
export const isPanelMock = (operationName: string): boolean => {
  const descriptor = registered.get(operationName);
  return descriptor !== undefined && mockRegistry.get(operationName) === descriptor;
};

/**
 * The URL a panel-made mock answers, as it was captured. Its descriptor's path
 * is an expression when the URL has a character MSW gives a meaning.
 */
export const panelMockUrl = (operationName: string): string | undefined =>
  isPanelMock(operationName) ? useMockStore.getState().panelMocks[operationName]?.url : undefined;

/**
 * A registered GraphQL handler. A panel-made GraphQL mock is built with its
 * class, because MSW's `graphql` cannot be imported the same way on MSW 2 and 3.
 */
const findGraphqlHandler = (): GraphqlHandlerLike | undefined =>
  mockRegistry.getAll().find(isGraphQLDescriptor)?.variants[0]?.handler as
    | GraphqlHandlerLike
    | undefined;

/**
 * Why a listed request cannot be mocked from the panel, or `null` when it can.
 */
export const whyNotMockable = (request: UnmockedRequest): string | null => {
  if (!request.graphql) {
    return null;
  }
  if (request.graphql.operationName === null) {
    return "This GraphQL operation has no name, so a mock could not tell it from others sent to the same URL.";
  }
  if (!findGraphqlHandler()) {
    return "GraphQL requests can be mocked from the panel once the app registers at least one GraphQL mock with registerGraphqlMocks.";
  }
  return null;
};

const respondWith = (mock: PanelMock) => (): Response =>
  new HttpResponse(mock.body, {
    headers: { "content-type": "application/json" },
    status: mock.status,
  });

const registerWithDevtools = (operationName: string, mock: PanelMock): boolean => {
  if (mock.graphql) {
    const prototype = findGraphqlHandler();
    if (!prototype) {
      return false;
    }
    const respond = respondWith(mock);
    const handler = createGraphqlHandlerFrom(prototype, {
      endpoint: exactUrl(mock.url),
      operationType: mock.graphql.operationType,
      predicate: mock.graphql.operationName,
      resolver: () => Promise.resolve(respond()),
    });
    registerGraphqlMocks({
      group: PANEL_MOCK_GROUP,
      operationName,
      variants: [{ handler, label: VARIANT_LABEL }],
    });
  } else {
    const method = mock.method.toLowerCase();
    const create = isRestMethod(method) ? http[method] : http.all;
    registerRestMocks({
      group: PANEL_MOCK_GROUP,
      operationName,
      variants: [{ handler: create(exactUrl(mock.url), respondWith(mock)), label: VARIANT_LABEL }],
    });
  }
  return true;
};

/** Registers the mock with the devtools. False when it cannot be built right now. */
const register = (operationName: string, mock: PanelMock): boolean => {
  registering.add(operationName);
  try {
    if (!registerWithDevtools(operationName, mock)) {
      return false;
    }
  } finally {
    registering.delete(operationName);
  }
  const descriptor = mockRegistry.get(operationName);
  if (descriptor) {
    registered.set(operationName, descriptor);
  }
  return true;
};

/** A name no registered mock has, or `null` when every candidate is taken. */
const nameFor = (request: UnmockedRequest): string | null => {
  const { host, pathname } = new URL(request.url);
  const candidates = request.graphql?.operationName
    ? [request.graphql.operationName, `${request.graphql.operationName} (${host})`]
    : [`${request.method} ${pathname}`, `${request.method} ${request.url}`];
  return candidates.find((name) => !mockRegistry.get(name)) ?? null;
};

/** The mock a listed request starts as: its last real JSON answer, or an empty one. */
const mockFrom = (request: UnmockedRequest): PanelMock => {
  const graphql = request.graphql?.operationName
    ? { operationName: request.graphql.operationName, operationType: request.graphql.operationType }
    : null;
  const answer =
    request.responseJson !== null && request.status !== null
      ? { body: request.responseJson, status: request.status }
      : { body: EMPTY_BODY[graphql ? "graphql" : "rest"], status: 200 };
  return { ...answer, graphql, method: request.method, url: request.url };
};

/**
 * Turns a listed unmocked request into a mock that is switched on, answers
 * with the request's last real JSON answer, and is saved in the browser.
 * Returns the new mock's operation name, or `null` when it cannot be mocked.
 */
export const createPanelMock = (key: string): string | null => {
  const store = useMockStore.getState();
  const request = store.unmockedRequests.get(key);
  if (!request || whyNotMockable(request) !== null) {
    return null;
  }
  const operationName = nameFor(request);
  if (operationName === null) {
    return null;
  }
  const mock = mockFrom(request);
  if (!register(operationName, mock)) {
    return null;
  }
  // Settings saved under this name by an earlier mock are not this mock's. They
  // are saved in one write with the mock: another open tab reads every write,
  // and must not find the mock without its settings.
  useMockStore.setState((state) => ({
    operations: { ...state.operations, [operationName]: { ...defaultConfig, enabled: true } },
    panelMocks: { ...state.panelMocks, [operationName]: mock },
  }));
  store.removeUnmockedRequest(key);
  dispatchMockUpdate(operationName, "toggle");
  return operationName;
};

/** Removes a panel-made mock. Requests it answered go to the network again. */
export const deletePanelMock = (operationName: string): void => {
  if (!isPanelMock(operationName)) {
    return;
  }
  registered.delete(operationName);
  // The saved definition goes first: the worker restores saved mocks on every
  // registry change, and would register this one again.
  useMockStore.getState().forgetPanelMock(operationName);
  mockRegistry.unregister(operationName);
  dispatchMockUpdate(operationName, "toggle");
};

/**
 * Registers the saved panel-made mocks that are not registered yet. A saved
 * mock whose name the app's own code has registered is dropped: the app's
 * mock replaces it. A GraphQL mock waits until a GraphQL mock is registered.
 */
export const restorePanelMocks = (): void => {
  const store = useMockStore.getState();
  for (const [operationName, mock] of Object.entries(store.panelMocks)) {
    if (!mockRegistry.get(operationName)) {
      // Saved by another tab while this one had the request listed as unmocked.
      if (register(operationName, mock)) {
        store.removeUnmockedRequest(unmockedRequestKey(mock));
      }
    } else if (!(isPanelMock(operationName) || registering.has(operationName))) {
      registered.delete(operationName);
      store.removePanelMock(operationName);
    }
  }
};

/**
 * Brings the registered panel-made mocks in line with the saved ones. Another
 * tab that deletes a mock or makes one saves that, and this tab reads it: the
 * deleted mock stops answering here and the new one starts. What this tab
 * alone held for the deleted mock goes with it, as it does in the tab that
 * deleted it.
 */
export const syncPanelMocks = (): void => {
  const store = useMockStore.getState();
  for (const operationName of [...registered.keys()]) {
    if (isPanelMock(operationName) && !Object.hasOwn(store.panelMocks, operationName)) {
      registered.delete(operationName);
      mockRegistry.unregister(operationName);
      store.forgetPanelMock(operationName);
    }
  }
  restorePanelMocks();
};
