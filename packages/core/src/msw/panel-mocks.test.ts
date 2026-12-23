import { HttpResponse, http } from "msw";
import type { mockRegistry as MockRegistry } from "#/registry/registry";
import type { useMockStore as UseMockStore } from "#/store/store";
import type { UnmockedRequest } from "#/store/types";
import { graphql } from "#/test-utils/graphql";

const ORIGIN = "https://api.example.com";

const restRequest = (overrides: Partial<UnmockedRequest> = {}): UnmockedRequest => ({
  count: 1,
  graphql: null,
  key: `GET ${ORIGIN}/api/users`,
  method: "GET",
  responseJson: JSON.stringify({ users: [{ id: 1 }] }, null, 2),
  status: 200,
  url: `${ORIGIN}/api/users`,
  ...overrides,
});

const graphqlRequest = (overrides: Partial<UnmockedRequest> = {}): UnmockedRequest => ({
  count: 1,
  graphql: { operationName: "GetTeam", operationType: "query" },
  key: `graphql query GetTeam ${ORIGIN}/graphql`,
  method: "POST",
  responseJson: JSON.stringify({ data: { team: [] } }, null, 2),
  status: 200,
  url: `${ORIGIN}/graphql`,
  ...overrides,
});

const graphqlPost = (query: string): Request =>
  new Request(`${ORIGIN}/graphql`, {
    body: JSON.stringify({ query }),
    headers: { "content-type": "application/json" },
    method: "POST",
  });

