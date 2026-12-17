/**
 * Types-only entry point for consumers who need type imports
 * without pulling in runtime code.
 *
 * Usage: import type { MockOperationDescriptor } from "@mugenlabs/msw-devtools/types"
 */
export type { MockChangeType, MockUpdateEvent, MswDevToolAdapter } from "./adapter/types";
export type { GraphqlHandlerLike, HandlerOptions, RestHandlerLike } from "./msw/msw-internals";
export type { WorkerOptions } from "./msw/worker-manager";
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
