import { defaultConfig, isServedStatus, MAX_UNMOCKED_REQUESTS, useMockStore } from "./store";

const resetStore = () => {
  useMockStore.setState({
    filter: "all",
    isGrouped: true,
    operations: {},
    seenOperations: new Set(),
    sort: "default",
    workerStatus: "idle",
  });
};

const setupMultipleOperations = () => {
  useMockStore.getState().setEnabled("Op1", false);
  useMockStore.getState().setEnabled("Op2", false);
  useMockStore.getState().setEnabled("Op3", true);
};

describe("mockStore - setEnabled", () => {
  it("sets enabled state for an operation", () => {
    resetStore();
    const { setEnabled } = useMockStore.getState();
    setEnabled("GetUser", true);

    const { operations } = useMockStore.getState();
    expect(operations.GetUser.enabled).toBeTruthy();
  });

  it("fills in default config fields for an operation the store has not seen", () => {
    resetStore();
    useMockStore.getState().setDelay("GetUser", 500);

    expect(useMockStore.getState().operations.GetUser).toStrictEqual({
      ...defaultConfig,
      delay: 500,
    });
  });

  it("toggles enabled state", () => {
    resetStore();
    const store = useMockStore.getState();
    store.setEnabled("GetUser", true);
    expect(useMockStore.getState().operations.GetUser.enabled).toBeTruthy();

    useMockStore.getState().setEnabled("GetUser", false);
    expect(useMockStore.getState().operations.GetUser.enabled).toBeFalsy();
  });
});

describe("mockStore - setActiveVariant", () => {
  it("sets the active variant for an operation", () => {
    resetStore();
    useMockStore.getState().setActiveVariant("GetUser", "error");
    expect(useMockStore.getState().operations.GetUser.activeVariantId).toBe("error");
  });

  it("resets customJsonOverride when changing variant", () => {
    resetStore();
    useMockStore.getState().setCustomJsonOverride("GetUser", '{"test":true}');
    useMockStore.getState().setActiveVariant("GetUser", "error");
    expect(useMockStore.getState().operations.GetUser.customJsonOverride).toBeNull();
  });

  it("resets statusCode when changing variant", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 404);
    useMockStore.getState().setActiveVariant("GetUser", "error");
    expect(useMockStore.getState().operations.GetUser.statusCode).toBeNull();
  });

  it("resets customHeaders when changing variant", () => {
    resetStore();
    useMockStore.getState().setCustomHeaders("GetUser", '{"X-Test":"1"}');
    useMockStore.getState().setActiveVariant("GetUser", "error");
    expect(useMockStore.getState().operations.GetUser.customHeaders).toBeNull();
  });
});

describe("mockStore - setCustomJsonOverride", () => {
  it("sets custom JSON override", () => {
    resetStore();
    const json = '{"id":1,"name":"Alice"}';
    useMockStore.getState().setCustomJsonOverride("GetUser", json);
    expect(useMockStore.getState().operations.GetUser.customJsonOverride).toBe(json);
  });

  it("can be cleared by setting null", () => {
    resetStore();
    useMockStore.getState().setCustomJsonOverride("GetUser", '{"test":true}');
    useMockStore.getState().setCustomJsonOverride("GetUser", null);
    expect(useMockStore.getState().operations.GetUser.customJsonOverride).toBeNull();
  });

  it("records the variant the override is written for", () => {
    resetStore();
    useMockStore.getState().setCustomJsonOverride("GetUser", '{"test":true}', "error");
    expect(useMockStore.getState().operations.GetUser.customJsonOverrideVariantId).toBe("error");
  });

  it("forgets that variant when the override is cleared or another variant is selected", () => {
    resetStore();
    useMockStore.getState().setCustomJsonOverride("GetUser", '{"test":true}', "error");
    useMockStore.getState().setCustomJsonOverride("GetUser", null, "error");
    expect(useMockStore.getState().operations.GetUser.customJsonOverrideVariantId).toBeUndefined();

    useMockStore.getState().setCustomJsonOverride("GetUser", '{"test":true}', "error");
    useMockStore.getState().setActiveVariant("GetUser", "success");
    expect(useMockStore.getState().operations.GetUser.customJsonOverrideVariantId).toBeUndefined();
  });
});

