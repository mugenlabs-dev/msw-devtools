import { useMockStore } from "#/store/store";
import type { UnmockedRequest } from "#/store/types";

import { MAX_KEPT_ANSWER_LENGTH, watchUnmockedRequests } from "./unmocked-requests";

const ORIGIN = "https://api.example.com";

type Listener = (event: { request?: Request; requestId: string; response?: Response }) => void;

/** A worker whose events the test fires itself. */
const fakeWorker = () => {
  const listeners = new Map<string, Listener>();
  return {
    emit: (name: string, event: Parameters<Listener>[0]) => {
      listeners.get(name)?.(event);
    },
    events: {
      on: (name: string, listener: Listener) => {
        listeners.set(name, listener);
      },
    },
  };
};

/** Lets the watcher finish reading bodies. */
const settle = async (): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
};

const listed = (): UnmockedRequest[] => [...useMockStore.getState().unmockedRequests.values()];

const graphqlPost = (body: unknown, url = `${ORIGIN}/graphql`): Request =>
  new Request(url, {
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
    method: "POST",
  });

describe("watchUnmockedRequests", () => {
  let worker: ReturnType<typeof fakeWorker>;
  let stop: () => void;

  const unhandled = async (request: Request, requestId = "1"): Promise<void> => {
    worker.emit("request:unhandled", { request, requestId });
    await settle();
  };

  const bypassed = async (response: Response, requestId = "1"): Promise<void> => {
    worker.emit("response:bypass", { requestId, response });
    await settle();
  };

  beforeEach(() => {
    useMockStore.getState().clearUnmockedRequests();
    worker = fakeWorker();
    stop = watchUnmockedRequests(worker);
  });

  afterEach(() => {
    stop();
  });

  it("lists a request no handler took, without its query string", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users?page=2`));

    expect(listed()).toStrictEqual([
      {
        count: 1,
        graphql: null,
        key: `GET ${ORIGIN}/api/users`,
        method: "GET",
        responseJson: null,
        status: null,
        url: `${ORIGIN}/api/users`,
      },
    ]);
  });

  it("counts a request that is seen again and keeps one entry for it", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users?page=1`), "1");
    await unhandled(new Request(`${ORIGIN}/api/users?page=2`), "2");

    expect(listed()).toHaveLength(1);
    expect(listed()[0].count).toBe(2);
  });

  it("tells requests to one URL apart by their method", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`), "1");
    await unhandled(new Request(`${ORIGIN}/api/users`, { method: "DELETE" }), "2");

    expect(listed().map((request) => request.key)).toStrictEqual([
      `GET ${ORIGIN}/api/users`,
      `DELETE ${ORIGIN}/api/users`,
    ]);
  });

  it.each([
    ["a script", `${ORIGIN}/assets/app.js`],
    ["a stylesheet", `${ORIGIN}/assets/app.css`],
    ["an image", `${ORIGIN}/logo.SVG`],
    ["a source map", `${ORIGIN}/assets/app.js.map`],
    ["a dev-server module", `${ORIGIN}/node_modules/.vite/deps/react.js?v=1`],
    ["the dev server's client", `${ORIGIN}/@vite/client`],
    ["a module of the app", `${ORIGIN}/src/main.tsx`],
  ])("leaves out %s", async (_what, url) => {
    await unhandled(new Request(url));

    expect(listed()).toStrictEqual([]);
  });

  it("lists a data request whose path ends in .json", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users.json`));

    expect(listed()).toHaveLength(1);
  });

  it("leaves out a page navigation", async () => {
    const request = new Request(`${ORIGIN}/dashboard`);
    Object.defineProperty(request, "mode", { value: "navigate" });

    await unhandled(request);

    expect(listed()).toStrictEqual([]);
  });

  it("lists a GraphQL query under its operation name", async () => {
    await unhandled(graphqlPost({ query: "query GetUser($id: ID!) { user(id: $id) { id } }" }));

    expect(listed()).toMatchObject([
      {
        graphql: { operationName: "GetUser", operationType: "query" },
        key: `graphql query GetUser ${ORIGIN}/graphql`,
        method: "POST",
        url: `${ORIGIN}/graphql`,
      },
    ]);
  });

  it("lists two GraphQL operations sent to one URL separately", async () => {
    await unhandled(graphqlPost({ query: "query GetUser { user { id } }" }), "1");
    await unhandled(graphqlPost({ query: "mutation AddUser { addUser { id } }" }), "2");

    expect(listed().map((request) => request.graphql)).toStrictEqual([
      { operationName: "GetUser", operationType: "query" },
      { operationName: "AddUser", operationType: "mutation" },
    ]);
  });

  it("takes the operation name the request states over the one in the query", async () => {
    await unhandled(
      graphqlPost({
        operationName: "Second",
        query: "query First { a } query Second { b }",
      })
    );

    expect(listed()[0].graphql).toStrictEqual({ operationName: "Second", operationType: "query" });
  });

  it("reads past comments before the operation", async () => {
    await unhandled(graphqlPost({ query: "# query Wrong\nmutation Save { save }" }));

    expect(listed()[0].graphql).toStrictEqual({ operationName: "Save", operationType: "mutation" });
  });

  it.each([
    ["the shorthand form", "{ user { id } }"],
    ["a query without a name", "query { user { id } }"],
  ])("lists %s as a GraphQL query without a name", async (_what, query) => {
    await unhandled(graphqlPost({ query }));

    expect(listed()[0].graphql).toStrictEqual({ operationName: null, operationType: "query" });
  });

  it.each([
    ["a batch", [{ query: "query A { a }" }]],
    ["a subscription", { query: "subscription OnUser { user { id } }" }],
    ["a body without a query", { name: "Ada" }],
  ])("lists %s as a plain POST", async (_what, body) => {
    await unhandled(graphqlPost(body));

    expect(listed()).toMatchObject([{ graphql: null, key: `POST ${ORIGIN}/graphql` }]);
  });

  it("lists a POST whose body is not JSON as a plain POST", async () => {
    await unhandled(
      new Request(`${ORIGIN}/graphql`, {
        body: "{not json",
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );

    expect(listed()).toMatchObject([{ graphql: null, key: `POST ${ORIGIN}/graphql` }]);
  });

  it("leaves the request's body for the app to read", async () => {
    const request = graphqlPost({ query: "query GetUser { user { id } }" });

    await unhandled(request);

    expect(request.bodyUsed).toBe(false);
  });

  it("records the real answer's status and JSON body", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`));
    await bypassed(Response.json({ users: [] }, { status: 201 }));

    expect(listed()[0]).toMatchObject({
      responseJson: JSON.stringify({ users: [] }, null, 2),
      status: 201,
    });
  });

  it("leaves the answer's body for the app to read", async () => {
    const response = Response.json({ users: [] });
    await unhandled(new Request(`${ORIGIN}/api/users`));

    await bypassed(response);

    expect(response.bodyUsed).toBe(false);
  });

  it("keeps a JSON answer of the longest length that is saved", async () => {
    // `"…"` is the whole pretty-printed body: the two quotes count.
    const longest = "a".repeat(MAX_KEPT_ANSWER_LENGTH - 2);
    await unhandled(new Request(`${ORIGIN}/api/users`));
    await bypassed(Response.json(longest));

    expect(listed()[0].responseJson).toHaveLength(MAX_KEPT_ANSWER_LENGTH);
  });

  it("records the status alone for a JSON answer too long to save in the browser", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`));
    await bypassed(Response.json("a".repeat(MAX_KEPT_ANSWER_LENGTH - 1), { status: 200 }));

    expect(listed()[0]).toMatchObject({ responseJson: null, status: 200 });
  });

  it("records the status alone for an answer that is not JSON", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`));
    await bypassed(new Response("<html></html>", { status: 404 }));

    expect(listed()[0]).toMatchObject({ responseJson: null, status: 404 });
  });

  it("records no status for a network error", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`));
    await bypassed(Response.error());

    expect(listed()[0]).toMatchObject({ responseJson: null, status: null });
  });

  it("matches an answer to its own request", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`), "1");
    await unhandled(new Request(`${ORIGIN}/api/posts`), "2");

    await bypassed(Response.json({ posts: [] }), "2");

    expect(listed().map((request) => request.status)).toStrictEqual([null, 200]);
  });

  it("keeps the answer that came last when an earlier one takes longer to read", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`), "1");
    await unhandled(new Request(`${ORIGIN}/api/users`), "2");
    let finish: () => void = () => undefined;
    const slowBody = new ReadableStream<Uint8Array>({
      start: (controller) => {
        finish = () => {
          controller.enqueue(new TextEncoder().encode('{"answer":1}'));
          controller.close();
        };
      },
    });

    await bypassed(
      new Response(slowBody, { headers: { "content-type": "application/json" }, status: 201 }),
      "1"
    );
    await bypassed(Response.json({ answer: 2 }), "2");
    finish();
    await settle();

    expect(JSON.parse(listed()[0].responseJson ?? "null")).toStrictEqual({ answer: 2 });
    expect(listed()[0].status).toBe(200);
  });

  it("ignores an answer to a request it did not list", async () => {
    await bypassed(Response.json({ users: [] }), "unknown");
    await unhandled(new Request(`${ORIGIN}/assets/app.js`), "2");
    await bypassed(new Response("code"), "2");

    expect(listed()).toStrictEqual([]);
  });

  it("lists nothing once it is stopped", async () => {
    await unhandled(new Request(`${ORIGIN}/api/users`), "1");
    stop();

    await unhandled(new Request(`${ORIGIN}/api/posts`), "2");
    await bypassed(Response.json({ users: [] }), "1");

    expect(listed()).toMatchObject([{ key: `GET ${ORIGIN}/api/users`, status: null }]);
  });

  it("does not throw for a request whose URL cannot be read", async () => {
    await expect(unhandled({ url: "::not a url::" } as Request)).resolves.toBeUndefined();

    expect(listed()).toStrictEqual([]);
  });
});