describe("panel-made mocks", () => {
  let panel: typeof import("./panel-mocks");
  let registry: typeof MockRegistry;
  let store: typeof UseMockStore;
  let registerRest: typeof import("#/registry/registry").registerRestMocks;
  let registerGraphql: typeof import("#/registry/registry").registerGraphqlMocks;
  let installedHandlerFor: typeof import("./create-handler").installedHandlerFor;

  /** Loads fresh modules, the way a page load does. Saved state in localStorage is kept. */
  const load = async (): Promise<void> => {
    vi.resetModules();
    panel = await import("./panel-mocks");
    ({ installedHandlerFor } = await import("./create-handler"));
    ({ useMockStore: store } = await import("#/store/store"));
    ({
      mockRegistry: registry,
      registerGraphqlMocks: registerGraphql,
      registerRestMocks: registerRest,
    } = await import("#/registry/registry"));
  };

  /** Puts a request in the unmocked list as the watcher would. */
  const list = (request: UnmockedRequest): string => {
    store.getState().recordUnmockedRequest(request);
    store.getState().setUnmockedResponse(request.key, request.status, request.responseJson);
    return request.key;
  };

  /** The answer the devtools give to a request, or undefined when no mock takes it. */
  const answerTo = async (request: Request): Promise<Response | undefined> => {
    for (const descriptor of registry.getAll()) {
      const handler = installedHandlerFor(descriptor) as unknown as {
        run: (args: { request: Request; requestId: string }) => Promise<{
          response?: Response;
        } | null>;
      };
      // biome-ignore lint/performance/noAwaitInLoops: MSW tries handlers one at a time, in order
      const result = await handler.run({ request: request.clone(), requestId: "test" });
      if (result?.response) {
        return result.response;
      }
    }
    return undefined;
  };

  beforeEach(async () => {
    localStorage.clear();
    await load();
  });

  describe("createPanelMock", () => {
    it("registers a mock named after the method and path, in the panel's group", () => {
      const name = panel.createPanelMock(list(restRequest()));

      expect(name).toBe("GET /api/users");
      expect(registry.get("GET /api/users")).toMatchObject({
        group: panel.PANEL_MOCK_GROUP,
        method: "get",
        path: `${ORIGIN}/api/users`,
        type: "rest",
      });
      expect(panel.isPanelMock("GET /api/users")).toBe(true);
    });

    it("switches the mock on and takes the request off the unmocked list", () => {
      const key = list(restRequest());

      panel.createPanelMock(key);

      expect(store.getState().operations["GET /api/users"].enabled).toBe(true);
      expect(store.getState().unmockedRequests.has(key)).toBe(false);
    });

    it("answers with the real answer the request last got", async () => {
      panel.createPanelMock(list(restRequest({ status: 201 })));

      const response = await answerTo(new Request(`${ORIGIN}/api/users?page=2`));

      expect(response?.status).toBe(201);
      expect(response?.headers.get("content-type")).toBe("application/json");
      await expect(response?.json()).resolves.toStrictEqual({ users: [{ id: 1 }] });
    });

    it.each([
      ["never answered", { responseJson: null, status: null }],
      ["answered without JSON", { responseJson: null, status: 404 }],
    ])("answers 200 with an empty object when the request %s", async (_what, answer) => {
      panel.createPanelMock(list(restRequest(answer)));

      const response = await answerTo(new Request(`${ORIGIN}/api/users`));

      expect(response?.status).toBe(200);
      await expect(response?.json()).resolves.toStrictEqual({});
    });

    it.each([
      ["brackets", "/page/Mercury_(planet)", "/page/Mercury_planet"],
      ["empty brackets", "/Products()", "/Products"],
      ["a plus sign", "/tags/c++", "/tags/ccc"],
      ["a colon", "/models/gemini:generate", "/models/gemini-other"],
      ["a star", "/files/*", "/files/report"],
      ["an escaped question mark", "/search/what%3F", "/search/wha"],
    ])("answers a URL with %s in its path, and no other URL", async (_what, path, other) => {
      const url = `${ORIGIN}${path}`;
      panel.createPanelMock(list(restRequest({ key: `GET ${url}`, url })));

      await expect(answerTo(new Request(url))).resolves.toBeInstanceOf(Response);
      await expect(answerTo(new Request(`${url}?page=2`))).resolves.toBeInstanceOf(Response);
      await expect(answerTo(new Request(`${ORIGIN}${other}`))).resolves.toBeUndefined();
      await expect(answerTo(new Request(`${url}/more`))).resolves.toBeUndefined();
    });

    it("keeps the method: a mock for a POST leaves a GET alone", async () => {
      panel.createPanelMock(list(restRequest({ key: `POST ${ORIGIN}/api/users`, method: "POST" })));

      expect(registry.get("POST /api/users")).toMatchObject({ method: "post" });
      await expect(answerTo(new Request(`${ORIGIN}/api/users`))).resolves.toBeUndefined();
      await expect(
        answerTo(new Request(`${ORIGIN}/api/users`, { method: "POST" }))
      ).resolves.toBeInstanceOf(Response);
    });

    it("saves the mock so a later page load can restore it", () => {
      panel.createPanelMock(list(restRequest()));

      expect(store.getState().panelMocks["GET /api/users"]).toStrictEqual({
        body: JSON.stringify({ users: [{ id: 1 }] }, null, 2),
        graphql: null,
        method: "GET",
        status: 200,
        url: `${ORIGIN}/api/users`,
      });
    });

    it("starts from default settings, not ones saved under the name before", () => {
      store.getState().setStatusCode("GET /api/users", 500);
      store.getState().setCustomJsonOverride("GET /api/users", '{"old":true}');

      panel.createPanelMock(list(restRequest()));

      expect(store.getState().operations["GET /api/users"]).toMatchObject({
        customJsonOverride: null,
        enabled: true,
        statusCode: null,
      });
    });

    it("uses the whole URL in the name when the short name is taken", () => {
      registerRest({ handler: http.get("/api/users", () => HttpResponse.json({})) });

      const name = panel.createPanelMock(list(restRequest()));

      expect(name).toBe(`GET ${ORIGIN}/api/users`);
      expect(panel.isPanelMock("GET /api/users")).toBe(false);
    });

    it("returns null for a request that is not listed", () => {
      expect(panel.createPanelMock("GET nowhere")).toBeNull();
      expect(registry.size).toBe(0);
    });

    it("tells the app to refetch the operation", async () => {
      const { onMockUpdate } = await import("#/adapter/event-bus");
      const listener = vi.fn();
      const stopListening = onMockUpdate(listener);

      panel.createPanelMock(list(restRequest()));
      stopListening();

      expect(listener).toHaveBeenCalledWith({
        changeType: "toggle",
        operationName: "GET /api/users",
      });
    });
  });

  describe("GraphQL requests", () => {
    const registerAppGraphqlMock = (): void => {
      registerGraphql({
        handler: graphql.query("GetUser", () => HttpResponse.json({ data: { user: null } })),
      });
    };

    it("cannot be mocked before the app has registered a GraphQL mock", () => {
      const request = graphqlRequest();

      expect(panel.whyNotMockable(request)).toMatch(/registerGraphqlMocks/u);
      expect(panel.createPanelMock(list(request))).toBeNull();
      expect(store.getState().unmockedRequests.has(request.key)).toBe(true);
    });

    it("cannot be mocked without an operation name", () => {
      registerAppGraphqlMock();
      const request = graphqlRequest({
        graphql: { operationName: null, operationType: "query" },
      });

      expect(panel.whyNotMockable(request)).toMatch(/no name/u);
      expect(panel.createPanelMock(list(request))).toBeNull();
    });

    it("says nothing against a REST request or a named GraphQL operation", () => {
      registerAppGraphqlMock();

      expect(panel.whyNotMockable(restRequest())).toBeNull();
      expect(panel.whyNotMockable(graphqlRequest())).toBeNull();
    });

    it("registers a GraphQL mock named after the operation", () => {
      registerAppGraphqlMock();

      const name = panel.createPanelMock(list(graphqlRequest()));

      expect(name).toBe("GetTeam");
      expect(registry.get("GetTeam")).toMatchObject({
        endpoint: `${ORIGIN}/graphql`,
        graphqlOperationName: "GetTeam",
        group: panel.PANEL_MOCK_GROUP,
        operationType: "query",
        type: "graphql",
      });
    });

    it("answers its own operation and leaves others at the same URL alone", async () => {
      registerAppGraphqlMock();
      panel.createPanelMock(list(graphqlRequest()));

      const response = await answerTo(graphqlPost("query GetTeam { team { id } }"));

      await expect(response?.json()).resolves.toStrictEqual({ data: { team: [] } });
      await expect(
        answerTo(graphqlPost("query GetOther { other { id } }"))
      ).resolves.toBeUndefined();
    });

    it("answers a GraphQL URL with pattern characters in it, and no other URL", async () => {
      registerAppGraphqlMock();
      const url = `${ORIGIN}/graphql/v1:batch`;
      const post = (to: string): Request =>
        new Request(to, {
          body: JSON.stringify({ query: "query GetTeam { team { id } }" }),
          headers: { "content-type": "application/json" },
          method: "POST",
        });
      panel.createPanelMock(list(graphqlRequest({ key: `graphql query GetTeam ${url}`, url })));

      await expect(answerTo(post(url))).resolves.toBeInstanceOf(Response);
      await expect(answerTo(post(`${ORIGIN}/graphql/v1-other`))).resolves.toBeUndefined();
    });

    it("answers with an empty data object when the request never answered", async () => {
      registerAppGraphqlMock();
      panel.createPanelMock(list(graphqlRequest({ responseJson: null, status: null })));

      const response = await answerTo(graphqlPost("query GetTeam { team { id } }"));

      await expect(response?.json()).resolves.toStrictEqual({ data: {} });
    });

    it("keeps a mutation a mutation", () => {
      registerAppGraphqlMock();

      panel.createPanelMock(
        list(
          graphqlRequest({
            graphql: { operationName: "AddMember", operationType: "mutation" },
            key: `graphql mutation AddMember ${ORIGIN}/graphql`,
          })
        )
      );

      expect(registry.get("AddMember")).toMatchObject({ operationType: "mutation" });
    });
  });

  describe("deletePanelMock", () => {
    it("removes the mock and what was saved for it", async () => {
      panel.createPanelMock(list(restRequest()));

      panel.deletePanelMock("GET /api/users");

      expect(registry.get("GET /api/users")).toBeUndefined();
      expect(store.getState().panelMocks).toStrictEqual({});
      expect(panel.isPanelMock("GET /api/users")).toBe(false);
      await expect(answerTo(new Request(`${ORIGIN}/api/users`))).resolves.toBeUndefined();
    });

    it("forgets its settings, what it answered with and its LIVE mark", () => {
      panel.createPanelMock(list(restRequest()));
      store.getState().setStatusCode("GET /api/users", 503);
      store.getState().setCapturedResponse("GET /api/users", "variant-0", { json: "{}" });
      store.getState().markOperationSeen("GET /api/users");

      panel.deletePanelMock("GET /api/users");

      expect(store.getState().operations).not.toHaveProperty("GET /api/users");
      expect(store.getState().capturedResponseData.has("GET /api/users")).toBe(false);
      expect(store.getState().seenOperations.has("GET /api/users")).toBe(false);
    });

    it("keeps an answer read after the delete away from the next mock of its name", async () => {
      const name = panel.createPanelMock(list(restRequest({ responseJson: '{"from":"old"}' })));
      const captured = () =>
        [...(store.getState().capturedResponseData.get(String(name))?.values() ?? [])].map(
          ({ json }) => JSON.parse(json ?? "null")
        );
      const lateBefore = await answerTo(new Request(`${ORIGIN}/api/users`));
      const lateAfter = await answerTo(new Request(`${ORIGIN}/api/users`));

      panel.deletePanelMock(String(name));
      await lateBefore?.text();
      expect(captured()).toStrictEqual([]);

      panel.createPanelMock(list(restRequest({ responseJson: '{"from":"new"}' })));
      await vi.waitFor(() => expect(captured()).toStrictEqual([{ from: "new" }]));
      await lateAfter?.text();

      expect(captured()).toStrictEqual([{ from: "new" }]);
    });

    it("leaves no settings behind for a mock the app registers under its name later", () => {
      panel.createPanelMock(list(restRequest()));
      store.getState().setErrorOverride("GET /api/users", 500);
      panel.deletePanelMock("GET /api/users");

      registerRest({ handler: http.get("/api/users", () => HttpResponse.json({})) });
      // What the running worker does for every registered mock.
      store.getState().syncWithRegistry(registry.getAll().map((mock) => mock.operationName));

      expect(store.getState().operations["GET /api/users"]).toMatchObject({
        enabled: false,
        errorOverride: null,
      });
    });

    it("stays deleted while saved mocks are restored on every registry change", () => {
      panel.createPanelMock(list(restRequest()));
      // What the running worker does.
      const stop = registry.subscribe(() => panel.restorePanelMocks());

      panel.deletePanelMock("GET /api/users");
      stop();

      expect(registry.get("GET /api/users")).toBeUndefined();
      expect(store.getState().panelMocks).toStrictEqual({});
    });

    it("leaves a mock the app registered alone", () => {
      registerRest({ handler: http.get("/api/users", () => HttpResponse.json({})) });

      panel.deletePanelMock("GET /api/users");

      expect(registry.get("GET /api/users")).toBeDefined();
    });

    it("leaves a mock the app registered under a panel-made mock's name alone", () => {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      panel.createPanelMock(list(restRequest()));
      registerRest({
        handler: http.get("/elsewhere", () => HttpResponse.json({})),
        operationName: "GET /api/users",
      });

      panel.deletePanelMock("GET /api/users");

      expect(panel.isPanelMock("GET /api/users")).toBe(false);
      expect(registry.get("GET /api/users")).toMatchObject({ path: "/elsewhere" });
    });
  });

  describe("restorePanelMocks", () => {
    it("keeps a saved mock saved while it is restored on every registry change", async () => {
      panel.createPanelMock(list(restRequest()));
      await load();
      // What the running worker does. Registering the mock is a registry change too.
      const stop = registry.subscribe(() => panel.restorePanelMocks());

      panel.restorePanelMocks();
      stop();

      expect(panel.isPanelMock("GET /api/users")).toBe(true);
      expect(store.getState().panelMocks).toHaveProperty(["GET /api/users"]);
    });

    it.each(["constructor", "__proto__", "toString", "PROPFIND"])(
      "answers every method when the saved method is %s, which MSW has no handler for",
      async (method) => {
        store.getState().addPanelMock("Odd", {
          body: '{"ok":true}',
          graphql: null,
          method,
          status: 200,
          url: `${ORIGIN}/api/odd`,
        });

        panel.restorePanelMocks();
        store.getState().setEnabled("Odd", true);

        expect(panel.isPanelMock("Odd")).toBe(true);
        const response = await answerTo(new Request(`${ORIGIN}/api/odd`, { method: "DELETE" }));
        await expect(response?.json()).resolves.toStrictEqual({ ok: true });
      }
    );

    it("registers a saved mock again after a page load, with its saved settings", async () => {
      panel.createPanelMock(list(restRequest()));
      store.getState().setStatusCode("GET /api/users", 503);
      await load();
      expect(registry.size).toBe(0);

      panel.restorePanelMocks();

      expect(panel.isPanelMock("GET /api/users")).toBe(true);
      const response = await answerTo(new Request(`${ORIGIN}/api/users`));
      expect(response?.status).toBe(503);
      await expect(response?.json()).resolves.toStrictEqual({ users: [{ id: 1 }] });
    });

    it("registers a saved mock once, however often it runs", async () => {
      panel.createPanelMock(list(restRequest()));
      await load();
      const listener = vi.fn();

      panel.restorePanelMocks();
      registry.subscribe(listener);
      panel.restorePanelMocks();

      expect(registry.size).toBe(1);
      expect(listener).not.toHaveBeenCalled();
    });

    it("drops a saved mock whose name the app's own code has registered", async () => {
      panel.createPanelMock(list(restRequest()));
      await load();
      registerRest({
        handler: http.get("/api/users", () => HttpResponse.json({ fromCode: true })),
      });

      panel.restorePanelMocks();

      expect(store.getState().panelMocks).toStrictEqual({});
      expect(panel.isPanelMock("GET /api/users")).toBe(false);
      expect(registry.get("GET /api/users")).toMatchObject({ path: "/api/users" });
    });

    it("keeps a saved GraphQL mock waiting until a GraphQL mock is registered", async () => {
      registerGraphql({
        handler: graphql.query("GetUser", () => HttpResponse.json({ data: {} })),
      });
      panel.createPanelMock(list(graphqlRequest()));
      await load();

      panel.restorePanelMocks();
      expect(registry.get("GetTeam")).toBeUndefined();
      expect(store.getState().panelMocks.GetTeam).toBeDefined();

      registerGraphql({
        handler: graphql.query("GetUser", () => HttpResponse.json({ data: {} })),
      });
      panel.restorePanelMocks();

      expect(panel.isPanelMock("GetTeam")).toBe(true);
    });
  });

  describe("syncPanelMocks", () => {
    const SAVED_BY_ANOTHER_TAB = {
      body: '{"users":[]}',
      graphql: null,
      method: "GET",
      status: 200,
      url: `${ORIGIN}/api/users`,
    };

    it("stops a mock another tab deleted", async () => {
      panel.createPanelMock(list(restRequest()));
      // What reading the other tab's saved state leaves in the store.
      store.setState({ panelMocks: {} });

      panel.syncPanelMocks();

      expect(registry.get("GET /api/users")).toBeUndefined();
      expect(panel.isPanelMock("GET /api/users")).toBe(false);
      await expect(answerTo(new Request(`${ORIGIN}/api/users`))).resolves.toBeUndefined();
    });

    it("forgets what this tab held for a mock another tab deleted", () => {
      panel.createPanelMock(list(restRequest()));
      panel.createPanelMock(
        list(restRequest({ key: `GET ${ORIGIN}/api/teams`, url: `${ORIGIN}/api/teams` }))
      );
      for (const name of ["GET /api/users", "GET /api/teams"]) {
        store.getState().setCapturedResponse(name, "variant-0", { json: "{}" });
        store.getState().markOperationSeen(name);
      }
      // What reading the other tab's saved state leaves in the store: the
      // settings of a mock this tab holds are kept when the saved ones lack them.
      const { "GET /api/users": _deleted, ...panelMocks } = store.getState().panelMocks;
      store.setState({ panelMocks });

      panel.syncPanelMocks();

      expect(Object.keys(store.getState().operations)).toStrictEqual(["GET /api/teams"]);
      expect([...store.getState().capturedResponseData.keys()]).toStrictEqual(["GET /api/teams"]);
      expect([...store.getState().seenOperations]).toStrictEqual(["GET /api/teams"]);
      expect(panel.isPanelMock("GET /api/teams")).toBe(true);
    });

    it("starts a mock another tab made, and takes its request off the unmocked list", async () => {
      list(restRequest());
      store.setState({ panelMocks: { "GET /api/users": SAVED_BY_ANOTHER_TAB } });
      store.getState().setEnabled("GET /api/users", true);

      panel.syncPanelMocks();

      expect(panel.isPanelMock("GET /api/users")).toBe(true);
      const response = await answerTo(new Request(`${ORIGIN}/api/users`));
      await expect(response?.json()).resolves.toStrictEqual({ users: [] });
      expect(store.getState().unmockedRequests.size).toBe(0);
    });

    it("leaves a saved mock that is registered as it is", () => {
      panel.createPanelMock(list(restRequest()));
      const descriptor = registry.get("GET /api/users");

      panel.syncPanelMocks();

      expect(registry.get("GET /api/users")).toBe(descriptor);
      expect(store.getState().panelMocks).toHaveProperty("GET /api/users");
    });

    it("leaves the app's own mocks alone", () => {
      registerRest({ handler: http.get("/api/users", () => HttpResponse.json({})) });

      panel.syncPanelMocks();

      expect(registry.get("GET /api/users")).toBeDefined();
    });
  });

  describe("the URL shown for a panel-made mock", () => {
    const url = `${ORIGIN}/models/gemini:generate`;

    it("is the captured URL, also when MSW is given an expression for it", async () => {
      const { getTypeBadge } = await import("#/plugin/operation-detail/utils");
      const name = panel.createPanelMock(list(restRequest({ key: `GET ${url}`, url })));
      const descriptor = registry.get(name ?? "");

      expect(descriptor).toMatchObject({ path: expect.any(RegExp) });
      expect(panel.panelMockUrl(name ?? "")).toBe(url);
      expect(descriptor && getTypeBadge(descriptor).label).toBe(`GET ${url}`);
    });

    it("is what the search of the mock list looks in", async () => {
      const { matchesSearch } = await import("#/plugin/operation-list/utils");
      const name = panel.createPanelMock(list(restRequest({ key: `GET ${url}`, url })));
      const descriptor = registry.get(name ?? "");

      expect(descriptor && matchesSearch(descriptor, "api.example.com/models")).toBe(true);
      expect(descriptor && matchesSearch(descriptor, "orders")).toBe(false);
    });

    it("is not given for a mock the app registered", () => {
      registerRest({ handler: http.get("/api/users", () => HttpResponse.json({})) });

      expect(panel.panelMockUrl("GET /api/users")).toBeUndefined();
    });
  });
});