describe("mockStore - setDelay", () => {
  it("sets delay for an operation", () => {
    resetStore();
    useMockStore.getState().setDelay("GetUser", 500);
    expect(useMockStore.getState().operations.GetUser.delay).toBe(500);
  });

  it("clamps negative values to 0", () => {
    resetStore();
    useMockStore.getState().setDelay("GetUser", -100);
    expect(useMockStore.getState().operations.GetUser.delay).toBe(0);
  });

  it("caps the delay at one minute", () => {
    resetStore();
    useMockStore.getState().setDelay("GetUser", 9_999_999);
    expect(useMockStore.getState().operations.GetUser.delay).toBe(60_000);
  });
});

describe("mockStore - setStatusCode", () => {
  it("sets status code override", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 404);
    expect(useMockStore.getState().operations.GetUser.statusCode).toBe(404);
  });

  it("can be cleared by setting null", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 500);
    useMockStore.getState().setStatusCode("GetUser", null);
    expect(useMockStore.getState().operations.GetUser.statusCode).toBeNull();
  });
});

describe("isServedStatus", () => {
  it("takes whole numbers from 200 to 599", () => {
    expect([200, 204, 404, 599].map(isServedStatus)).toStrictEqual([true, true, true, true]);
  });

  it("refuses what a response cannot carry", () => {
    expect([4, 42, 199, 600, 200.5, Number.NaN].map(isServedStatus)).toStrictEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("mockStore - the variant a status or headers override is written for", () => {
  it("records the variant", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 404, "error");
    useMockStore.getState().setCustomHeaders("GetUser", '{"x-a":"1"}', "error");

    expect(useMockStore.getState().operations.GetUser).toMatchObject({
      customHeaders: '{"x-a":"1"}',
      customHeadersVariantId: "error",
      statusCode: 404,
      statusCodeVariantId: "error",
    });
  });

  it("records none when none is given", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 404);
    useMockStore.getState().setCustomHeaders("GetUser", "{}");

    const config = useMockStore.getState().operations.GetUser;
    expect(config.statusCodeVariantId).toBeUndefined();
    expect(config.customHeadersVariantId).toBeUndefined();
  });

  it("forgets the variant when the override is cleared", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 404, "error");
    useMockStore.getState().setCustomHeaders("GetUser", "{}", "error");
    useMockStore.getState().setStatusCode("GetUser", null, "error");
    useMockStore.getState().setCustomHeaders("GetUser", null, "error");

    const config = useMockStore.getState().operations.GetUser;
    expect(config.statusCodeVariantId).toBeUndefined();
    expect(config.customHeadersVariantId).toBeUndefined();
  });

  it("forgets the variant when another one is selected or the mock is reset", () => {
    resetStore();
    useMockStore.getState().setStatusCode("GetUser", 404, "error");
    useMockStore.getState().setCustomHeaders("GetUser", "{}", "error");
    useMockStore.getState().setActiveVariant("GetUser", "success");

    expect(useMockStore.getState().operations.GetUser).toMatchObject({
      customHeaders: null,
      customHeadersVariantId: undefined,
      statusCode: null,
      statusCodeVariantId: undefined,
    });

    useMockStore.getState().setStatusCode("GetUser", 404, "success");
    useMockStore.getState().setCustomHeaders("GetUser", "{}", "success");
    useMockStore.getState().resetOverrides("GetUser");

    expect(useMockStore.getState().operations.GetUser).toMatchObject({
      customHeaders: null,
      customHeadersVariantId: undefined,
      statusCode: null,
      statusCodeVariantId: undefined,
    });
  });
});

describe("mockStore - setCustomHeaders", () => {
  it("sets custom headers JSON string", () => {
    resetStore();
    const headers = '{"Content-Type":"application/xml"}';
    useMockStore.getState().setCustomHeaders("GetUser", headers);
    expect(useMockStore.getState().operations.GetUser.customHeaders).toBe(headers);
  });

  it("can be cleared by setting null", () => {
    resetStore();
    useMockStore.getState().setCustomHeaders("GetUser", '{"X-Test":"1"}');
    useMockStore.getState().setCustomHeaders("GetUser", null);
    expect(useMockStore.getState().operations.GetUser.customHeaders).toBeNull();
  });
});

