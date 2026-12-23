import type { RequestHandler } from "msw";
import { delay, HttpResponse, http, passthrough } from "msw";
import type { HandlerVariant, MockOperationDescriptor } from "#/registry/types";
import {
  isGraphQLDescriptor,
  isRestDescriptor,
  overridesFor,
  resolveActiveVariant,
} from "#/registry/types";
import { isServedStatus, useMockStore } from "#/store/store";
import type { CapturedResponse, ErrorOverride, OperationMockConfig } from "#/store/types";
import { createGraphqlHandlerFrom, getHandlerResolver, isGraphqlHandler } from "./msw-internals";
import { trackOperationRequest } from "./operation-tracker";

// ---------------------------------------------------------------------------
// Generic error responses
// ---------------------------------------------------------------------------

const ERROR_MESSAGES: Record<number, string> = {
  401: "Unauthorized",
  404: "Not Found",
  429: "Too Many Requests",
  500: "Internal Server Error",
};

const buildErrorResponse = (code: number): Response =>
  HttpResponse.json({ error: ERROR_MESSAGES[code] ?? "Error", status: code }, { status: code });

// ---------------------------------------------------------------------------
// Status code overrides
// ---------------------------------------------------------------------------

/** Statuses that must not carry a body (the `Response` constructor throws otherwise). */
const NULL_BODY_STATUS_CODES = new Set([204, 205, 304]);

/**
 * Only apply status overrides the platform can actually represent. Partial
 * values typed into the status input (e.g. "2" on the way to "204") are ignored
 * rather than crashing the resolver.
 */
const resolveStatusOverride = (statusCode: number | null): number | null =>
  statusCode != null && isServedStatus(statusCode) ? statusCode : null;

// ---------------------------------------------------------------------------
// Response capture — store the handler's JSON body for the editor
// ---------------------------------------------------------------------------

/** The editor is not fed bodies past this size; reading for it stops there. */
const MAX_CAPTURED_BYTES = 5 * 1024 * 1024;

/**
 * Only JSON bodies are read. Reading any other body (a stream, server-sent
 * events, a large file) would wait for it to finish, or never return.
 */
export const isJsonResponse = (response: Response): boolean => {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  return contentType.includes("application/json") || contentType.includes("+json");
};

const parseChunks = (chunks: Uint8Array[], size: number): { value: unknown } | undefined => {
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { value: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return undefined;
  }
};

/**
 * Reads a JSON body for the editor and uses the body up. Resolves to undefined
 * when the body is not JSON or is longer than the editor is fed; reading stops
 * at that size, so a stream that never ends is not read forever.
 */
