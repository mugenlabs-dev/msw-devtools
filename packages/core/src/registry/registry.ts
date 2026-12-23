import { headerPairs, markRemoved, readJsonForEditor } from "#/msw/create-handler";
import type { GraphqlHandlerLike, RestHandlerLike } from "#/msw/msw-internals";
import {
  getGraphQLEndpoint,
  getHandlerOptions,
  getHandlerResolver,
  isGraphqlHandler,
  isMswRequestHandler,
} from "#/msw/msw-internals";
import { useMockStore } from "#/store/store";
import type { ResponseSchema } from "./response-schema";
import type {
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
} from "./types";
import { resolveActiveVariant } from "./types";
import { dedupeVariantIds, variantIdFor } from "./variant-ids";

// ---------------------------------------------------------------------------
// MockRegistry — singleton that stores all registered descriptors
// ---------------------------------------------------------------------------

/** What a descriptor intercepts, ignoring its display name and variants. */
const requestKey = (d: MockOperationDescriptor): string =>
  d.type === "rest"
    ? `rest ${d.method} ${String(d.path)}`
    : `graphql ${d.operationType} ${String(d.endpoint)} ${String(d.graphqlOperationName)}`;

class MockRegistry {
  private readonly descriptors = new Map<string, MockOperationDescriptor>();
  private readonly listeners = new Set<() => void>();
  private snapshot: MockOperationDescriptor[] = [];

  /** Register one or more descriptors. Overwrites if operationName already exists. */
  register(...descriptors: MockOperationDescriptor[]): void {
    for (const d of descriptors) {
      const existing = this.descriptors.get(d.operationName);
      // Re-registering the same request (hot reload, a remount) is expected;
      // a different request under the same name silently replaces a mock.
      if (existing && requestKey(existing) !== requestKey(d)) {
        console.warn(
          `msw-devtools: "${d.operationName}" is already registered for a different request, so it replaces that mock. Pass a unique \`operationName\` to keep both.`
        );
      }
      markRemoved(d, false);
      this.descriptors.set(d.operationName, d);
    }
    this.snapshot = [...this.descriptors.values()];
    this.notify();
  }

  /** Remove a descriptor by operationName. */
  unregister(operationName: string): void {
    const descriptor = this.descriptors.get(operationName);
    if (descriptor) {
      markRemoved(descriptor, true);
    }
    this.descriptors.delete(operationName);
    this.snapshot = [...this.descriptors.values()];
    this.notify();
  }

  /** Get all registered descriptors as a cached array. Safe for useSyncExternalStore. */
  getAll(): MockOperationDescriptor[] {
    return this.snapshot;
  }

  /** Get a single descriptor by operationName. */
  get(operationName: string): MockOperationDescriptor | undefined {
    return this.descriptors.get(operationName);
  }

