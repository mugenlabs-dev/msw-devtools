// --- DevTools Plugin ---

// --- Adapter System ---
// `registerAdapter` is public. `getAdapters` and the event bus are internal:
// the plugin UI and the adapters use them. Do not document or recommend them.
export { getAdapters, registerAdapter } from "./adapter/adapter-registry";
export { dispatchMockUpdate, MOCK_UPDATE_EVENT_NAME, onMockUpdate } from "./adapter/event-bus";
export type { MockChangeType, MockUpdateEvent, MswDevToolAdapter } from "./adapter/types";
export { ALL_OPERATIONS, affectsOperation } from "./adapter/types";
// --- React Hooks ---
export { useMockRefetch } from "./hooks/use-mock-refetch";
export type { GraphqlHandlerLike, HandlerOptions, RestHandlerLike } from "./msw/msw-internals";
export type { WorkerOptions } from "./msw/worker-manager";
// --- MSW Integration ---
export { getWorker, refreshHandlers, startWorker, stopWorker } from "./msw/worker-manager";
export type { MswDevToolsPluginOptions } from "./plugin/create-msw-dev-tools-plugin";
export { createMswDevToolsPlugin } from "./plugin/create-msw-dev-tools-plugin";
export { MswDevToolsPlugin } from "./plugin/msw-dev-tools-plugin";
// --- Registry (Public API) ---
export { mockRegistry, registerGraphqlMocks, registerRestMocks } from "./registry/registry";
export type { ResponseSchema } from "./registry/response-schema";
export type {
  GraphQLMockDescriptor,
  GraphQLOperationType,
  GraphqlMockDef,
  HandlerVariant,
  HandlerVariantInput,
  MockOperationDescriptor,
  OperationHandle,
  OperationHandles,
  OperationHandlesFor,
  RestMethod,
  RestMockDef,
  RestMockDescriptor,
} from "./registry/types";
export { isGraphQLDescriptor, isRestDescriptor, resolveActiveVariant } from "./registry/types";
// Internal: the plugin UI and the handlers use the store. It is not part of the
// public API, and its shape and the library behind it can change in any release.
export { mockStore, useMockStore } from "./store/store";
export type {
  CapturedResponse,
  ErrorOverride,
  GraphQLRequestOperation,
  MockStoreState,
  OperationMockConfig,
  PanelMock,
  UnmockedRequest,
  WorkerStatus,
} from "./store/types";
