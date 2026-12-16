import { delay, HttpResponse, http } from "msw";
import { mockRegistry } from "#/registry/registry";
import type { GraphQLMockDescriptor, RestMockDescriptor } from "#/registry/types";
import { defaultConfig, useMockStore } from "#/store/store";
import type { OperationMockConfig } from "#/store/types";
import { graphql } from "#/test-utils/graphql";
import { mswHasGraphqlSubpath } from "#/test-utils/msw-exports";
import { createDynamicHandler } from "./create-handler";

vi.mock("msw", async (importOriginal) => {
  const actual = await importOriginal<typeof import("msw")>();
  return {
    ...actual,
    delay: vi.fn(() => Promise.resolve()),
    // MSW 3 has no root `graphql`; keep the key so partial mocks stay quiet.
    graphql: (actual as { graphql?: unknown }).graphql,
  };
});

const restDescriptor = (overrides: Partial<RestMockDescriptor> = {}): RestMockDescriptor => ({
  method: "get",
  operationName: "GET /api/users",
  path: "http://localhost/api/users",
  type: "rest",
  variants: [
    {
      handler: http.get("http://localhost/api/users", () => HttpResponse.json({ users: [1, 2] })),
      id: "variant-0",
      label: "Default",
    },
  ],
  ...overrides,
});

const graphqlDescriptor = (
  overrides: Partial<GraphQLMockDescriptor> = {}
): GraphQLMockDescriptor => ({
  endpoint: "*",
  graphqlOperationName: "GetPancham",
  operationName: "GetPancham",
  operationType: "query",
  type: "graphql",
  variants: [
    {
      handler: graphql.query("GetPancham", () => HttpResponse.json({ data: { name: "Pancham" } })),
      id: "variant-0",
      label: "Default",
    },
  ],
  ...overrides,
});

const configure = (operationName: string, config: Partial<OperationMockConfig> = {}) => {
  useMockStore.setState((state) => ({
    operations: {
      ...state.operations,
      [operationName]: { ...defaultConfig, enabled: true, ...config },
    },
  }));
};

/**
 * Run a handler against a request the way MSW would, returning the mocked response.
 *
 * MSW 2.0.0 types omit `requestId` on `run`; 2.13+ and 3.x require it. Pass it at
 * runtime for newer majors, but type the call ourselves so oldest peer typecheck
 * stays green (2.0.0 runtime only reads `request` / `resolutionContext`).
 */
const run = async (handler: ReturnType<typeof createDynamicHandler>, request: Request) => {
  const result = await (
    handler as unknown as {
      run: (args: { request: Request; requestId: string }) => Promise<{
        response?: Response;
      } | null>;
    }
  ).run({ request, requestId: "test" });
  return result?.response ?? null;
};

const restRequest = () => new Request("http://localhost/api/users");

/**
 * What the panel holds for the mock, as `[variant id, what it gave]` pairs.
 * The headers are left out: `ownHeadersFor` reads them.
 */
const capturedFor = (operationName: string) =>
  [...(useMockStore.getState().capturedResponseData.get(operationName) ?? [])].map(
    ([variantId, { headers: _headers, ...answer }]): [string, typeof answer] => [variantId, answer]
  );

/** The headers the panel holds as the handler's own, for a variant of the mock. */
const ownHeadersFor = (operationName: string, variantId = "variant-0") =>
  useMockStore.getState().capturedResponseData.get(operationName)?.get(variantId)?.headers;

const graphqlRequest = (operationName: string) =>
  new Request("http://localhost/graphql", {
    body: JSON.stringify({
      operationName,
      query: `query ${operationName} { pokemon { name } }`,
    }),
    headers: { "content-type": "application/json" },
    method: "POST",
  });