  /** Subscribe to registry changes. Returns unsubscribe fn. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get size(): number {
    return this.descriptors.size;
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

/**
 * Every mock registered on the page. Read it with `getAll()` and `get(name)`,
 * follow it with `subscribe(listener)`, and take a mock out with
 * `unregister(name)`. `registerRestMocks` and `registerGraphqlMocks` add to it.
 */
export const mockRegistry = new MockRegistry();

// ---------------------------------------------------------------------------
// Introspection helpers
// ---------------------------------------------------------------------------

/** Strip the origin from a full URL to produce a readable display path. */
const toDisplayPath = (path: string | RegExp): string => {
  if (path instanceof RegExp) {
    return path.toString();
  }
  try {
    return new URL(path).pathname;
  } catch {
    return path;
  }
};

/** `http.all()` stores its method as a RegExp; every other `http.*` as a string. */
const toRestMethod = (method: unknown): RestMethod => {
  if (method instanceof RegExp) {
    return "all";
  }
  return typeof method === "string" ? (method.toLowerCase() as RestMethod) : "get";
};

/** `graphql.operation()` stores its operation type as "all". */
const toGraphQLOperationType = (operationType: unknown): GraphQLOperationType => {
  if (operationType === "mutation") {
    return "mutation";
  }
  return operationType === "all" ? "operation" : "query";
};

/** Normalise a HandlerVariantInput into a HandlerVariant with id and label. */
const normaliseVariant = <H extends GraphqlHandlerLike | RestHandlerLike>(
  input: HandlerVariantInput<H>,
  index: number
): HandlerVariant => {
  // Structural check: bare MSW handlers have `run`; `{ handler, label }` does not.
  // Avoids `instanceof GraphQLHandler`, which is not importable from `msw` on 3.x.
  const isObject =
    typeof input === "object" &&
    input !== null &&
    "handler" in input &&
    !isMswRequestHandler(input);

  const named = isObject
    ? (input as { handler: H; label?: string; schema?: ResponseSchema })
    : null;
  const handler = named ? named.handler : (input as H);
  const given = named?.label;
  // A blank label would show as an empty option, so it counts as no label.
  const label = given?.trim() === "" ? undefined : given;

  const options = getHandlerOptions(handler);

  return {
    handler,
    id: variantIdFor(handler, label),
    label: label ?? (index === 0 ? "Default" : `Variant ${index + 1}`),
    ...(options ? { options } : {}),
    ...(named?.schema ? { schema: named.schema } : {}),
  };
};

/**
 * Variants that share an id (the same label, labels that differ only in
 * characters the id leaves out, the same bare handler) or a displayed label
 * can only be told apart by their order, so reordering them moves a saved
 * selection. They still work, so this warns instead of throwing.
 */
const warnAboutTwins = (variants: HandlerVariant[]): void => {
  const twins = variants.filter((variant, index) =>
    variants.some(
      (other, otherIndex) =>
        otherIndex < index && (other.id === variant.id || other.label === variant.label)
    )
  );
  if (twins.length > 0) {
    console.warn(
      `msw-devtools: "${variants[0].handler.info.header}" has variants that are told apart only by their order (${twins.map((twin) => `"${twin.label}"`).join(", ")}). Give each variant a distinct \`label\` so a saved selection survives reordering.`
    );
  }
};

/** Extract the list of handlers from a mock def that has either `handler` or `variants`. */
const extractVariants = <H extends GraphqlHandlerLike | RestHandlerLike>(def: {
  handler?: H;
  schema?: ResponseSchema;
  variants?: HandlerVariantInput<H>[];
}): HandlerVariant[] => {
  // The mock's schema is for every variant that does not bring its own.
  const withSchema = (variant: HandlerVariant): HandlerVariant =>
    def.schema && !variant.schema ? { ...variant, schema: def.schema } : variant;
  if (def.variants && def.variants.length > 0) {
    const variants = def.variants.map((v, i) => withSchema(normaliseVariant(v, i)));
    warnAboutTwins(variants);
    return dedupeVariantIds(variants);
  }
  if (def.handler) {
    return [withSchema(normaliseVariant(def.handler, 0))];
  }
  throw new Error("msw-devtools: registerMock requires either `handler` or `variants`.");
};

/** Get the primary (first) handler for introspection. */
const getPrimaryHandler = (variants: HandlerVariant[]): GraphqlHandlerLike | RestHandlerLike => {
  if (variants.length === 0) {
    throw new Error("msw-devtools: at least one handler variant is required.");
  }
  return variants[0].handler;
};

// ---------------------------------------------------------------------------
// Eager response capture — pre-populate JSON editor with default handler data
// ---------------------------------------------------------------------------

const hasCapturedResponse = (operationName: string, variantId: string): boolean =>
  useMockStore.getState().capturedResponseData.get(operationName)?.has(variantId) === true;

/**
 * Runs each handler's selected variant once, without a request, to fill the
 * JSON editor, the status field and the list of the mock's own headers before
 * the app makes a real request. Browser only: on the
 * server there is no editor and handlers may have server-side effects. A body
 * captured from a real request is never replaced.
 */
const eagerCaptureDefaultResponses = async (
  descriptors: MockOperationDescriptor[]
): Promise<void> => {
  if (typeof window === "undefined") {
    return;
  }
  await Promise.all(
    descriptors.map(async (descriptor) => {
      const config = useMockStore.getState().operations[descriptor.operationName];
      const variant = resolveActiveVariant(descriptor, config?.activeVariantId);
      if (!variant || hasCapturedResponse(descriptor.operationName, variant.id)) {
        return;
      }
      try {
        const resolver = getHandlerResolver(variant.handler);
        const response = await resolver({});
        if (!(response instanceof Response)) {
          return;
        }
        const json = await readJsonForEditor(response);
        // A mock removed while its handler ran has no editor to fill, and what
        // is kept under its name would be shown for the next mock to take it.
        const isRegistered = mockRegistry.get(descriptor.operationName) === descriptor;
        if (isRegistered && !hasCapturedResponse(descriptor.operationName, variant.id)) {
          useMockStore.getState().setCapturedResponse(descriptor.operationName, variant.id, {
            headers: headerPairs(response.headers),
            json: json ? JSON.stringify(json.value, null, 2) : null,
            status: response.status,
          });
        }
      } catch {
        // Handler may require request context — skip silently
      }
    })
  );
};

// ---------------------------------------------------------------------------
// Operation handle construction
// ---------------------------------------------------------------------------

/**
 * Build the {@link OperationHandles} return value from registered descriptors:
 * an array of branded handles that is also indexable by `operationName`.
 */
const buildOperationHandles = (descriptors: MockOperationDescriptor[]): OperationHandles => {
  const handles = descriptors.map(
    (descriptor): OperationHandle => ({ operationName: descriptor.operationName })
  );
  const indexed = handles as OperationHandle[] & Record<string, OperationHandle>;
  for (const handle of handles) {
    indexed[handle.operationName] = handle;
  }
  return indexed as OperationHandles;
};

// ---------------------------------------------------------------------------
// Public registration functions
// ---------------------------------------------------------------------------

/**
 * Register one or more REST mocks from MSW HttpHandlers.
 * Operation metadata (method, path, operationName) is auto-derived from handler info.
 *
 * @throws if any handler or variant is a GraphQL handler.
 *
 * @returns type-safe {@link OperationHandlesFor} — a tuple of handles (destructurable
 * in registration order) that is also indexable by `operationName`. With explicit
 * `operationName`s the keys are literal, so typos are caught at compile time.
 * Pass a handle to `useMockRefetch` to avoid hard-coding operation-name strings.
 */
export const registerRestMocks = <const Defs extends readonly RestMockDef[]>(
  ...defs: Defs
): OperationHandlesFor<Defs> => {
  const descriptors: RestMockDescriptor[] = [];

  for (const def of defs) {
    const variants = extractVariants(def);
    // Fail here, not later in startWorker(), where one bad mock rejects them all.
    for (const variant of variants) {
      if (isGraphqlHandler(variant.handler)) {
        throw new Error(
          `msw-devtools: registerRestMocks needs http.* handlers. Got the GraphQL handler "${variant.handler.info.header}"; use registerGraphqlMocks for it.`
        );
      }
    }
    const primary = getPrimaryHandler(variants);
    const info = primary.info as unknown as Record<string, unknown>;

    const method = toRestMethod(info.method);
    const path = typeof info.path === "string" || info.path instanceof RegExp ? info.path : "";
    const operationName = def.operationName ?? `${method.toUpperCase()} ${toDisplayPath(path)}`;

    descriptors.push({
      group: def.group,
      method,
      operationName,
      path,
      type: "rest",
      variants,
    });
  }

  mockRegistry.register(...descriptors);
  void eagerCaptureDefaultResponses(descriptors);

  return buildOperationHandles(descriptors) as unknown as OperationHandlesFor<Defs>;
};

/**
 * Register one or more GraphQL mocks from MSW GraphQL handlers (`graphql.query`,
 * `graphql.mutation` or `graphql.operation`; from `msw` on 2.x, `msw/graphql` on 3.x).
 * Operation metadata (operationName, operationType) is auto-derived from handler info.
 *
 * @throws if any handler or variant is not a GraphQL handler, such as an `http.*` handler,
 * or is a subscription handler.
 *
 * @returns type-safe {@link OperationHandlesFor} — a tuple of handles (destructurable
 * in registration order) that is also indexable by `operationName`. With explicit
 * `operationName`s the keys are literal, so typos are caught at compile time.
 * Pass a handle to `useMockRefetch` to avoid hard-coding operation-name strings.
 */
export const registerGraphqlMocks = <const Defs extends readonly GraphqlMockDef[]>(
  ...defs: Defs
): OperationHandlesFor<Defs> => {
  const descriptors: GraphQLMockDescriptor[] = [];

  for (const def of defs) {
    const variants = extractVariants(def);
    // Fail here, not later in startWorker(), where one bad mock rejects them all.
    for (const variant of variants) {
      if (!isGraphqlHandler(variant.handler)) {
        throw new Error(
          `msw-devtools: registerGraphqlMocks needs GraphQL handlers (query, mutation or operation from msw's \`graphql\`). Got "${variant.handler.info.header}".`
        );
      }
      if (variant.handler.info.operationType === "subscription") {
        throw new Error(
          `msw-devtools: GraphQL subscriptions are not supported. Got "${variant.handler.info.header}".`
        );
      }
    }
    const primary = getPrimaryHandler(variants);
    const info = primary.info as unknown as Record<string, unknown>;

    const handlerOperationName = info.operationName;
    const graphqlOperationName =
      typeof handlerOperationName === "string" || handlerOperationName instanceof RegExp
        ? handlerOperationName
        : "UnknownOperation";
    const operationName =
      def.operationName ??
      (typeof graphqlOperationName === "string"
        ? graphqlOperationName
        : graphqlOperationName.toString());
    const operationType: GraphQLOperationType =
      def.operationType ?? toGraphQLOperationType(info.operationType);

    descriptors.push({
      endpoint: getGraphQLEndpoint(primary as GraphqlHandlerLike),
      graphqlOperationName,
      group: def.group,
      operationName,
      operationType,
      type: "graphql",
      variants,
    });
  }

  mockRegistry.register(...descriptors);
  void eagerCaptureDefaultResponses(descriptors);

  return buildOperationHandles(descriptors) as unknown as OperationHandlesFor<Defs>;
};
