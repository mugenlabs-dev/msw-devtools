import { HttpResponse, http } from "msw";
import type { graphql as mswGraphql } from "msw/graphql";
import { graphql } from "#/test-utils/graphql";

import type { registerGraphqlMocks, registerRestMocks } from "./registry";
import type { ResponseSchema } from "./response-schema";

type GraphQLQueryHandler = ReturnType<ReturnType<typeof mswGraphql.link>["query"]>;

describe("operation handles", () => {
  let registerRest: typeof registerRestMocks;
  let registerGraphql: typeof registerGraphqlMocks;

  beforeEach(async () => {
    vi.resetModules();
    const mod = await import("./registry");
    registerRest = mod.registerRestMocks;
    registerGraphql = mod.registerGraphqlMocks;
  });

  describe("registerRestMocks", () => {
    it("returns handles matching explicit operationName", () => {
      const handles = registerRest({
        handler: http.get("https://pokeapi.co/api/v2/pokemon/6", () => HttpResponse.json({})),
        operationName: "GET Charizard",
      });

      expect(handles).toHaveLength(1);
      expect(handles[0].operationName).toBe("GET Charizard");
      // Indexable by operation name
      expect(handles["GET Charizard"].operationName).toBe("GET Charizard");
    });

    it("returns handles matching the auto-derived name (METHOD /path)", () => {
      const handles = registerRest({
        handler: http.get("https://api.example.com/users", () => HttpResponse.json({})),
      });

      expect(handles[0].operationName).toBe("GET /users");
    });

    it("supports array destructuring in registration order", () => {
      const [charizard, gengar] = registerRest(
        {
          handler: http.get("https://pokeapi.co/api/v2/pokemon/6", () => HttpResponse.json({})),
          operationName: "GET Charizard",
        },
        {
          handler: http.get("https://pokeapi.co/api/v2/pokemon/94", () => HttpResponse.json({})),
          operationName: "GET Gengar",
        }
      );

      expect(charizard.operationName).toBe("GET Charizard");
      expect(gengar.operationName).toBe("GET Gengar");
    });
  });

  describe("registerGraphqlMocks", () => {
    it("returns handles matching the auto-derived operationName", () => {
      const handles = registerGraphql({
        handler: graphql.query("GetPancham", () => HttpResponse.json({ data: {} })),
      });

      expect(handles[0].operationName).toBe("GetPancham");
      expect(handles.GetPancham.operationName).toBe("GetPancham");
    });

    it("rejects an http handler when it is registered, not when the worker starts", () => {
      expect(() =>
        registerGraphql({
          // @ts-expect-error -- an http.* handler is not a GraphQL handler
          handler: http.get("https://api.example.com/users", () => HttpResponse.json({})),
        })
      ).toThrow(
        /registerGraphqlMocks needs GraphQL handlers.*GET https:\/\/api\.example\.com\/users/u
      );
    });

    it("rejects an http handler hidden among GraphQL variants", () => {
      expect(() =>
        registerGraphql({
          variants: [
            graphql.query("GetPancham", () => HttpResponse.json({ data: {} })),
            // The test helper's `graphql` is untyped, so only the runtime check applies here.
            http.get("https://api.example.com/users", () => HttpResponse.json({})),
          ],
        })
      ).toThrow(/registerGraphqlMocks needs GraphQL handlers/u);
    });

    it("rejects a subscription handler", () => {
      const handler = graphql.query("OnPancham", () => HttpResponse.json({ data: {} }));
      Object.assign(handler.info, { operationType: "subscription" });

      expect(() => registerGraphql({ handler })).toThrow(
        /GraphQL subscriptions are not supported/u
      );
    });

    it("rejects a GraphQL handler registered as a REST mock", () => {
      expect(() =>
        registerRest({
          // The test helper's `graphql` is untyped, so only the runtime check applies here.
          handler: graphql.query("GetPancham", () => HttpResponse.json({ data: {} })),
        })
      ).toThrow(/registerRestMocks needs http\.\* handlers.*use registerGraphqlMocks/u);
    });

    it("does not accept a GraphQL handler as a REST mock", () => {
      // Compile-time only: the call is never made.
      const check = (handler: GraphQLQueryHandler) =>
        registerRest({
          // @ts-expect-error -- a GraphQL handler is not an http.* handler
          handler,
        });
      expect(check).toBeTypeOf("function");
    });

    it("returns handles matching an explicit operationName override", () => {
      const handles = registerGraphql({
        handler: graphql.query("GetPancham", () => HttpResponse.json({ data: {} })),
        operationName: "Pancham (custom)",
      });

      expect(handles[0].operationName).toBe("Pancham (custom)");
    });

    it("keeps the handler's GraphQL operation name when the display name is overridden", async () => {
      const { mockRegistry } = await import("./registry");
      registerGraphql({
        handler: graphql.query("GetPancham", () => HttpResponse.json({ data: {} })),
        operationName: "Pancham (custom)",
      });

      const descriptor = mockRegistry.get("Pancham (custom)");
      expect(descriptor?.type).toBe("graphql");
      expect(
        descriptor && "graphqlOperationName" in descriptor && descriptor.graphqlOperationName
      ).toBe("GetPancham");
    });
  });

  describe("useMockRefetch-relevant name extraction", () => {
    it("a handle carries the exact registered name (so useMockRefetch matches events)", () => {
      const [sylveon] = registerRest({
        handler: http.get("https://pokeapi.co/api/v2/pokemon/700", () => HttpResponse.json({})),
        operationName: "GET Sylveon",
      });

      // useMockRefetch reads `.operationName` off a handle; passing the handle
      // must be equivalent to passing the raw string.
      const extract = (operation: string | { operationName: string }): string =>
        typeof operation === "string" ? operation : operation.operationName;

      expect(extract(sylveon)).toBe("GET Sylveon");
      expect(extract("GET Sylveon")).toBe(extract(sylveon));
    });
  });

  describe("handler metadata", () => {
    it("records handler options, RegExp paths and GraphQL endpoints on the descriptor", async () => {
      const { mockRegistry } = await import("./registry");
      const path = /\/api\/items\/\d+$/u;
      registerRest({
        handler: http.get(path, () => HttpResponse.json({}), { once: true }),
        operationName: "GET item",
      });
      registerGraphql({
        handler: graphql
          .link("https://api.example.com/graphql")
          .query("GetItem", () => HttpResponse.json({ data: {} })),
      });

      const rest = mockRegistry.get("GET item");
      expect(rest?.type === "rest" && rest.path).toBe(path);
      expect(rest?.variants[0].options).toStrictEqual({ once: true });

      const gql = mockRegistry.get("GetItem");
      expect(gql?.type === "graphql" && gql.endpoint).toBe("https://api.example.com/graphql");
    });

    it("derives a readable name for RegExp paths", () => {
      const [handle] = registerRest({
        handler: http.get(/\/api\/items$/u, () => HttpResponse.json({})),
      });
      expect(handle.operationName).toBe("GET /\\/api\\/items$/u");
    });
  });

  describe("literal typing", () => {
    it("keys handles by the explicit operation names", () => {
      const handles = registerRest(
        {
          handler: http.get("https://pokeapi.co/api/v2/pokemon/6", () => HttpResponse.json({})),
          operationName: "GET Charizard",
        },
        {
          handler: http.get("https://pokeapi.co/api/v2/pokemon/94", () => HttpResponse.json({})),
          operationName: "GET Gengar",
        }
      );

      expectTypeOf(handles[0].operationName).toEqualTypeOf<"GET Charizard">();
      expectTypeOf(handles[1].operationName).toEqualTypeOf<"GET Gengar">();
      expectTypeOf(handles["GET Gengar"].operationName).toEqualTypeOf<"GET Gengar">();
      // @ts-expect-error — a mistyped name is a compile-time error, not a runtime undefined
      expect(handles["GET Gangar"]).toBeUndefined();
    });

    it("falls back to string keys when a name is auto-derived", () => {
      const handles = registerRest({
        handler: http.get("https://api.example.com/users", () => HttpResponse.json({})),
      });

      expectTypeOf(handles[0].operationName).toEqualTypeOf<string>();
      expect(handles["GET /users"].operationName).toBe("GET /users");
    });
  });

  describe("variant ids", () => {
    const success = http.get("https://api.example.com/items", () => HttpResponse.json([1]));
    const empty = http.get("https://api.example.com/items", () => HttpResponse.json([]));

    it("derives ids from labels and keeps them stable across reordering", async () => {
      const { mockRegistry } = await import("./registry");
      registerRest({
        operationName: "GET items",
        variants: [success, { handler: empty, label: "Not Found (empty)" }],
      });
      const before = mockRegistry.get("GET items")?.variants.map((v) => v.id);

      registerRest({
        operationName: "GET items",
        variants: [{ handler: empty, label: "Not Found (empty)" }, success],
      });
      const after = mockRegistry.get("GET items")?.variants.map((v) => v.id);

      expect(before).toContain("not-found-empty");
      expect(new Set(after)).toStrictEqual(new Set(before));
    });

    it.each([
      {
        name: "the same label",
        twin: '"same!"',
        variants: [
          { handler: success, label: "Same" },
          { handler: empty, label: "same!" },
        ],
      },
      {
        name: "labels that differ only in an accent",
        twin: '"Caf"',
        variants: [
          { handler: success, label: "Café" },
          { handler: empty, label: "Caf" },
        ],
      },
      {
        name: "the same bare handler twice",
        twin: '"Variant 2"',
        variants: [success, success],
      },
      {
        name: "a label that an unlabelled variant is shown under",
        twin: '"Variant 2"',
        variants: [{ handler: success, label: "Variant 2" }, empty],
      },
    ])("warns about variants told apart only by their order: $name", ({ twin, variants }) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      registerRest({ operationName: "GET twins", variants });

      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0]?.[0]).toContain("GET https://api.example.com/items");
      expect(warn.mock.calls[0]?.[0]).toContain(twin);
      warn.mockRestore();
    });

    it("does not warn about variants with labels of their own", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      registerRest({
        operationName: "GET distinct",
        variants: [success, { handler: empty, label: "Empty" }, { handler: empty, label: "Error" }],
      });

      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it("suffixes duplicate ids within one operation", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { mockRegistry } = await import("./registry");
      registerRest({
        operationName: "GET dupes",
        variants: [
          { handler: success, label: "Same" },
          { handler: empty, label: "same!" },
        ],
      });
      expect(mockRegistry.get("GET dupes")?.variants.map((v) => v.id)).toStrictEqual([
        "same",
        "same-2",
      ]);
      warn.mockRestore();
    });
  });

  describe("catch-all handlers and name collisions", () => {
    it("keeps http.all as a handler for every method", async () => {
      const { mockRegistry } = await import("./registry");
      const [handle] = registerRest({
        handler: http.all("https://api.example.com/health", () => HttpResponse.json({})),
      });

      const descriptor = mockRegistry.get(handle.operationName);
      expect(handle.operationName).toBe("ALL /health");
      expect(descriptor?.type === "rest" && descriptor.method).toBe("all");
    });

    it("keeps graphql.operation as a handler for queries and mutations", async () => {
      const { mockRegistry } = await import("./registry");
      const [handle] = registerGraphql({
        handler: graphql.operation(() => HttpResponse.json({ data: {} })),
        operationName: "Any operation",
      });

      const descriptor = mockRegistry.get(handle.operationName);
      expect(descriptor?.type === "graphql" && descriptor.operationType).toBe("operation");
    });

    it("names a RegExp GraphQL handler after its pattern", () => {
      const [handle] = registerGraphql({
        handler: graphql.query(/^GetUser/u, () => HttpResponse.json({ data: {} })),
      });

      expect(handle.operationName).toBe("/^GetUser/u");
    });

    it("warns when a different request reuses a registered name", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      registerRest(
        { handler: http.get("https://a.example.com/users", () => HttpResponse.json({})) },
        { handler: http.get("https://b.example.com/users", () => HttpResponse.json({})) }
      );

      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0]?.[0]).toContain('"GET /users"');
      warn.mockRestore();
    });

    it("does not warn when the same request is registered again", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const def = { handler: http.get("/api/users", () => HttpResponse.json({})) };
      registerRest(def);
      registerRest(def);

      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });
  });

  describe("response schemas", () => {
    const schemaNamed = (vendor: string): ResponseSchema => ({
      "~standard": { validate: () => ({}), vendor, version: 1 },
    });

    it("gives the mock's schema to its single handler", async () => {
      const { mockRegistry } = await import("./registry");
      const schema = schemaNamed("user");

      registerRest({ handler: http.get("/api/user", () => HttpResponse.json({})), schema });

      expect(mockRegistry.get("GET /api/user")?.variants[0].schema).toBe(schema);
    });

    it("gives the mock's schema to every variant without one of its own", async () => {
      const { mockRegistry } = await import("./registry");
      const schema = schemaNamed("user");
      const errorSchema = schemaNamed("error");

      registerRest({
        operationName: "GET User",
        schema,
        variants: [
          http.get("/api/user", () => HttpResponse.json({ id: 1 })),
          { handler: http.get("/api/user", () => HttpResponse.json({ id: 2 })), label: "Other" },
          {
            handler: http.get("/api/user", () => HttpResponse.json({ error: "gone" })),
            label: "Gone",
            schema: errorSchema,
          },
        ],
      });

      expect(mockRegistry.get("GET User")?.variants.map((variant) => variant.schema)).toStrictEqual(
        [schema, schema, errorSchema]
      );
    });

    it("keeps a schema given to one variant away from the others", async () => {
      const { mockRegistry } = await import("./registry");
      const schema = schemaNamed("user");

      registerGraphql({
        variants: [
          { handler: graphql.query("GetUser", () => HttpResponse.json({ data: {} })), schema },
          {
            handler: graphql.query("GetUser", () => HttpResponse.json({ errors: [] })),
            label: "Failed",
          },
        ],
      });

      const variants = mockRegistry.get("GetUser")?.variants ?? [];
      expect(variants[0].schema).toBe(schema);
      expect(variants[1]).not.toHaveProperty("schema");
    });
  });

  describe("JSON editor prefill", () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    it("prefills from the selected variant", async () => {
      const { useMockStore } = await import("#/store/store");
      useMockStore.getState().setActiveVariant("GET /api/users", "empty");

      registerRest({
        operationName: "GET /api/users",
        variants: [
          {
            handler: http.get("/api/users", () => HttpResponse.json({ users: [1] })),
            label: "Default",
          },
          {
            handler: http.get("/api/users", () => HttpResponse.json({ users: [] })),
            label: "Empty",
          },
        ],
      });
      await flush();

      const captured = useMockStore.getState().capturedResponseData.get("GET /api/users");
      expect([...(captured?.keys() ?? [])]).toStrictEqual(["empty"]);
      expect(JSON.parse(captured?.get("empty")?.json ?? "null")).toStrictEqual({ users: [] });
      expect(captured?.get("empty")?.status).toBe(200);
    });

    it("notes a selected variant that does not answer with JSON", async () => {
      const { useMockStore } = await import("#/store/store");
      useMockStore.getState().setActiveVariant("GET /api/users", "not-found");

      registerRest({
        operationName: "GET /api/users",
        variants: [
          {
            handler: http.get("/api/users", () => HttpResponse.json({ users: [1] })),
            label: "Default",
          },
          {
            handler: http.get("/api/users", () => HttpResponse.text("Not found", { status: 404 })),
            label: "Not found",
          },
        ],
      });
      await flush();

      const captured = useMockStore.getState().capturedResponseData.get("GET /api/users");
      expect([...(captured?.keys() ?? [])]).toStrictEqual(["not-found"]);
      expect(captured?.get("not-found")).toMatchObject({ json: null, status: 404 });
      expect(new Headers(captured?.get("not-found")?.headers).get("content-type")).toBe(
        "text/plain"
      );
    });

    it("does not replace a body captured from a real request", async () => {
      const { useMockStore } = await import("#/store/store");
      useMockStore
        .getState()
        .setCapturedResponse("GET /api/posts", "default", { json: '{"real":true}' });

      registerRest({
        handler: http.get("/api/posts", () => HttpResponse.json({ real: false })),
        operationName: "GET /api/posts",
      });
      await flush();

      expect(
        useMockStore.getState().capturedResponseData.get("GET /api/posts")?.get("default")?.json
      ).toBe('{"real":true}');
    });

    it("keeps nothing for a mock that was removed while its handler ran", async () => {
      const { useMockStore } = await import("#/store/store");
      const { mockRegistry } = await import("./registry");

      registerRest({
        handler: http.get("/api/posts", () => HttpResponse.json({ posts: [] })),
        operationName: "GET /api/posts",
      });
      mockRegistry.unregister("GET /api/posts");
      await flush();

      expect(useMockStore.getState().capturedResponseData.has("GET /api/posts")).toBe(false);
    });

    it("prefills the selected variant when only another one has answered", async () => {
      const { useMockStore } = await import("#/store/store");
      useMockStore.getState().setActiveVariant("GET /api/users", "empty");
      useMockStore
        .getState()
        .setCapturedResponse("GET /api/users", "default", { json: '{"users":[1]}' });

      registerRest({
        operationName: "GET /api/users",
        variants: [
          {
            handler: http.get("/api/users", () => HttpResponse.json({ users: [1] })),
            label: "Default",
          },
          {
            handler: http.get("/api/users", () => HttpResponse.json({ users: [] })),
            label: "Empty",
          },
        ],
      });
      await flush();

      const captured = useMockStore.getState().capturedResponseData.get("GET /api/users");
      expect(captured?.get("default")?.json).toBe('{"users":[1]}');
      expect(JSON.parse(captured?.get("empty")?.json ?? "null")).toStrictEqual({ users: [] });
    });
  });
});
