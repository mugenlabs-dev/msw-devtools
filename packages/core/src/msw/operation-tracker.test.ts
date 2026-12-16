import { HttpResponse, http } from "msw";
import { mockRegistry, registerGraphqlMocks, registerRestMocks } from "#/registry/registry";
import { useMockStore } from "#/store/store";
import { graphql } from "#/test-utils/graphql";
import { createDynamicHandler } from "./create-handler";
import {
  setupOperationTracker,
  teardownOperationTracker,
  trackOperationRequest,
} from "./operation-tracker";

const ORIGIN = window.location.origin;
const ok = () => HttpResponse.json({ ok: true });

const seen = () => useMockStore.getState().seenOperations;

/**
 * Runs one handler against a request the way MSW does, and says whether the
 * handler took it. MSW 2.0.0 types omit `requestId` on `run`; 2.13+ and 3.x
 * require it, so the call is typed here to keep the oldest peer typecheck green.
 */
const takes = async (handler: unknown, request: Request): Promise<boolean> => {
  const result = await (
    handler as { run: (args: { request: Request; requestId: string }) => Promise<unknown> }
  ).run({ request, requestId: "test" });
  return result != null;
};

/**
 * Hands the request to the devtools handlers the way MSW does: in
 * registration order, stopping at the first one that takes it. Returns whether
 * any handler took it.
 */
const send = async (request: Request): Promise<boolean> => {
  for (const descriptor of mockRegistry.getAll()) {
    // biome-ignore lint/performance/noAwaitInLoops: MSW tries handlers one at a time, in order
    if (await takes(createDynamicHandler(descriptor), request.clone())) {
      return true;
    }
  }
  return false;
};

const graphqlPost = (body: unknown, url = `${ORIGIN}/graphql`): Request =>
  new Request(url, {
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
    method: "POST",
  });