export const readJsonForEditor = async (
  response: Response
): Promise<{ value: unknown } | undefined> => {
  if (!(response.body && isJsonResponse(response))) {
    return undefined;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    // biome-ignore lint/performance/noAwaitInLoops: a stream is read one chunk after the other
    const { done, value } = await reader.read();
    if (done) {
      return parseChunks(chunks, size);
    }
    size += value.byteLength;
    if (size > MAX_CAPTURED_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
};

/** The mock an answer is captured for, and the variant that gave the answer. */
interface CaptureTarget {
  descriptor: MockOperationDescriptor;
  variantId: string;
}

/** Mocks taken out of the registry, whose last answers may still be on their way. */
const removed = new WeakSet<MockOperationDescriptor>();

/** Told by the registry, which this module cannot import: the registry imports it. */
export const markRemoved = (descriptor: MockOperationDescriptor, isRemoved: boolean): void => {
  if (isRemoved) {
    removed.add(descriptor);
  } else {
    removed.delete(descriptor);
  }
};

/**
 * Records what is known of an answer for the panel. An answer of a removed mock
 * is left out: what is kept under its name would be shown for the next mock to
 * take it.
 */
const capture = ({ descriptor, variantId }: CaptureTarget, answer: CapturedResponse): void => {
  if (!removed.has(descriptor)) {
    useMockStore.getState().setCapturedResponse(descriptor.operationName, variantId, answer);
  }
};

/** Records the answer for the editor; `json` is undefined when it had no JSON to show. */
const storeCaptured = (target: CaptureTarget, json: { value: unknown } | undefined): void => {
  capture(target, { json: json ? JSON.stringify(json.value, null, 2) : null });
};

/** Fire-and-forget capture of a body the client will not receive. */
const captureUnsentBody = (target: CaptureTarget, response: Response): void => {
  readJsonForEditor(response)
    .then((json) => storeCaptured(target, json))
    .catch(() => {
      // The handler's stream failed — skip capture
    });
};

/**
 * The handler's body, to pass on to the client. A JSON body is copied for the
 * editor as the client reads it: nothing is read ahead of the client, and a
 * cancel by the client reaches the handler's stream, so a streamed response
 * behaves as it does without the devtools.
 */
const bodyToPassOn = (target: CaptureTarget, response: Response): ReadableStream | null => {
  if (!(response.body && isJsonResponse(response))) {
    storeCaptured(target, undefined);
    return response.body;
  }
  let chunks: Uint8Array[] | null = [];
  let size = 0;
  const copy = new TransformStream<Uint8Array, Uint8Array>({
    flush: () => {
      storeCaptured(target, chunks ? parseChunks(chunks, size) : undefined);
    },
    transform: (chunk, controller) => {
      size += chunk.byteLength;
      if (size > MAX_CAPTURED_BYTES) {
        chunks = null;
      }
      chunks?.push(chunk);
      controller.enqueue(chunk);
    },
  });
  return response.body.pipeThrough(copy);
};

// ---------------------------------------------------------------------------
// Override application — each override changes only what it names
// ---------------------------------------------------------------------------

/**
 * A copy of the headers, entry by entry. `new Headers(headers)` can miss a
 * header the platform added itself (the content type of a string body), and
 * `set` would keep only the last of several `Set-Cookie` headers.
 */
const copyHeaders = (source: Headers): Headers => {
  const headers = new Headers();
  source.forEach((value, name) => {
    headers.append(name, value);
  });
  return headers;
};

/** The headers as `[name, value]` pairs, a header that is sent twice listed twice. */
export const headerPairs = (source: Headers): [string, string][] => {
  const pairs: [string, string][] = [];
  source.forEach((value, name) => {
    pairs.push([name, value]);
  });
  return pairs;
};

/** Headers that describe the body's bytes, so they go when the body does. */
const ENTITY_HEADERS = ["content-length", "content-encoding", "transfer-encoding"];

/** A JSON override that parses, as `{ value }`; null when none is set or it is not JSON. */
const parseJsonOverride = (json: string | null): { value: unknown } | null => {
  if (json == null || json === "") {
    return null;
  }
  try {
    return { value: JSON.parse(json) };
  } catch {
    return null;
  }
};

/**
 * Merge the user's header overrides into the response headers: a listed header
 * replaces the original value, every other original header is kept. Invalid
 * JSON or an invalid header name or value is skipped rather than turning the
 * mocked response into a 500. A `content-length` is skipped too: the length is
 * the body's to state, and a typed one could disagree with it.
 */
const applyHeaderOverrides = (headers: Headers, customHeaders: string | null): void => {
  const overrides = parseJsonOverride(customHeaders)?.value;
  if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides)) {
    return;
  }
  for (const [name, value] of Object.entries(overrides)) {
    if (name.toLowerCase() === "content-length") {
      continue;
    }
    try {
      // Tried on a throwaway first. MSW notes a header on the object before the
      // platform checks it, so a refused header tried on the response's own
      // headers would still break the response.
      new Headers().set(name, String(value));
    } catch {
      continue;
    }
    headers.set(name, String(value));
  }
};

/**
 * The JSON override as a response. Written by hand: `HttpResponse.json` on
 * MSW 2.0 replaces a JSON content type of the handler's own, such as
 * `application/problem+json`.
 */
const jsonResponse = (value: unknown, init: ResponseInit & { headers: Headers }): Response => {
  if (!init.headers.has("content-type")) {
    init.headers.set("content-type", "application/json");
  }
  return new HttpResponse(JSON.stringify(value), init);
};

/**
 * Applies the panel's status, header and JSON overrides to the handler's
 * response. Without a JSON override the body is passed on as the same bytes,
 * with the headers that describe it; a status that cannot carry a body
 * (204, 205, 304) empties it.
 */