describe("mockStore - enableAll / disableAll", () => {
  it("enableAll sets all operations to enabled", () => {
    resetStore();
    setupMultipleOperations();
    useMockStore.getState().enableAll();
    const { operations } = useMockStore.getState();
    expect(operations.Op1.enabled).toBeTruthy();
    expect(operations.Op2.enabled).toBeTruthy();
    expect(operations.Op3.enabled).toBeTruthy();
  });

  it("disableAll sets all operations to disabled", () => {
    resetStore();
    setupMultipleOperations();
    useMockStore.getState().disableAll();
    const { operations } = useMockStore.getState();
    expect(operations.Op1.enabled).toBeFalsy();
    expect(operations.Op2.enabled).toBeFalsy();
    expect(operations.Op3.enabled).toBeFalsy();
  });

  it("switches only the named operations when names are given", () => {
    resetStore();
    setupMultipleOperations();
    useMockStore.getState().disableAll();

    useMockStore.getState().enableAll(["Op1", "Op3"]);
    expect(
      Object.entries(useMockStore.getState().operations).map(([name, { enabled }]) => [
        name,
        enabled,
      ])
    ).toStrictEqual([
      ["Op1", true],
      ["Op2", false],
      ["Op3", true],
    ]);

    useMockStore.getState().disableAll(["Op3"]);
    expect(useMockStore.getState().operations.Op1.enabled).toBe(true);
    expect(useMockStore.getState().operations.Op3.enabled).toBe(false);
  });

  it("switches nothing for no names, and saves nothing for a name it does not know", () => {
    resetStore();
    setupMultipleOperations();
    useMockStore.getState().disableAll();

    useMockStore.getState().enableAll([]);
    useMockStore.getState().enableAll(["NotSaved"]);

    const { operations } = useMockStore.getState();
    expect(Object.keys(operations)).toStrictEqual(["Op1", "Op2", "Op3"]);
    expect(Object.values(operations).map((config) => config.enabled)).toStrictEqual([
      false,
      false,
      false,
    ]);
  });
});

describe("mockStore - workerStatus", () => {
  it("defaults to idle", () => {
    resetStore();
    expect(useMockStore.getState().workerStatus).toBe("idle");
  });

  it("can be set to any status", () => {
    resetStore();
    useMockStore.getState().setWorkerStatus("active");
    expect(useMockStore.getState().workerStatus).toBe("active");

    useMockStore.getState().setWorkerStatus("error");
    expect(useMockStore.getState().workerStatus).toBe("error");
  });

  it("keeps why the worker did not start, and only with the error status", () => {
    resetStore();
    expect(useMockStore.getState().workerError).toBeNull();

    useMockStore.getState().setWorkerStatus("error", "script not found");
    expect(useMockStore.getState().workerError).toBe("script not found");

    useMockStore.getState().setWorkerStatus("error");
    expect(useMockStore.getState().workerError).toBeNull();

    useMockStore.getState().setWorkerStatus("error", "script not found");
    useMockStore.getState().setWorkerStatus("starting");
    expect(useMockStore.getState().workerError).toBeNull();

    // A reason given with another status is not kept.
    useMockStore.getState().setWorkerStatus("active", "stale");
    expect(useMockStore.getState().workerError).toBeNull();
  });
});

describe("mockStore - resetOverrides", () => {
  it("puts back the delay, status, headers, body and error, and keeps the rest", () => {
    resetStore();
    const store = useMockStore.getState();
    store.setEnabled("GetUser", true);
    store.setActiveVariant("GetUser", "empty");
    store.setDelay("GetUser", 1500);
    store.setStatusCode("GetUser", 503, "empty");
    store.setCustomHeaders("GetUser", '{"x-test":"1"}', "empty");
    store.setCustomJsonOverride("GetUser", '{"id":1}', "empty");
    store.setErrorOverride("GetUser", 404);
    store.setDelay("Other", 200);

    useMockStore.getState().resetOverrides("GetUser");

    expect(useMockStore.getState().operations.GetUser).toStrictEqual({
      ...defaultConfig,
      activeVariantId: "empty",
      customHeadersVariantId: undefined,
      customJsonOverrideVariantId: undefined,
      enabled: true,
      statusCodeVariantId: undefined,
    });
    // Another mock is left alone.
    expect(useMockStore.getState().operations.Other?.delay).toBe(200);
  });
});