describe("createDynamicHandler", () => {
  beforeEach(() => {
    for (const descriptor of mockRegistry.getAll()) {
      mockRegistry.unregister(descriptor.operationName);
    }
    useMockStore.setState({ capturedResponseData: new Map(), operations: {} });
    vi.mocked(delay).mockClear();
  });

  describe("GraphQL matching", () => {
    it("matches the handler's operation name when the display name is overridden", async () => {
      const descriptor = graphqlDescriptor({ operationName: "Pancham (custom)" });
      configure("Pancham (custom)");

      const response = await run(createDynamicHandler(descriptor), graphqlRequest("GetPancham"));

      expect(response).not.toBeNull();
      await expect(response?.json()).resolves.toStrictEqual({ data: { name: "Pancham" } });
    });

    it("does not match a request for the display name", async () => {
      const descriptor = graphqlDescriptor({ operationName: "Pancham (custom)" });
      configure("Pancham (custom)");

      const response = await run(createDynamicHandler(descriptor), graphqlRequest("PanchamCustom"));

      expect(response).toBeNull();
    });
  });

  describe("catch-all handlers", () => {
    it("serves every method for an http.all mock", async () => {
      const descriptor = restDescriptor({
        method: "all",
        variants: [
          {
            handler: http.all("http://localhost/api/users", () => HttpResponse.json({ ok: true })),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName);

      const response = await run(
        createDynamicHandler(descriptor),
        new Request("http://localhost/api/users", { method: "POST" })
      );

      await expect(response?.json()).resolves.toStrictEqual({ ok: true });
    });

    it("serves mutations for a graphql.operation mock", async () => {
      const descriptor = graphqlDescriptor({
        graphqlOperationName: /.*/u,
        operationName: "Any operation",
        operationType: "operation",
        variants: [
          {
            handler: graphql.operation(() => HttpResponse.json({ data: { ok: true } })),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName);

      const response = await run(
        createDynamicHandler(descriptor),
        new Request("http://localhost/graphql", {
          body: JSON.stringify({ query: "mutation SaveUser { save }" }),
          headers: { "content-type": "application/json" },
          method: "POST",
        })
      );

      await expect(response?.json()).resolves.toStrictEqual({ data: { ok: true } });
    });

    it("does not attach MSW 3 subscription siblings for graphql.operation mocks", () => {
      const siblingSymbols = (value: object) =>
        Object.getOwnPropertySymbols(value).filter(
          (symbol) => symbol.description === "kSiblingHandlers"
        );
      const userHandler = graphql.operation(() => HttpResponse.json({ data: { ok: true } }));
      const descriptor = graphqlDescriptor({
        graphqlOperationName: /.*/u,
        operationName: "Any operation",
        operationType: "operation",
        variants: [{ handler: userHandler, id: "variant-0", label: "Default" }],
      });

      // Guard the premise: MSW 3 attaches the sibling to the user's handler, MSW 2
      // has none. If MSW renames the symbol this fails instead of passing vacuously.
      expect(siblingSymbols(userHandler)).toHaveLength(mswHasGraphqlSubpath() ? 1 : 0);
      expect(siblingSymbols(createDynamicHandler(descriptor))).toHaveLength(0);
    });
  });

  describe("status code override", () => {
    it("applies a valid status override", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { statusCode: 201 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(201);
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("ignores a status override outside the range a Response can represent", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { statusCode: 2 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(200);
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("keeps a non-JSON body when only the status is overridden", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => HttpResponse.text("hello")),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName, { statusCode: 202 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(202);
      expect(response?.headers.get("content-type")).toContain("text/plain");
      await expect(response?.text()).resolves.toBe("hello");
    });

    it("returns an empty body for null-body statuses", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { statusCode: 204 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(204);
      await expect(response?.text()).resolves.toBe("");
    });
  });

  describe("delay", () => {
    it("does not call msw delay when delay is 0", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { delay: 0 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(delay).not.toHaveBeenCalled();
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("awaits msw delay with the configured milliseconds", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { delay: 250 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(delay).toHaveBeenCalledOnce();
      expect(delay).toHaveBeenCalledWith(250);
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });
  });

  describe("a change made while a delayed answer waits", () => {
    const twoVariants = (calls: string[] = []) =>
      restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => {
              calls.push("variant-0");
              return HttpResponse.json({ users: [1, 2] });
            }),
            id: "variant-0",
            label: "Default",
          },
          {
            handler: http.get("http://localhost/api/users", () => {
              calls.push("variant-1");
              return HttpResponse.text("Not found", { status: 404 });
            }),
            id: "variant-1",
            label: "Not found",
          },
        ],
      });

    /** Answers a request with a delay set, and makes `change` while the answer waits. */
    const answerWhile = async (
      descriptor: RestMockDescriptor,
      change: (store: ReturnType<typeof useMockStore.getState>) => void
    ) => {
      configure(descriptor.operationName, { delay: 250 });
      vi.mocked(delay).mockImplementationOnce(async () => {
        change(useMockStore.getState());
        await Promise.resolve();
      });
      return await run(createDynamicHandler(descriptor), restRequest());
    };

    it("leaves the request to the network when the mock is switched off", async () => {
      const calls: string[] = [];
      const descriptor = twoVariants(calls);

      const response = await answerWhile(descriptor, (store) =>
        store.setEnabled(descriptor.operationName, false)
      );

      expect(response?.headers.get("x-msw-intention")).toBe("passthrough");
      expect(calls).toStrictEqual([]);
    });

    it("leaves the request to the network when the mock is removed", async () => {
      const descriptor = twoVariants();

      const response = await answerWhile(descriptor, () =>
        useMockStore.setState({ operations: {} })
      );

      expect(response?.headers.get("x-msw-intention")).toBe("passthrough");
    });

    it("answers with an error that was forced", async () => {
      const calls: string[] = [];
      const descriptor = twoVariants(calls);

      const response = await answerWhile(descriptor, (store) =>
        store.setErrorOverride(descriptor.operationName, 500)
      );

      expect(response?.status).toBe(500);
      expect(calls).toStrictEqual([]);
    });

    it("answers with the handler once a forced error is taken away", async () => {
      const descriptor = twoVariants();
      configure(descriptor.operationName, { delay: 250, errorOverride: 500 });
      vi.mocked(delay).mockImplementationOnce(async () => {
        useMockStore.getState().setErrorOverride(descriptor.operationName, null);
        await Promise.resolve();
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(200);
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("answers with the variant that was picked, and tells the panel it was that one", async () => {
      const calls: string[] = [];
      const descriptor = twoVariants(calls);

      const response = await answerWhile(descriptor, (store) =>
        store.setActiveVariant(descriptor.operationName, "variant-1")
      );

      expect(response?.status).toBe(404);
      await expect(response?.text()).resolves.toBe("Not found");
      expect(calls).toStrictEqual(["variant-1"]);
      expect(capturedFor(descriptor.operationName)).toStrictEqual([
        ["variant-1", { json: null, status: 404 }],
      ]);
    });

    it("applies a status, a header and a body that were set", async () => {
      const descriptor = twoVariants();

      const response = await answerWhile(descriptor, (store) => {
        store.setStatusCode(descriptor.operationName, 201);
        store.setCustomHeaders(descriptor.operationName, '{"x-late":"1"}');
        store.setCustomJsonOverride(descriptor.operationName, '{"users":[]}', "variant-0");
      });

      expect(response?.status).toBe(201);
      expect(response?.headers.get("x-late")).toBe("1");
      await expect(response?.json()).resolves.toStrictEqual({ users: [] });
    });

    it("waits once, for the delay that was set when the request came", async () => {
      const descriptor = twoVariants();

      const response = await answerWhile(descriptor, (store) =>
        store.setDelay(descriptor.operationName, 5000)
      );

      expect(delay).toHaveBeenCalledOnce();
      expect(delay).toHaveBeenCalledWith(250);
      expect(response?.status).toBe(200);
    });
  });

  describe("JSON override", () => {
    it("replaces the body with a valid JSON override", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { customJsonOverride: '{"users":[]}' });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      await expect(response?.json()).resolves.toStrictEqual({ users: [] });
    });

    it("applies an override written for the variant that answers", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, {
        customJsonOverride: '{"users":[]}',
        customJsonOverrideVariantId: "variant-0",
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      await expect(response?.json()).resolves.toStrictEqual({ users: [] });
    });

    it("leaves out an override written for a variant that no longer answers", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, {
        activeVariantId: "renamed-since",
        customJsonOverride: '{"users":[]}',
        customJsonOverrideVariantId: "renamed-since",
        statusCode: 201,
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(201);
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("leaves out a status and headers written for a variant that no longer answers", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, {
        activeVariantId: "renamed-since",
        customHeaders: '{"x-old":"1"}',
        customHeadersVariantId: "renamed-since",
        statusCode: 404,
        statusCodeVariantId: "renamed-since",
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(200);
      expect(response?.headers.get("x-old")).toBeNull();
      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("applies a status and headers written for the variant that answers", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, {
        customHeaders: '{"x-mine":"1"}',
        customHeadersVariantId: "variant-0",
        statusCode: 404,
        statusCodeVariantId: "variant-0",
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(404);
      expect(response?.headers.get("x-mine")).toBe("1");
    });

    it("leaves out one override and applies another, each by the variant it was written for", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, {
        activeVariantId: "renamed-since",
        customHeaders: '{"x-mine":"1"}',
        customHeadersVariantId: "variant-0",
        statusCode: 404,
        statusCodeVariantId: "renamed-since",
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(200);
      expect(response?.headers.get("x-mine")).toBe("1");
    });

    it("falls back to the handler body when the override is not valid JSON", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { customJsonOverride: "{not json" });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });
  });

  describe("handler options", () => {
    it("preserves `once` from the user's handler", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => HttpResponse.json({ n: 1 }), {
              once: true,
            }),
            id: "variant-0",
            label: "Default",
            options: { once: true },
          },
        ],
      });
      configure(descriptor.operationName);
      const handler = createDynamicHandler(descriptor);

      const first = await run(handler, restRequest());
      const second = await run(handler, restRequest());

      await expect(first?.json()).resolves.toStrictEqual({ n: 1 });
      expect(second).toBeNull();
    });

    it("scopes GraphQL handlers to their graphql.link endpoint", async () => {
      const descriptor = graphqlDescriptor({ endpoint: "http://api.example.com/graphql" });
      configure(descriptor.operationName);
      const handler = createDynamicHandler(descriptor);

      const other = new Request("http://elsewhere.test/graphql", {
        body: JSON.stringify({ operationName: "GetPancham", query: "query GetPancham { id }" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const scoped = new Request("http://api.example.com/graphql", {
        body: JSON.stringify({ operationName: "GetPancham", query: "query GetPancham { id }" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });

      expect(await run(handler, other)).toBeNull();
      expect(await run(handler, scoped)).not.toBeNull();
    });

    it("supports RegExp paths", async () => {
      const path = /\/api\/users\/\d+$/u;
      const descriptor = restDescriptor({
        operationName: "GET user by id",
        path,
        variants: [
          {
            handler: http.get(path, () => HttpResponse.json({ id: 42 })),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName);

      const response = await run(
        createDynamicHandler(descriptor),
        new Request("http://localhost/api/users/42")
      );

      await expect(response?.json()).resolves.toStrictEqual({ id: 42 });
    });
  });

  describe("REST", () => {
    it("falls back to the first variant when the selected id is unknown", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { activeVariantId: "variant-from-an-older-version" });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("returns the handler response when enabled", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName);

      const response = await run(createDynamicHandler(descriptor), restRequest());

      await expect(response?.json()).resolves.toStrictEqual({ users: [1, 2] });
    });

    it("passes through when the operation is disabled", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName, { enabled: false });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      // MSW represents passthrough as a 302 to the "mswjs.io/passthrough" sentinel.
      expect(response?.headers.get("x-msw-intention")).toBe("passthrough");
    });

    it("passes through when the operation has no saved configuration", async () => {
      const response = await run(createDynamicHandler(restDescriptor()), restRequest());

      expect(response?.headers.get("x-msw-intention")).toBe("passthrough");
    });

    it("passes through when the operation has no variants", async () => {
      const descriptor = restDescriptor({ variants: [] });
      configure(descriptor.operationName);

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("x-msw-intention")).toBe("passthrough");
    });
  });

  describe("descriptors that cannot be served", () => {
    it("refuses a GraphQL operation with no variants", () => {
      expect(() => createDynamicHandler(graphqlDescriptor({ variants: [] }))).toThrow(
        'GraphQL operation "GetPancham" needs a GraphQL handler variant'
      );
    });

    it("refuses a GraphQL operation whose variant is a REST handler", () => {
      const descriptor = graphqlDescriptor({ variants: restDescriptor().variants });

      expect(() => createDynamicHandler(descriptor)).toThrow(
        'GraphQL operation "GetPancham" needs a GraphQL handler variant'
      );
    });

    it("refuses a descriptor that is neither REST nor GraphQL", () => {
      const descriptor = { ...restDescriptor(), type: "soap" } as unknown as RestMockDescriptor;

      expect(() => createDynamicHandler(descriptor)).toThrow(
        "Unknown descriptor type for operation: GET /api/users"
      );
    });
  });

  describe("non-JSON and streaming responses", () => {
    /** A server-sent-events body that never ends. */
    const neverEndingStream = () =>
      restDescriptor({
        variants: [
          {
            handler: http.get(
              "http://localhost/api/users",
              () =>
                new HttpResponse(
                  new ReadableStream({
                    start(controller) {
                      controller.enqueue(new TextEncoder().encode("data: hello\n\n"));
                    },
                  }),
                  { headers: { "content-type": "text/event-stream" } }
                )
            ),
            id: "variant-0",
            label: "Default",
          },
        ],
      });

    it("hands a non-JSON response on as the very object the handler returned", async () => {
      const original = HttpResponse.text("hello");
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => original),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName, {});

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response).toBe(original);
    });

    it("returns a never-ending stream without waiting for it to finish", async () => {
      const descriptor = neverEndingStream();
      configure(descriptor.operationName);

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("content-type")).toBe("text/event-stream");
      expect(capturedFor(descriptor.operationName)).toStrictEqual([
        ["variant-0", { json: null, status: 200 }],
      ]);
    });

    it("returns a never-ending stream with a status override", async () => {
      const descriptor = neverEndingStream();
      configure(descriptor.operationName, { statusCode: 202 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(202);
    });

    it("still captures JSON responses for the editor", async () => {
      const descriptor = restDescriptor();
      configure(descriptor.operationName);

      // The body is copied for the editor as the client reads it.
      const response = await run(createDynamicHandler(descriptor), restRequest());
      await response?.text();

      const captured = capturedFor(descriptor.operationName);
      expect(captured.map(([variantId]) => variantId)).toStrictEqual(["variant-0"]);
      expect(JSON.parse(captured[0]?.[1].json ?? "null")).toStrictEqual({ users: [1, 2] });
    });

    it("does not leave one variant's JSON for the editor once another answers without JSON", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => HttpResponse.json({ id: 1 })),
            id: "variant-0",
            label: "Default",
          },
          {
            handler: http.get("http://localhost/api/users", () =>
              HttpResponse.text("Not found", { status: 404 })
            ),
            id: "not-found",
            label: "Not found",
          },
        ],
      });
      const handler = createDynamicHandler(descriptor);
      const captured = () => capturedFor(descriptor.operationName);
      configure(descriptor.operationName);
      const first = await run(handler, restRequest());
      await first?.text();
      expect(captured()).toStrictEqual([["variant-0", { json: '{\n  "id": 1\n}', status: 200 }]]);

      configure(descriptor.operationName, { activeVariantId: "not-found" });
      const second = await run(handler, restRequest());

      await expect(second?.text()).resolves.toBe("Not found");
      // Each variant holds its own: the editor shows the selected one's.
      expect(captured()).toStrictEqual([
        ["variant-0", { json: '{\n  "id": 1\n}', status: 200 }],
        ["not-found", { json: null, status: 404 }],
      ]);
    });

    it("keeps what the selected variant gave when a slow answer of the one before arrives", async () => {
      let answerSlowly: () => void = () => undefined;
      const slow = new Promise<void>((resolve) => {
        answerSlowly = resolve;
      });
      let asked: () => void = () => undefined;
      const defaultWasAsked = new Promise<void>((resolve) => {
        asked = resolve;
      });
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", async () => {
              asked();
              await slow;
              return HttpResponse.json({ id: 1 });
            }),
            id: "variant-0",
            label: "Default",
          },
          {
            handler: http.get("http://localhost/api/users", () =>
              HttpResponse.text("Not found", { status: 404 })
            ),
            id: "not-found",
            label: "Not found",
          },
        ],
      });
      const handler = createDynamicHandler(descriptor);
      configure(descriptor.operationName);
      const first = run(handler, restRequest());
      await defaultWasAsked;

      configure(descriptor.operationName, { activeVariantId: "not-found" });
      await run(handler, restRequest());
      answerSlowly();
      await (await first)?.text();

      expect(capturedFor(descriptor.operationName)).toStrictEqual([
        ["not-found", { json: null, status: 404 }],
        ["variant-0", { json: '{\n  "id": 1\n}', status: 200 }],
      ]);
    });

    it("notes an answer without JSON, and the handler's own status, when a status override is set", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => HttpResponse.text("Not found")),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName, { statusCode: 404 });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(404);
      expect(capturedFor(descriptor.operationName)).toStrictEqual([
        ["variant-0", { json: null, status: 200 }],
      ]);
    });

    it("tells the panel the handler's status before the client has read the body", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () =>
              HttpResponse.json({ id: 3 }, { status: 201 })
            ),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName);

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(capturedFor(descriptor.operationName)).toStrictEqual([["variant-0", { status: 201 }]]);

      await response?.text();

      expect(capturedFor(descriptor.operationName)).toStrictEqual([
        ["variant-0", { json: '{\n  "id": 3\n}', status: 201 }],
      ]);
    });

    it("tells the panel the handler's own headers, not the ones set in the panel", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            // A plain Response: what MSW's own helpers add to the headers differs by version.
            handler: http.get(
              "http://localhost/api/users",
              () =>
                new Response("a,b", {
                  headers: { "content-type": "text/csv", "x-total-count": "2" },
                })
            ),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName, {
        customHeaders: '{"x-total-count":"9","x-added":"1"}',
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("x-total-count")).toBe("9");
      expect(response?.headers.get("x-added")).toBe("1");
      expect(ownHeadersFor(descriptor.operationName)).toStrictEqual([
        ["content-type", "text/csv"],
        ["x-total-count", "2"],
      ]);
    });

    it("lists a header the handler sends twice as two headers", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => {
              const headers = new Headers({ "content-type": "text/plain" });
              headers.append("set-cookie", "a=1");
              headers.append("set-cookie", "b=2");
              return new HttpResponse("ok", { headers });
            }),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName);

      await run(createDynamicHandler(descriptor), restRequest());

      expect(ownHeadersFor(descriptor.operationName)).toStrictEqual([
        ["content-type", "text/plain"],
        ["set-cookie", "a=1"],
        ["set-cookie", "b=2"],
      ]);
    });

    it("tells the panel nothing of a handler it does not ask: a forced error, a mock switched off", async () => {
      const descriptor = restDescriptor();
      const handler = createDynamicHandler(descriptor);

      configure(descriptor.operationName, { errorOverride: 500 });
      await run(handler, restRequest());
      configure(descriptor.operationName, { enabled: false });
      await run(handler, restRequest());

      expect(capturedFor(descriptor.operationName)).toStrictEqual([]);
    });

    it("tells the panel nothing of a handler that answers with a network error", async () => {
      const descriptor = restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () => HttpResponse.error()),
            id: "variant-0",
            label: "Default",
          },
        ],
      });
      configure(descriptor.operationName, { statusCode: 404 });

      await run(createDynamicHandler(descriptor), restRequest());

      expect(capturedFor(descriptor.operationName)).toStrictEqual([]);
    });
  });

  describe("headers override", () => {
    const withHeaders = () =>
      restDescriptor({
        variants: [
          {
            handler: http.get("http://localhost/api/users", () =>
              HttpResponse.json({ users: [] }, { headers: { "x-request-id": "abc" } })
            ),
            id: "variant-0",
            label: "Default",
          },
        ],
      });

    it("merges overrides into the handler's headers", async () => {
      const descriptor = withHeaders();
      configure(descriptor.operationName, {
        customHeaders: JSON.stringify({ "x-extra": "1" }),
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("x-request-id")).toBe("abc");
      expect(response?.headers.get("x-extra")).toBe("1");
      expect(response?.headers.get("content-type")).toContain("application/json");
    });

    it("replaces a header the override lists", async () => {
      const descriptor = withHeaders();
      configure(descriptor.operationName, {
        customHeaders: JSON.stringify({ "x-request-id": "override" }),
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("x-request-id")).toBe("override");
    });

    it("skips an invalid header name instead of failing the response", async () => {
      const descriptor = withHeaders();
      configure(descriptor.operationName, {
        customHeaders: JSON.stringify({ "bad header": "x", "x-extra": "1" }),
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.status).toBe(200);
      expect(response?.headers.get("x-extra")).toBe("1");
      await expect(response?.json()).resolves.toStrictEqual({ users: [] });
    });

    const withLength = () =>
      restDescriptor({
        variants: [
          {
            handler: http.get(
              "http://localhost/api/users",
              () =>
                new HttpResponse('{"users":[]}', {
                  headers: { "content-length": "12", "content-type": "application/json" },
                })
            ),
            id: "variant-0",
            label: "Default",
          },
        ],
      });

    it("ignores a content-length in the override, so the length stays the body's", async () => {
      const descriptor = withLength();
      configure(descriptor.operationName, {
        customHeaders: JSON.stringify({ "Content-Length": "999", "x-extra": "1" }),
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("content-length")).toBe("12");
      expect(response?.headers.get("x-extra")).toBe("1");
      await expect(response?.text()).resolves.toBe('{"users":[]}');
    });

    it("ignores a content-length in the override next to a JSON override", async () => {
      const descriptor = withLength();
      configure(descriptor.operationName, {
        customHeaders: JSON.stringify({ "content-length": "999" }),
        customJsonOverride: '{"a":2}',
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("content-length")).not.toBe("999");
      await expect(response?.text()).resolves.toBe('{"a":2}');
    });

    it("keeps a content-type from the override next to a JSON override", async () => {
      const descriptor = withHeaders();
      configure(descriptor.operationName, {
        customHeaders: JSON.stringify({ "content-type": "text/csv" }),
        customJsonOverride: '{"a":2}',
      });

      const response = await run(createDynamicHandler(descriptor), restRequest());

      expect(response?.headers.get("content-type")).toBe("text/csv");
      await expect(response?.text()).resolves.toBe('{"a":2}');
    });
  });
});