const applyOverrides = (
  target: CaptureTarget,
  original: Response,
  config: OperationMockConfig
): Response => {
  // A network error has no status, headers or body to override, and a
  // passthrough is the handler handing the request to the network.
  if (original.type === "error" || original.headers.get("x-msw-intention") === "passthrough") {
    return original;
  }
  // The panel shows what the handler answered with, next to what it overrides.
  capture(target, { headers: headerPairs(original.headers), status: original.status });
  const jsonOverride = parseJsonOverride(config.customJsonOverride);
  const hasHeaderOverride = config.customHeaders != null && config.customHeaders !== "";
  const statusOverride = resolveStatusOverride(config.statusCode);

  if (!(jsonOverride || statusOverride != null || hasHeaderOverride)) {
    // Nothing to override: the handler's own response, unless its JSON body
    // has to be copied for the editor on the way.
    if (!(original.body && isJsonResponse(original))) {
      storeCaptured(target, undefined);
      return original;
    }
    return new HttpResponse(bodyToPassOn(target, original), {
      headers: copyHeaders(original.headers),
      status: original.status,
      statusText: original.statusText,
    });
  }

  const status = statusOverride ?? original.status;
  const isEmptied = statusOverride != null && NULL_BODY_STATUS_CODES.has(statusOverride);
  const isReplaced = jsonOverride !== null && !NULL_BODY_STATUS_CODES.has(status);

  const headers = copyHeaders(original.headers);
  if (isEmptied || isReplaced) {
    for (const name of ENTITY_HEADERS) {
      headers.delete(name);
    }
  }
  if (isReplaced && !isJsonResponse(original)) {
    // The new body is JSON, so it is described as JSON.
    headers.delete("content-type");
  }
  applyHeaderOverrides(headers, config.customHeaders);

  // The handler's own status text stays with the handler's own status.
  const init =
    statusOverride == null
      ? { headers, status, statusText: original.statusText }
      : { headers, status };

  if (isEmptied) {
    captureUnsentBody(target, original);
    return new HttpResponse(null, init);
  }
  if (isReplaced) {
    captureUnsentBody(target, original);
    return jsonResponse(jsonOverride.value, init);
  }
  return new HttpResponse(bodyToPassOn(target, original), init);
};

// ---------------------------------------------------------------------------
// Generator resolvers — one yielded response per request
// ---------------------------------------------------------------------------

interface ResolverIteration {
  iterator: AsyncIterator<unknown> | Iterator<unknown>;
  /** The last response the generator gave, repeated once it is done. */
  last?: Response;
}

/**
 * MSW keeps a generator resolver's iterator on the handler it belongs to. The
 * devtools calls the resolver itself, so it keeps the iterator the same way,
 * per variant handler.
 */
const iterations = new WeakMap<object, ResolverIteration>();

const isIterable = (value: unknown): value is AsyncIterable<unknown> | Iterable<unknown> =>
  typeof value === "object" &&
  value !== null &&
  (Symbol.iterator in value || Symbol.asyncIterator in value);

/** Calls the variant's resolver the way MSW does, generator resolvers included. */
const callResolver = async (
  variant: HandlerVariant,
  info: unknown
): Promise<Response | undefined> => {
  let iteration = iterations.get(variant.handler);
  if (!iteration) {
    const result: unknown = await getHandlerResolver(variant.handler)(info);
    if (!isIterable(result)) {
      return result as Response | undefined;
    }
    iteration = {
      iterator:
        Symbol.iterator in result ? result[Symbol.iterator]() : result[Symbol.asyncIterator](),
    };
    iterations.set(variant.handler, iteration);
  }
  const { done, value } = await iteration.iterator.next();
  const next = (await value) as Response | undefined;
  if (next) {
    iteration.last = next.clone();
  }
  return done ? iteration.last?.clone() : next;
};

// ---------------------------------------------------------------------------
// Core handler resolution — shared logic for REST and GraphQL wrappers
// ---------------------------------------------------------------------------

/**
 * The configuration a request is answered with, or none when the mock is off.
 * A delayed answer is given with what the panel holds once the delay is over:
 * a mock switched off, an error forced, a variant picked or an override set
 * while the answer waits applies to it. The wait itself is the delay that was
 * set when the request came.
 */