describe("mockStore - seenOperations", () => {
  it("defaults to empty set", () => {
    resetStore();
    expect(useMockStore.getState().seenOperations.size).toBe(0);
  });

  it("markOperationSeen adds operation to the set", () => {
    resetStore();
    useMockStore.getState().markOperationSeen("GetUser");
    expect(useMockStore.getState().seenOperations.has("GetUser")).toBeTruthy();
  });

  it("markOperationSeen is idempotent", () => {
    resetStore();
    useMockStore.getState().markOperationSeen("GetUser");
    useMockStore.getState().markOperationSeen("GetUser");
    expect(useMockStore.getState().seenOperations.size).toBe(1);
  });

  it("clearSeenOperations resets the set", () => {
    resetStore();
    useMockStore.getState().markOperationSeen("Op1");
    useMockStore.getState().markOperationSeen("Op2");
    useMockStore.getState().clearSeenOperations();
    expect(useMockStore.getState().seenOperations.size).toBe(0);
  });
});

describe("mockStore - filter / sort / isGrouped", () => {
  it("defaults to filter=all, sort=default, isGrouped=true", () => {
    resetStore();
    const state = useMockStore.getState();
    expect(state.filter).toBe("all");
    expect(state.sort).toBe("default");
    expect(state.isGrouped).toBeTruthy();
  });

  it("setFilter updates the filter value", () => {
    resetStore();
    useMockStore.getState().setFilter("rest");
    expect(useMockStore.getState().filter).toBe("rest");
  });

  it("setSort updates the sort value", () => {
    resetStore();
    useMockStore.getState().setSort("a-z");
    expect(useMockStore.getState().sort).toBe("a-z");
  });

  it("setIsGrouped updates the grouped state", () => {
    resetStore();
    useMockStore.getState().setIsGrouped(false);
    expect(useMockStore.getState().isGrouped).toBeFalsy();
  });
});

describe("mockStore - syncWithRegistry", () => {
  it("adds default config for new operations", () => {
    resetStore();
    useMockStore.getState().syncWithRegistry(["GetUser", "GetPosts"]);
    const { operations } = useMockStore.getState();
    expect(operations.GetUser).toBeDefined();
    expect(operations.GetPosts).toBeDefined();
    expect(operations.GetUser.enabled).toBeFalsy();
    expect(operations.GetUser.activeVariantId).toBe("variant-0");
    expect(operations.GetUser.delay).toBe(0);
  });

  it("preserves existing operation config", () => {
    resetStore();
    useMockStore.getState().setEnabled("GetUser", true);
    useMockStore.getState().setDelay("GetUser", 500);

    useMockStore.getState().syncWithRegistry(["GetUser", "GetPosts"]);
    const { operations } = useMockStore.getState();
    expect(operations.GetUser.enabled).toBeTruthy();
    expect(operations.GetUser.delay).toBe(500);
  });

  it("keeps saved config for operations that are not registered yet", () => {
    resetStore();
    useMockStore.getState().setEnabled("GetUser", true);
    useMockStore.getState().setStatusCode("GetPosts", 500);

    // GetPosts is registered later, e.g. by a lazily loaded route
    useMockStore.getState().syncWithRegistry(["GetUser"]);
    expect(useMockStore.getState().operations.GetPosts?.statusCode).toBe(500);

    useMockStore.getState().syncWithRegistry(["GetUser", "GetPosts"]);
    expect(useMockStore.getState().operations.GetPosts?.statusCode).toBe(500);
  });
});

