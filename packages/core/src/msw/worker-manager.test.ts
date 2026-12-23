import { HttpResponse, http } from "msw";
import type { mockRegistry } from "#/registry/registry";
import type { useMockStore } from "#/store/store";
import type {
  getWorker as GetWorker,
  startWorker as StartWorker,
  stopWorker as StopWorker,
} from "./worker-manager";

const {
  eventsOnMock,
  setupWorkerMock,
  startMock,
  stopMock,
  setupTrackerMock,
  teardownTrackerMock,
  resetHandlersMock,
  listHandlersMock,
  useMock,
} = vi.hoisted(() => ({
  eventsOnMock: vi.fn(),
  listHandlersMock: vi.fn(() => []),
  resetHandlersMock: vi.fn(),
  setupTrackerMock: vi.fn(),
  setupWorkerMock: vi.fn(),
  startMock: vi.fn(),
  stopMock: vi.fn(),
  teardownTrackerMock: vi.fn(),
  useMock: vi.fn(),
}));

vi.mock("msw/browser", () => ({ setupWorker: setupWorkerMock }));
vi.mock("./operation-tracker", () => ({
  setupOperationTracker: setupTrackerMock,
  teardownOperationTracker: teardownTrackerMock,
  trackOperationRequest: vi.fn(),
}));