describe("operation-tracker", () => {
  beforeEach(() => {
    for (const descriptor of mockRegistry.getAll()) {
      mockRegistry.unregister(descriptor.operationName);
    }
    useMockStore.getState().clearSeenOperations();
  });

  afterEach(() => {
    teardownOperationTracker();
  });

  it("marks a REST GET operation as seen", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });

    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    expect(seen().has("GET /api/todos")).toBe(true);
  });

  it("marks a REST POST mutation with a JSON body as seen", async () => {
    registerRestMocks({ handler: http.post("/api/todos", ok), operationName: "CreateTodo" });

    await send(
      new Request(`${ORIGIN}/api/todos`, {
        body: JSON.stringify({ title: "buy milk" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );

    expect(seen().has("CreateTodo")).toBe(true);
  });

  it("marks REST PUT and DELETE mutations as seen", async () => {
    registerRestMocks(
      { handler: http.put("/api/todos/:id", ok), operationName: "UpdateTodo" },
      { handler: http.delete("/api/todos/:id", ok), operationName: "DeleteTodo" }
    );

    await send(new Request(`${ORIGIN}/api/todos/42`, { body: "{}", method: "PUT" }));
    await send(new Request(`${ORIGIN}/api/todos/42`, { method: "DELETE" }));

    expect(seen().has("UpdateTodo")).toBe(true);
    expect(seen().has("DeleteTodo")).toBe(true);
  });

  it("marks a GraphQL mutation POST as seen via its operation name", async () => {
    registerGraphqlMocks({ handler: graphql.mutation("AddPokemon", ok) });

    await send(graphqlPost({ query: 'mutation AddPokemon { addPokemon(name: "mew") { id } }' }));

    expect(seen().has("AddPokemon")).toBe(true);
  });

  it("marks a GraphQL operation with an overridden display name as seen", async () => {
    registerGraphqlMocks({
      handler: graphql.query("GetPancham", ok),
      operationName: "Pancham (custom)",
    });

    await send(graphqlPost({ operationName: "GetPancham", query: "query GetPancham { id }" }));

    expect(seen().has("Pancham (custom)")).toBe(true);
    expect(seen().has("GetPancham")).toBe(false);
  });

  it("marks a GraphQL query that starts with a comment and sends no operationName", async () => {
    registerGraphqlMocks({ handler: graphql.query("GetPancham", ok) });

    await send(graphqlPost({ query: "# pokemon card\nquery GetPancham { id }" }));

    expect(seen().has("GetPancham")).toBe(true);
  });

  it("marks a REST operation with an absolute URL and query string as seen", async () => {
    registerRestMocks({
      handler: http.get("https://pokeapi.co/api/v2/pokemon/6", ok),
      operationName: "GET Charizard",
    });

    await send(new Request("https://pokeapi.co/api/v2/pokemon/6?verbose=1", { method: "GET" }));

    expect(seen().has("GET Charizard")).toBe(true);
  });

  it("marks a REST operation registered with a RegExp path as seen", async () => {
    registerRestMocks({
      handler: http.get(/\/api\/users\/\d+$/u, ok),
      operationName: "GET user by id",
    });

    await send(new Request(`${ORIGIN}/api/users/42`, { method: "GET" }));

    expect(seen().has("GET user by id")).toBe(true);
  });

  it("marks an http.all operation as seen for any method", async () => {
    registerRestMocks({ handler: http.all("/api/todos", ok), operationName: "ALL /api/todos" });

    await send(new Request(`${ORIGIN}/api/todos`, { method: "PATCH" }));

    expect(seen().has("ALL /api/todos")).toBe(true);
  });

  it("answers a global RegExp path on the same requests as plain MSW, and marks each one", async () => {
    registerRestMocks({
      handler: http.get(/\/api\/users\/\d+$/gu, ok),
      operationName: "GET user by id",
    });
    // One handler, as the worker keeps it: the regex is shared across requests.
    const descriptor = mockRegistry.get("GET user by id");
    if (!descriptor) {
      throw new Error("the operation was not registered");
    }
    const handler = createDynamicHandler(descriptor);
    // Older MSW 2 releases match a global regex on every other request.
    const plain = http.get(/\/api\/users\/\d+$/gu, ok);
    const request = () => new Request(`${ORIGIN}/api/users/42`, { method: "GET" });

    for (let i = 0; i < 3; i += 1) {
      useMockStore.getState().clearSeenOperations();
      // biome-ignore lint/performance/noAwaitInLoops: the requests must run one after another
      const expected = await takes(plain, request());
      expect(await takes(handler, request())).toBe(expected);
      expect(seen().has("GET user by id")).toBe(expected);
    }
  });

  it("marks a REST operation registered with an MSW wildcard path as seen", async () => {
    registerRestMocks({
      handler: http.get("https://api.example.com/users/*", ok),
      operationName: "GET Users",
    });

    await send(new Request("https://api.example.com/users/123/profile", { method: "GET" }));

    expect(seen().has("GET Users")).toBe(true);
  });

  it("marks a request with a trailing slash, which MSW answers", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });

    await send(new Request(`${ORIGIN}/api/todos/`, { method: "GET" }));

    expect(seen().has("GET /api/todos")).toBe(true);
  });

  it("marks a switched-off operation, whose request passes through", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    useMockStore.getState().setEnabled("GET /api/todos", false);

    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    expect(seen().has("GET /api/todos")).toBe(true);
  });

  it("marks only the first of two operations that match the same request", async () => {
    registerRestMocks(
      { handler: http.get("/api/*", ok), operationName: "Wildcard" },
      { handler: http.get("/api/todos", ok), operationName: "Todos" }
    );

    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    expect([...seen()]).toEqual(["Wildcard"]);
  });

  it("marks nothing for the same path on another origin", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });

    const taken = await send(new Request("https://other.example/api/todos", { method: "GET" }));

    expect(taken).toBe(false);
    expect(seen().size).toBe(0);
  });

  it("marks nothing for a GraphQL operation sent to another endpoint", async () => {
    registerGraphqlMocks({
      handler: graphql.link("https://api.example.com/graphql").query("GetPancham", ok),
    });

    const taken = await send(
      graphqlPost({ operationName: "GetPancham", query: "query GetPancham { id }" })
    );

    expect(taken).toBe(false);
    expect(seen().size).toBe(0);
  });

  it("records nothing for a request no registered handler takes", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok), operationName: "GetPancham" });

    const taken = await send(
      graphqlPost({ operationName: "GetPancham", query: "query GetPancham { id }" })
    );

    expect(taken).toBe(false);
    expect(seen().size).toBe(0);
  });

  it("keeps LIVE operations when only the URL's query or state changes", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    history.replaceState({ scroll: 120 }, "");
    history.pushState(null, "", `${window.location.pathname}?tab=2`);

    expect(seen().has("GET /api/todos")).toBe(true);
  });

  it("clears LIVE operations when the page changes", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    history.pushState(null, "", "/another-page");

    expect(seen().size).toBe(0);
    history.pushState(null, "", "/");
  });

  describe("with a hash router, which keeps the pathname and puts the page in the hash", () => {
    /** Follows a link to a hash, as a press on `<a href="#/orders">` does. */
    const follow = async (hash: string): Promise<void> => {
      const arrived = new Promise<void>((resolve) => {
        window.addEventListener("popstate", () => resolve(), { once: true });
      });
      window.location.hash = hash;
      await arrived;
    };

    beforeEach(() => {
      history.replaceState(null, "", "/#/users");
    });

    afterEach(() => {
      history.replaceState(null, "", "/");
    });

    it("clears LIVE operations when the route changes", async () => {
      registerRestMocks({ handler: http.get("/api/todos", ok) });
      setupOperationTracker();
      await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

      history.pushState(null, "", "/#/orders");

      expect(seen().size).toBe(0);
    });

    it("clears them for a route written with a hashbang", async () => {
      history.replaceState(null, "", "/#!/users");
      registerRestMocks({ handler: http.get("/api/todos", ok) });
      setupOperationTracker();
      await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

      history.pushState(null, "", "/#!/orders");

      expect(seen().size).toBe(0);
    });

    it("keeps what was requested since the last press when the app changes route", async () => {
      registerRestMocks(
        { handler: http.get("/api/todos", ok) },
        { handler: http.get("/api/users", ok) }
      );
      setupOperationTracker();
      await send(new Request(`${ORIGIN}/api/users`, { method: "GET" }));

      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
      history.pushState(null, "", "/#/orders");

      expect([...seen()]).toEqual(["GET /api/todos"]);
    });

    it("empties the list when a link to another route is followed", async () => {
      registerRestMocks({ handler: http.get("/api/todos", ok) });
      setupOperationTracker();
      await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

      await follow("#/orders");

      expect(seen().size).toBe(0);
    });

    it("keeps LIVE operations when only the query of the route changes", async () => {
      registerRestMocks({ handler: http.get("/api/todos", ok) });
      setupOperationTracker();
      await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

      history.pushState(null, "", "/#/users?page=2");
      history.replaceState(null, "", "/?tab=2#/users?page=3");

      expect(seen().has("GET /api/todos")).toBe(true);
    });
  });

  it("keeps LIVE operations when the hash names a place on the page", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    history.pushState(null, "", "/#pricing");
    history.pushState(null, "", "/#faq");
    history.replaceState(null, "", "/");

    expect(seen().has("GET /api/todos")).toBe(true);
  });

  it("keeps LIVE operations when a hash router adds its root route to the URL", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));

    history.replaceState(null, "", "/#/");

    expect(seen().has("GET /api/todos")).toBe(true);
    history.replaceState(null, "", "/");
  });

  it("stops clearing on page changes after teardown", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();

    teardownOperationTracker();
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    history.pushState(null, "", "/another-page");

    expect(seen().has("GET /api/todos")).toBe(true);
    history.pushState(null, "", "/");
  });

  it("keeps what was requested since the last press when the app changes page", async () => {
    registerRestMocks(
      { handler: http.get("/api/todos", ok) },
      { handler: http.get("/api/users", ok) }
    );
    setupOperationTracker();
    await send(new Request(`${ORIGIN}/api/users`, { method: "GET" }));

    // A router with loaders: the press, the new page's request, then the URL.
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    history.pushState(null, "", "/another-page");

    expect([...seen()]).toEqual(["GET /api/todos"]);
    history.pushState(null, "", "/");
  });

  it("counts a key press like a pointer press", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();

    document.body.dispatchEvent(new Event("keydown", { bubbles: true }));
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    history.pushState(null, "", "/another-page");

    expect([...seen()]).toEqual(["GET /api/todos"]);
    history.pushState(null, "", "/");
  });

  it("uses a press for one page change only", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();

    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    history.pushState(null, "", "/another-page");
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    history.pushState(null, "", "/third-page");

    expect(seen().size).toBe(0);
    history.pushState(null, "", "/");
  });

  it("empties the list on a back, whatever was requested since the press", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();
    history.pushState(null, "", "/another-page");

    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    const arrived = new Promise<void>((resolve) => {
      window.addEventListener("popstate", () => resolve(), { once: true });
    });
    history.back();
    await arrived;

    expect(seen().size).toBe(0);
  });

  it("puts back the browser's own history functions on teardown", () => {
    const { pushState, replaceState } = history;
    setupOperationTracker();
    expect(history.pushState).not.toBe(pushState);

    teardownOperationTracker();

    expect(history.pushState).toBe(pushState);
    expect(history.replaceState).toBe(replaceState);
  });

  it("does nothing and does not throw on a server, where there is no window", () => {
    const { pushState, replaceState } = history;
    vi.stubGlobal("window", undefined);

    try {
      expect(() => setupOperationTracker()).not.toThrow();
      expect(() => teardownOperationTracker()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }

    expect(history.pushState).toBe(pushState);
    expect(history.replaceState).toBe(replaceState);
  });

  it("detaches fully with one teardown after being set up twice", async () => {
    registerRestMocks({ handler: http.get("/api/todos", ok) });
    setupOperationTracker();
    setupOperationTracker();

    teardownOperationTracker();
    await send(new Request(`${ORIGIN}/api/todos`, { method: "GET" }));
    history.pushState(null, "", "/another-page");

    expect(seen().has("GET /api/todos")).toBe(true);
    history.pushState(null, "", "/");
  });

  it("ignores document navigations and form submissions", () => {
    // Node's Request rejects mode:"navigate"; shape the object MSW passes instead.
    const navigateGet = new Request(`${ORIGIN}/`, { method: "GET" });
    Object.defineProperty(navigateGet, "mode", { value: "navigate" });
    const navigatePost = new Request(`${ORIGIN}/`, {
      body: "q=1",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      method: "POST",
    });
    Object.defineProperty(navigatePost, "mode", { value: "navigate" });

    trackOperationRequest("GET /", navigateGet);
    trackOperationRequest("POST /", navigatePost);

    expect(seen().size).toBe(0);
  });
});