describe("mockStore - unmocked requests", () => {
  const request = (path: string) => ({
    graphql: null,
    key: `GET https://api.example.com${path}`,
    method: "GET",
    url: `https://api.example.com${path}`,
  });

  beforeEach(() => {
    useMockStore.getState().clearUnmockedRequests();
  });

  it("lists a request with a count of one and no answer yet", () => {
    useMockStore.getState().recordUnmockedRequest(request("/a"));

    expect([...useMockStore.getState().unmockedRequests.values()]).toStrictEqual([
      { ...request("/a"), count: 1, responseJson: null, status: null },
    ]);
  });

  it("counts a listed request again and keeps its answer and its place", () => {
    const store = useMockStore.getState();
    store.recordUnmockedRequest(request("/a"));
    store.setUnmockedResponse(request("/a").key, 200, "{}");
    store.recordUnmockedRequest(request("/b"));

    store.recordUnmockedRequest(request("/a"));

    expect([...useMockStore.getState().unmockedRequests.values()]).toStrictEqual([
      { ...request("/a"), count: 2, responseJson: "{}", status: 200 },
      { ...request("/b"), count: 1, responseJson: null, status: null },
    ]);
  });

  it("drops the oldest request once the list is full", () => {
    const store = useMockStore.getState();
    for (let index = 0; index <= MAX_UNMOCKED_REQUESTS; index += 1) {
      store.recordUnmockedRequest(request(`/${index}`));
    }

    const keys = [...useMockStore.getState().unmockedRequests.keys()];
    expect(keys).toHaveLength(MAX_UNMOCKED_REQUESTS);
    expect(keys[0]).toBe(request("/1").key);
    expect(keys.at(-1)).toBe(request(`/${MAX_UNMOCKED_REQUESTS}`).key);
  });

  it("does not list a request by recording an answer for it", () => {
    useMockStore.getState().setUnmockedResponse(request("/a").key, 200, "{}");

    expect(useMockStore.getState().unmockedRequests.size).toBe(0);
  });

  it("removes one request and leaves the others", () => {
    const store = useMockStore.getState();
    store.recordUnmockedRequest(request("/a"));
    store.recordUnmockedRequest(request("/b"));

    store.removeUnmockedRequest(request("/a").key);

    expect([...useMockStore.getState().unmockedRequests.keys()]).toStrictEqual([request("/b").key]);
  });

  it("empties the list", () => {
    useMockStore.getState().recordUnmockedRequest(request("/a"));

    useMockStore.getState().clearUnmockedRequests();

    expect(useMockStore.getState().unmockedRequests.size).toBe(0);
  });
});

describe("mockStore - captured responses", () => {
  /** What is held for the mock, as `[variant id, what it gave]` pairs. */
  const captured = () => [...(useMockStore.getState().capturedResponseData.get("GET /a") ?? [])];

  beforeEach(() => {
    useMockStore.setState({ capturedResponseData: new Map() });
  });

  it("keeps a variant's JSON under the variant that gave it", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });

    expect(captured()).toStrictEqual([["variant-0", { json: "{}" }]]);
  });

  it("keeps a variant's JSON when a later answer of its has none", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: null });

    expect(captured()).toStrictEqual([["variant-0", { json: "{}" }]]);
  });

  it("replaces a variant's JSON with the JSON of a later answer of its", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "[]" });

    expect(captured()).toStrictEqual([["variant-0", { json: "[]" }]]);
  });

  it("keeps what one variant gave while another answers, with JSON or without", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    useMockStore.getState().setCapturedResponse("GET /a", "not-found", { json: null });

    expect(captured()).toStrictEqual([
      ["variant-0", { json: "{}" }],
      ["not-found", { json: null }],
    ]);

    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "[]" });

    expect(captured()).toStrictEqual([
      ["variant-0", { json: "[]" }],
      ["not-found", { json: null }],
    ]);
  });

  it("keeps the same state for an answer that tells nothing new", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    const before = useMockStore.getState().capturedResponseData;

    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: null });

    expect(useMockStore.getState().capturedResponseData).toBe(before);
  });

  it("holds the status the variant answered with next to its JSON", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { status: 201 });

    expect(captured()).toStrictEqual([["variant-0", { status: 201 }]]);

    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });

    expect(captured()).toStrictEqual([["variant-0", { json: "{}", status: 201 }]]);
  });

  it("takes the status of a later answer and keeps the JSON when that answer has none", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}", status: 200 });
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { status: 404 });
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: null });

    expect(captured()).toStrictEqual([["variant-0", { json: "{}", status: 404 }]]);
  });

  it("holds the headers the variant answered with, a header sent twice listed twice", () => {
    const headers: [string, string][] = [
      ["content-type", "application/json"],
      ["set-cookie", "a=1"],
      ["set-cookie", "b=2"],
    ];
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { headers, status: 200 });

    expect(captured()).toStrictEqual([["variant-0", { headers, status: 200 }]]);
  });

  it("keeps the same state for an answer with the same status and headers", () => {
    const answer = (): { headers: [string, string][]; status: number } => ({
      headers: [["content-type", "text/plain"]],
      status: 200,
    });
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", answer());
    const before = useMockStore.getState().capturedResponseData;

    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", answer());

    expect(useMockStore.getState().capturedResponseData).toBe(before);

    useMockStore
      .getState()
      .setCapturedResponse("GET /a", "variant-0", { headers: [["content-type", "text/csv"]] });

    expect(captured()).toStrictEqual([
      ["variant-0", { headers: [["content-type", "text/csv"]], status: 200 }],
    ]);
  });

  it("holds one mock's answers apart from another's", () => {
    useMockStore.getState().setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    useMockStore.getState().setCapturedResponse("GET /b", "variant-0", { json: "[]" });

    expect(captured()).toStrictEqual([["variant-0", { json: "{}" }]]);
  });
});