const configToAnswerWith = async (
  operationName: string
): Promise<OperationMockConfig | undefined> => {
  const asked = useMockStore.getState().operations[operationName];
  if (!asked?.enabled) {
    return undefined;
  }
  if (asked.delay <= 0) {
    return asked;
  }
  await delay(asked.delay);
  const now = useMockStore.getState().operations[operationName];
  return now?.enabled ? now : undefined;
};

const resolveAndRespond = async (
  descriptor: MockOperationDescriptor,
  resolverInfo: unknown
): Promise<Response | undefined> => {
  // MSW only calls this resolver for the handler it picked, so this is where
  // a request is known to belong to this operation, switched on or not.
  trackOperationRequest(descriptor.operationName, (resolverInfo as { request: Request }).request);

  const config = await configToAnswerWith(descriptor.operationName);
  if (!config) {
    return passthrough() as unknown as Response;
  }

  // Error override takes priority
  const errorOverride = config.errorOverride as ErrorOverride;
  if (errorOverride === "networkError") {
    return HttpResponse.error();
  }
  if (errorOverride != null) {
    return buildErrorResponse(errorOverride as number);
  }

  // Find active variant handler (falls back to the first variant)
  const variant: HandlerVariant | undefined = resolveActiveVariant(
    descriptor,
    config.activeVariantId
  );
  if (!variant) {
    return passthrough() as unknown as Response;
  }

  // Call the user's handler resolver
  const response = await callResolver(variant, resolverInfo);

  // No response: the handler leaves the request to the next handler, as it
  // does without the devtools.
  if (!response) {
    return undefined;
  }

  // Apply user overrides (custom JSON, status code, headers)
  return applyOverrides(
    { descriptor, variantId: variant.id },
    response,
    overridesFor(config, variant)
  );
};

// ---------------------------------------------------------------------------
// Dynamic handler creation — wraps user handlers with DevTools logic
// ---------------------------------------------------------------------------

/**
 * Handler options come from the first variant: the wrapper is a single MSW
 * handler, so `once` can only apply to the operation as a whole.
 */
const primaryOptions = (descriptor: MockOperationDescriptor) => descriptor.variants[0]?.options;

const createRestHandler = (descriptor: Extract<MockOperationDescriptor, { type: "rest" }>) => {
  const httpMethod = http[descriptor.method];

  return httpMethod(
    descriptor.path,
    (info) => resolveAndRespond(descriptor, info),
    primaryOptions(descriptor)
  );
};

const createGraphQLHandler = (
  descriptor: Extract<MockOperationDescriptor, { type: "graphql" }>
) => {
  const prototype = descriptor.variants[0]?.handler;
  if (!(prototype && isGraphqlHandler(prototype))) {
    throw new Error(
      `msw-devtools: GraphQL operation "${descriptor.operationName}" needs a GraphQL handler variant.`
    );
  }

  return createGraphqlHandlerFrom(prototype, {
    endpoint: descriptor.endpoint,
    operationType: descriptor.operationType,
    options: primaryOptions(descriptor),
    predicate: descriptor.graphqlOperationName,
    resolver: (info) => resolveAndRespond(descriptor, info),
  });
};

/**
 * Runtime MSW handler instance. `RequestHandler` is a type-only import that
 * both majors export from the root, so no GraphQLHandler import is needed.
 */
export type DynamicHandler = RequestHandler;

export const createDynamicHandler = (descriptor: MockOperationDescriptor): DynamicHandler => {
  if (isGraphQLDescriptor(descriptor)) {
    return createGraphQLHandler(descriptor);
  }
  if (isRestDescriptor(descriptor)) {
    return createRestHandler(descriptor);
  }
  throw new Error(
    `Unknown descriptor type for operation: ${(descriptor as MockOperationDescriptor).operationName}`
  );
};

const installed = new WeakMap<MockOperationDescriptor, DynamicHandler>();

/**
 * The handler the worker installs for a descriptor: the same one for as long
 * as the descriptor is registered. A handler's own state (`once` being used
 * up) then lasts across a restart and across other mocks registering, as it
 * does for a handler handed to plain MSW.
 */
export const installedHandlerFor = (descriptor: MockOperationDescriptor): DynamicHandler => {
  let handler = installed.get(descriptor);
  if (!handler) {
    handler = createDynamicHandler(descriptor);
    installed.set(descriptor, handler);
  }
  return handler;
};