describe("worker-manager - startWorker", () => {
  let getWorkerFn: typeof GetWorker;
  let startWorkerFn: typeof StartWorker;
  let stopWorkerFn: typeof StopWorker;
  let registry: typeof mockRegistry;
  let store: typeof useMockStore;

  beforeEach(async () => {
    // Panel-made mocks are saved in storage and would be restored by the next test.
    localStorage.clear();
    vi.resetModules();
    vi.clearAllMocks();

    setupWorkerMock.mockReturnValue({
      events: { on: eventsOnMock },
      listHandlers: listHandlersMock,
      resetHandlers: resetHandlersMock,
      start: startMock,
      stop: stopMock,
      use: useMock,
    });
    // Simulate an async worker start so concurrent callers overlap in flight.
    startMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 10);
        })
    );

    ({
      getWorker: getWorkerFn,
      startWorker: startWorkerFn,
      stopWorker: stopWorkerFn,
    } = await import("./worker-manager"));
    ({ mockRegistry: registry } = await import("#/registry/registry"));
    ({ useMockStore: store } = await import("#/store/store"));
  });

  // A worker left running keeps following the saved state, which every test
  // of this file shares: it would save its own mocks over what a later test saved.
  afterEach(async () => {
    await stopWorkerFn();
  });

  it("creates a single worker for concurrent start calls", async () => {
    const [a, b, c] = await Promise.all([startWorkerFn(), startWorkerFn(), startWorkerFn()]);

    expect(setupWorkerMock).toHaveBeenCalledTimes(1);
    expect(startMock).toHaveBeenCalledTimes(1);
    expect(setupTrackerMock).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(b).toBe(c);
  });

  it("reuses the worker on subsequent calls after start", async () => {
    const first = await startWorkerFn();
    const second = await startWorkerFn();

    expect(setupWorkerMock).toHaveBeenCalledTimes(1);
    expect(first).toBe(second);
  });

  it("installs handlers for mocks registered after the worker started", async () => {
    await startWorkerFn();
    expect(resetHandlersMock).not.toHaveBeenCalled();

    registry.register({
      method: "get",
      operationName: "GET /late",
      path: "http://localhost/late",
      type: "rest",
      variants: [
        {
          handler: http.get("http://localhost/late", () => HttpResponse.json({})),
          id: "variant-0",
          label: "Default",
        },
      ],
    });

    expect(resetHandlersMock).toHaveBeenCalledTimes(1);
    expect(resetHandlersMock.mock.calls[0]).toHaveLength(1);
    expect(store.getState().operations["GET /late"]).toBeDefined();
  });

  it("keeps a mock's installed handler when another mock registers and across a restart", async () => {
    const descriptor = (operationName: string, path: string) => ({
      method: "get" as const,
      operationName,
      path,
      type: "rest" as const,
      variants: [
        { handler: http.get(path, () => HttpResponse.json({})), id: "variant-0", label: "Default" },
      ],
    });
    registry.register(descriptor("GET /first", "http://localhost/first"));
    await startWorkerFn();
    const [first] = setupWorkerMock.mock.calls[0] ?? [];
    expect(first).toBeDefined();

    // A handler's own state (`once` being used up) lives on the handler, so
    // the same one stays installed.
    registry.register(descriptor("GET /second", "http://localhost/second"));
    expect(resetHandlersMock.mock.calls[0]?.[0]).toBe(first);

    stopMock.mockResolvedValue(undefined);
    await stopWorkerFn();
    await startWorkerFn();
    expect(setupWorkerMock.mock.calls[1]?.[0]).toBe(first);

    // Registering the mock again is a new registration, with a handler of its own.
    registry.register(descriptor("GET /first", "http://localhost/first"));
    expect(resetHandlersMock.mock.calls.at(-1)?.[0]).not.toBe(first);
  });

  it("keeps handlers the app added with worker.use() when mocks are registered later", async () => {
    registry.register({
      method: "get",
      operationName: "GET /early",
      path: "http://localhost/early",
      type: "rest",
      variants: [],
    });
    await startWorkerFn();
    const appHandler = http.get("http://localhost/override", () => HttpResponse.json({}));
    const [devtoolsHandler] = setupWorkerMock.mock.calls[0] as unknown[];
    listHandlersMock.mockReturnValue([appHandler, devtoolsHandler] as never);

    registry.register({
      method: "get",
      operationName: "GET /late",
      path: "http://localhost/late",
      type: "rest",
      variants: [],
    });

    expect(useMock).toHaveBeenCalledExactlyOnceWith(appHandler);
  });

  it("warns when options are passed after the worker has started without them", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await startWorkerFn();

    await startWorkerFn({ serviceWorkerUrl: "/custom/mockServiceWorker.js" });

    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("does not warn when the same options are passed again", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const options = { serviceWorkerUrl: "/custom/mockServiceWorker.js" };

    await Promise.all([startWorkerFn(options), startWorkerFn(options), startWorkerFn()]);

    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("passes onUnhandledRequest and onUnhandledFrame so both MSW majors work", async () => {
    await startWorkerFn({ onUnhandledRequest: "warn" });

    expect(startMock).toHaveBeenCalledWith(
      expect.objectContaining({
        onUnhandledFrame: "warn",
        onUnhandledRequest: "warn",
      })
    );
  });

  it("keeps why the worker did not start, and forgets it on the next start", async () => {
    startMock.mockRejectedValueOnce(new Error("script not found"));
    await expect(startWorkerFn()).rejects.toThrow("script not found");
    expect(store.getState().workerStatus).toBe("error");
    expect(store.getState().workerError).toBe("script not found");

    await startWorkerFn();
    expect(store.getState().workerStatus).toBe("active");
    expect(store.getState().workerError).toBeNull();
  });

  it("keeps a reason that was thrown as plain text", async () => {
    startMock.mockRejectedValueOnce("blocked by the browser");
    await expect(startWorkerFn()).rejects.toBe("blocked by the browser");
    expect(store.getState().workerError).toBe("blocked by the browser");
  });

  it("stops the worker, tears down tracking and allows a fresh start", async () => {
    stopMock.mockResolvedValue(undefined);
    await startWorkerFn();
    await stopWorkerFn();

    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(teardownTrackerMock).toHaveBeenCalledTimes(1);
    expect(store.getState().workerStatus).toBe("idle");

    // Registry changes must no longer touch the stopped worker.
    registry.register({
      method: "get",
      operationName: "GET /after-stop",
      path: "http://localhost/after-stop",
      type: "rest",
      variants: [],
    });
    expect(resetHandlersMock).not.toHaveBeenCalled();

    await startWorkerFn();
    expect(setupWorkerMock).toHaveBeenCalledTimes(2);
    expect(store.getState().workerStatus).toBe("active");
  });

  it("empties the LIVE list when the worker stops", async () => {
    await startWorkerFn();
    store.getState().markOperationSeen("GET /api/todos");

    await stopWorkerFn();

    expect(store.getState().seenOperations.size).toBe(0);
  });

  /** Fires a worker event at the listener the devtools attached most recently. */
  const emit = async (name: string, event: unknown): Promise<void> => {
    const listener = eventsOnMock.mock.calls.findLast(([eventName]) => eventName === name)?.[1] as
      | ((event: unknown) => void)
      | undefined;
    listener?.(event);
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  };

  const unhandled = (url: string, requestId = "1"): Promise<void> =>
    emit("request:unhandled", { request: new Request(url), requestId });

  it("lists a request the worker found no handler for", async () => {
    await startWorkerFn();

    await unhandled("https://api.example.com/api/users");

    expect([...store.getState().unmockedRequests.keys()]).toStrictEqual([
      "GET https://api.example.com/api/users",
    ]);
  });

  it("listens before the worker starts, so no early request is missed", async () => {
    startMock.mockImplementation(() => {
      expect(eventsOnMock).toHaveBeenCalledWith("request:unhandled", expect.any(Function));
      return Promise.resolve();
    });

    await startWorkerFn();

    expect(startMock).toHaveBeenCalledTimes(1);
  });

  it("empties the unmocked list when the worker stops, and lists nothing after", async () => {
    await startWorkerFn();
    await unhandled("https://api.example.com/api/users");

    await stopWorkerFn();
    await unhandled("https://api.example.com/api/posts", "2");

    expect(store.getState().unmockedRequests.size).toBe(0);
  });

  it("lists again after a restart", async () => {
    await startWorkerFn();
    await stopWorkerFn();
    await startWorkerFn();

    await unhandled("https://api.example.com/api/users");

    expect(store.getState().unmockedRequests.size).toBe(1);
  });

  it("registers saved panel-made mocks before the worker is created", async () => {
    store.getState().addPanelMock("GET /api/users", {
      body: "{}",
      graphql: null,
      method: "GET",
      status: 200,
      url: "https://api.example.com/api/users",
    });

    await startWorkerFn();

    expect(registry.get("GET /api/users")).toBeDefined();
    // One handler, handed to setupWorker itself.
    expect(setupWorkerMock.mock.calls[0]).toHaveLength(1);
  });

  it("registers a saved GraphQL panel-made mock once the app registers a GraphQL mock", async () => {
    const { graphql } = await import("#/test-utils/graphql");
    const { registerGraphqlMocks } = await import("#/registry/registry");
    store.getState().addPanelMock("GetTeam", {
      body: '{"data":{}}',
      graphql: { operationName: "GetTeam", operationType: "query" },
      method: "POST",
      status: 200,
      url: "https://api.example.com/graphql",
    });
    await startWorkerFn();
    expect(registry.get("GetTeam")).toBeUndefined();

    registerGraphqlMocks({
      handler: graphql.query("GetUser", () => HttpResponse.json({ data: {} })),
    });

    expect(registry.get("GetTeam")).toBeDefined();
    // Restoring it tells the registry's listeners, which restore again: it stays saved.
    expect(store.getState().panelMocks).toHaveProperty("GetTeam");
    // The last refresh installed both the app's mock and the panel-made one.
    expect(resetHandlersMock.mock.calls.at(-1)).toHaveLength(2);
  });

  it("follows the saved panel-made mocks while it runs: another tab can delete one or make one", async () => {
    const mock = {
      body: "{}",
      graphql: null,
      method: "GET",
      status: 200,
      url: "https://api.example.com/api/users",
    };
    await startWorkerFn();

    // What reading another tab's saved state leaves in the store.
    store.setState({ panelMocks: { "GET /api/users": mock } });
    expect(registry.get("GET /api/users")).toBeDefined();
    expect(resetHandlersMock.mock.calls.at(-1)).toHaveLength(1);

    store.setState({ panelMocks: {} });
    expect(registry.get("GET /api/users")).toBeUndefined();
    expect(resetHandlersMock.mock.calls.at(-1)).toHaveLength(0);

    await stopWorkerFn();
    store.setState({ panelMocks: { "GET /api/users": mock } });
    expect(registry.get("GET /api/users")).toBeUndefined();
  });

  it("drops what it held for a panel-made mock another tab deleted, and tells the adapters", async () => {
    // Every store this file loaded listens to the same window and tells the
    // adapters through it, so only what this test's own store tells is read.
    vi.resetModules();
    const told: unknown[] = [];
    vi.doMock("#/adapter/event-bus", () => ({
      dispatchMockUpdate: (operationName: string, changeType: string) => {
        told.push({ changeType, operationName });
      },
    }));
    ({
      getWorker: getWorkerFn,
      startWorker: startWorkerFn,
      stopWorker: stopWorkerFn,
    } = await import("./worker-manager"));
    ({ mockRegistry: registry } = await import("#/registry/registry"));
    ({ useMockStore: store } = await import("#/store/store"));
    const { createPanelMock } = await import("./panel-mocks");
    vi.doUnmock("#/adapter/event-bus");
    await startWorkerFn();
    const request = {
      graphql: null,
      key: "GET https://api.example.com/api/users",
      method: "GET",
      url: "https://api.example.com/api/users",
    };
    store.getState().recordUnmockedRequest(request);
    createPanelMock(request.key);
    store.getState().setCapturedResponse("GET /api/users", "variant-0", { json: "{}" });
    store.getState().markOperationSeen("GET /api/users");
    told.length = 0;

    // The other tab deleted the mock and saved: neither the mock nor its settings are in it.
    localStorage.setItem(
      "msw-devtools-store",
      JSON.stringify({ state: { operations: {}, panelMocks: {} }, version: 0 })
    );
    window.dispatchEvent(new StorageEvent("storage", { key: "msw-devtools-store" }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(registry.get("GET /api/users")).toBeUndefined();
    expect(store.getState().operations).not.toHaveProperty("GET /api/users");
    expect(store.getState().capturedResponseData.has("GET /api/users")).toBe(false);
    expect(store.getState().seenOperations.has("GET /api/users")).toBe(false);
    expect(told).toStrictEqual([{ changeType: "toggle", operationName: "GET /api/users" }]);
    // What this tab saves from here on does not bring the settings back.
    const saved = JSON.parse(localStorage.getItem("msw-devtools-store") ?? "{}");
    expect(saved.state.operations).not.toHaveProperty("GET /api/users");
  });

  it("waits for an in-flight start before stopping", async () => {
    const starting = startWorkerFn();
    await stopWorkerFn();
    await starting;

    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(store.getState().workerStatus).toBe("idle");
  });

  describe("changes made while the worker is starting", () => {
    /** The mocks the running worker has a handler for: those it was made with, or was given since. */
    const installedCount = (): number =>
      (resetHandlersMock.mock.calls.at(-1) ?? setupWorkerMock.mock.calls.at(-1) ?? []).length;

    /** Starts the worker up to the wait for the browser, which lasts until `finish` is called. */
    const beginStart = async () => {
      let letGo: () => void = () => undefined;
      const browser = new Promise<void>((resolve) => {
        letGo = resolve;
      });
      const begun = new Promise<void>((resolve) => {
        startMock.mockImplementationOnce(() => {
          resolve();
          return browser;
        });
      });
      const start = startWorkerFn();
      await begun;
      return {
        finish: async () => {
          letGo();
          await start;
        },
      };
    };

    it("installs a mock registered while the worker is starting", async () => {
      const { finish } = await beginStart();
      expect(installedCount()).toBe(0);

      registry.register({
        method: "get",
        operationName: "GET /lazy",
        path: "http://localhost/lazy",
        type: "rest",
        variants: [],
      });
      await finish();

      expect(installedCount()).toBe(1);
      expect(store.getState().operations).toHaveProperty("GET /lazy");
    });

    it("installs a panel-made mock another tab saved while the worker is starting", async () => {
      const { finish } = await beginStart();

      store.getState().addPanelMock("GET /api/users", {
        body: "{}",
        graphql: null,
        method: "GET",
        status: 200,
        url: "https://api.example.com/api/users",
      });
      await finish();

      expect(registry.get("GET /api/users")).toBeDefined();
      expect(installedCount()).toBe(1);
    });
  });

  describe("starts and stops that overlap", () => {
    /** A `stop()` of MSW 3, which takes a moment. */
    const stopSlowly = () =>
      stopMock.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            setTimeout(resolve, 10);
          })
      );

    it("runs a new worker when it is started while it is stopping", async () => {
      stopSlowly();
      await startWorkerFn();

      const stop = stopWorkerFn();
      const start = startWorkerFn({ quiet: false });
      await Promise.all([stop, start]);

      expect(setupWorkerMock).toHaveBeenCalledTimes(2);
      expect(startMock).toHaveBeenLastCalledWith(expect.objectContaining({ quiet: false }));
      expect(stopMock.mock.invocationCallOrder[0]).toBeLessThan(
        startMock.mock.invocationCallOrder[1]
      );
      expect(getWorkerFn()).not.toBeNull();
      expect(store.getState().workerStatus).toBe("active");
    });

    it("does what the last call asked for, however many overlap", async () => {
      stopSlowly();

      await Promise.all([startWorkerFn(), stopWorkerFn(), startWorkerFn()]);
      expect(store.getState().workerStatus).toBe("active");
      expect(getWorkerFn()).not.toBeNull();

      await Promise.all([stopWorkerFn(), startWorkerFn(), stopWorkerFn()]);
      expect(store.getState().workerStatus).toBe("idle");
      expect(getWorkerFn()).toBeNull();
    });

    it("stops once for several calls", async () => {
      stopSlowly();
      await startWorkerFn();

      await Promise.all([stopWorkerFn(), stopWorkerFn()]);

      expect(stopMock).toHaveBeenCalledTimes(1);
    });
  });
});