describe("mockStore - panel-made mocks", () => {
  const mock = {
    body: "{}",
    graphql: null,
    method: "GET",
    status: 200,
    url: "https://api.example.com/a",
  };

  beforeEach(() => {
    useMockStore.setState({ capturedResponseData: new Map(), operations: {}, panelMocks: {} });
  });

  it("saves a mock under its operation name", () => {
    useMockStore.getState().addPanelMock("GET /a", mock);

    expect(useMockStore.getState().panelMocks).toStrictEqual({ "GET /a": mock });
  });

  it("forgets a mock and its captured response, and keeps the others", () => {
    const store = useMockStore.getState();
    store.addPanelMock("GET /a", mock);
    store.addPanelMock("GET /b", mock);
    store.setCapturedResponse("GET /a", "variant-0", { json: "{}" });
    store.setCapturedResponse("GET /a", "empty", { json: "[]" });
    store.setCapturedResponse("GET /b", "variant-0", { json: "{}" });

    store.removePanelMock("GET /a");

    expect(useMockStore.getState().panelMocks).toStrictEqual({ "GET /b": mock });
    expect([...useMockStore.getState().capturedResponseData.keys()]).toStrictEqual(["GET /b"]);
  });

  it("keeps the settings of a mock whose definition it forgets", () => {
    const store = useMockStore.getState();
    store.addPanelMock("GET /a", mock);
    store.setEnabled("GET /a", true);

    store.removePanelMock("GET /a");

    expect(useMockStore.getState().operations["GET /a"]?.enabled).toBe(true);
  });

  describe("a deleted mock", () => {
    beforeEach(() => {
      useMockStore.setState({ seenOperations: new Set() });
      const store = useMockStore.getState();
      for (const name of ["GET /a", "GET /b"]) {
        store.addPanelMock(name, mock);
        store.setEnabled(name, true);
        store.setStatusCode(name, 503);
        store.setCapturedResponse(name, "variant-0", { json: "{}" });
        store.markOperationSeen(name);
      }
    });

    it("is forgotten altogether: its definition, settings, captured responses and LIVE mark", () => {
      useMockStore.getState().forgetPanelMock("GET /a");

      const state = useMockStore.getState();
      expect(Object.keys(state.panelMocks)).toStrictEqual(["GET /b"]);
      expect(Object.keys(state.operations)).toStrictEqual(["GET /b"]);
      expect([...state.capturedResponseData.keys()]).toStrictEqual(["GET /b"]);
      expect([...state.seenOperations]).toStrictEqual(["GET /b"]);
    });

    it("leaves the other mocks as they were", () => {
      const before = useMockStore.getState();

      before.forgetPanelMock("GET /a");

      const after = useMockStore.getState();
      expect(after.panelMocks["GET /b"]).toBe(before.panelMocks["GET /b"]);
      expect(after.operations["GET /b"]).toBe(before.operations["GET /b"]);
      expect(after.capturedResponseData.get("GET /b")).toBe(
        before.capturedResponseData.get("GET /b")
      );
    });

    it("changes nothing when nothing is held under the name", () => {
      const before = useMockStore.getState();

      before.forgetPanelMock("GET /never-made");

      const after = useMockStore.getState();
      expect(after.panelMocks).toBe(before.panelMocks);
      expect(after.operations).toBe(before.operations);
      expect(after.capturedResponseData).toBe(before.capturedResponseData);
      expect(after.seenOperations).toBe(before.seenOperations);
    });
  });
});
