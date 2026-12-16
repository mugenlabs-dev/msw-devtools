import type { PersistedMockState } from "./store";

const STORAGE_KEY = "msw-devtools-store";

const fallback: PersistedMockState = {
  collapsedGroups: [],
  filter: "all",
  isGrouped: true,
  operations: {},
  panelMocks: {},
  sort: "default",
};

describe("sanitizePersistedState", () => {
  let sanitize: typeof import("./store").sanitizePersistedState;
  let defaults: typeof import("./store").defaultConfig;

  beforeEach(async () => {
    vi.resetModules();
    ({ defaultConfig: defaults, sanitizePersistedState: sanitize } = await import("./store"));
  });

  it("returns the fallback for non-object input", () => {
    expect(sanitize(null, fallback)).toBe(fallback);
    expect(sanitize("nope", fallback)).toBe(fallback);
    expect(sanitize(42, fallback)).toBe(fallback);
  });

  it("drops malformed top-level fields", () => {
    const result = sanitize(
      { collapsedGroups: "not-an-array", filter: "bogus", isGrouped: "yes", sort: 3 },
      fallback
    );
    expect(result).toStrictEqual(fallback);
  });

  it("keeps a saved edited filter", () => {
    expect(sanitize({ filter: "edited" }, fallback).filter).toBe("edited");
  });

  it("keeps only string entries in collapsedGroups", () => {
    const result = sanitize({ collapsedGroups: ["Users", 1, null, "Auth"] }, fallback);
    expect(result.collapsedGroups).toStrictEqual(["Users", "Auth"]);
  });

  it("keeps well-formed panel-made mocks and drops the rest", () => {
    const rest = { body: "{}", graphql: null, method: "GET", status: 200, url: "https://a.test/a" };
    const gql = {
      body: '{"data":{}}',
      graphql: { operationName: "GetTeam", operationType: "mutation" },
      method: "POST",
      status: 200,
      url: "https://a.test/graphql",
    };
    const result = sanitize(
      {
        panelMocks: {
          "GET /a": { ...rest, extra: true },
          GetTeam: gql,
          NoBody: { ...rest, body: 1 },
          NoGraphqlField: { body: "{}", method: "GET", status: 200, url: "https://a.test/b" },
          NoMethod: { ...rest, method: null },
          NoStatus: { ...rest, status: "200" },
          NoUrl: { ...rest, url: undefined },
          NotAnObject: "mock",
          Subscription: { ...gql, graphql: { operationName: "On", operationType: "subscription" } },
          Unnamed: { ...gql, graphql: { operationName: null, operationType: "query" } },
        },
      },
      fallback
    );

    expect(result.panelMocks).toStrictEqual({
      "GET /a": rest,
      GetTeam: gql,
      NoGraphqlField: { ...rest, url: "https://a.test/b" },
    });
  });

  it("keeps panel-made mocks out of a state that has none saved", () => {
    expect(sanitize({ panelMocks: "nope" }, fallback).panelMocks).toStrictEqual({});
  });

  it("takes the saved panel-made mocks as the whole set, so one deleted in another tab stays deleted", () => {
    const kept = { body: "{}", graphql: null, method: "GET", status: 200, url: "https://a.test/a" };
    const deletedElsewhere = { ...kept, url: "https://a.test/b" };
    const thisTab = { ...fallback, panelMocks: { "GET /a": kept, "GET /b": deletedElsewhere } };

    expect(sanitize({ panelMocks: { "GET /a": kept } }, thisTab).panelMocks).toStrictEqual({
      "GET /a": kept,
    });
  });

  it("keeps this tab's panel-made mocks when what is saved has no set of them", () => {
    const kept = { body: "{}", graphql: null, method: "GET", status: 200, url: "https://a.test/a" };
    const thisTab = { ...fallback, panelMocks: { "GET /a": kept } };

    expect(sanitize({ filter: "live" }, thisTab).panelMocks).toStrictEqual({ "GET /a": kept });
  });

  it("keeps the saved order of the operations, with this tab's unsaved ones after them", () => {
    const result = sanitize(
      { operations: { B: { enabled: true }, A: { enabled: true } } },
      { ...fallback, operations: { A: defaults, Mine: defaults, B: defaults } }
    );
    expect(Object.keys(result.operations)).toStrictEqual(["B", "A", "Mine"]);
    expect(result.operations.A.enabled).toBe(true);
    expect(result.operations.Mine).toBe(defaults);
  });

  it("normalises operation configs and keeps a saved variant id as it is", () => {
    const result = sanitize(
      {
        operations: {
          Broken: null,
          Legacy: { activeVariantId: "success", enabled: true },
          Partial: {
            delay: -5,
            customJsonOverrideVariantId: 7,
            errorOverride: 418,
            statusCode: "500",
          },
          Written: { customJsonOverride: "{}", customJsonOverrideVariantId: "error" },
        },
      },
      fallback
    );
    expect(result.operations.Broken).toStrictEqual(defaults);
    // The pre-variant "success" id is no variant's id, so it resolves to the
    // first variant when read. A variant labelled "Success" has this id too,
    // and rewriting it lost that selection on every reload.
    expect(result.operations.Legacy).toStrictEqual({
      ...defaults,
      activeVariantId: "success",
      enabled: true,
    });
    expect(result.operations.Partial).toStrictEqual(defaults);
    expect(result.operations.Written).toStrictEqual({
      ...defaults,
      customJsonOverride: "{}",
      customJsonOverrideVariantId: "error",
    });
  });
});

describe("persistence key", () => {
  const slot = Symbol.for("@mugenlabs/msw-devtools.persistence-key");

  // Earlier suites load the store, which fixes the key on the shared slot.
  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[slot];
  });

  afterEach(() => {
    delete (globalThis as Record<symbol, unknown>)[slot];
    localStorage.removeItem("msw-devtools-store:2");
    localStorage.removeItem(STORAGE_KEY);
  });

  it("hydrates from the key set before the store module loads", async () => {
    localStorage.setItem(
      "msw-devtools-store:2",
      JSON.stringify({
        state: { filter: "live", operations: { GetUser: { enabled: true } } },
        version: 0,
      })
    );
    vi.resetModules();
    const { setPersistenceKey } = await import("./persistence-key");
    setPersistenceKey("msw-devtools-store:2");
    const { useMockStore } = await import("./store");

    expect(useMockStore.getState().filter).toBe("live");
    expect(useMockStore.getState().operations.GetUser.enabled).toBe(true);
  });

  it("writes to the custom key and leaves the default key alone", async () => {
    vi.resetModules();
    const { setPersistenceKey } = await import("./persistence-key");
    setPersistenceKey("msw-devtools-store:2");
    const { useMockStore } = await import("./store");

    useMockStore.getState().setFilter("live");

    expect(localStorage.getItem("msw-devtools-store:2")).toContain('"filter":"live"');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("rehydrates when another tab writes the custom key", async () => {
    vi.resetModules();
    const { setPersistenceKey } = await import("./persistence-key");
    setPersistenceKey("msw-devtools-store:2");
    const { useMockStore } = await import("./store");
    const value = JSON.stringify({ state: { filter: "live" }, version: 0 });
    localStorage.setItem("msw-devtools-store:2", value);

    window.dispatchEvent(
      new StorageEvent("storage", { key: "msw-devtools-store:2", newValue: value })
    );

    await vi.waitFor(() => expect(useMockStore.getState().filter).toBe("live"));
  });

  it("warns and keeps the opened key when set after the store loads", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.resetModules();
    const { useMockStore } = await import("./store");
    const { getPersistenceKey, setPersistenceKey } = await import("./persistence-key");

    setPersistenceKey("msw-devtools-store:2");
    useMockStore.getState().setFilter("live");

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("has no effect"));
    expect(getPersistenceKey()).toBe(STORAGE_KEY);
    expect(localStorage.getItem("msw-devtools-store:2")).toBeNull();
    warn.mockRestore();
  });
});

describe("store hydration", () => {
  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY);
  });

  it("does not throw when localStorage holds corrupt state", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { collapsedGroups: 7, operations: { GetUser: null } }, version: 0 })
    );
    vi.resetModules();

    const { useMockStore } = await import("./store");

    expect(useMockStore.getState().collapsedGroups).toStrictEqual(new Set());
    expect(useMockStore.getState().operations.GetUser.enabled).toBe(false);
  });
});

describe("store persistence writes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(STORAGE_KEY);
  });

  it("does not rewrite storage for state that is not persisted", async () => {
    vi.resetModules();
    const { useMockStore } = await import("./store");
    useMockStore.getState().setEnabled("GetUser", true);
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    useMockStore.getState().markOperationSeen("GetUser");
    useMockStore.getState().setCapturedResponse("GetUser", "variant-0", { json: "{}" });

    expect(setItem).not.toHaveBeenCalled();
  });

  it("keeps working when storage is full", async () => {
    vi.resetModules();
    const { useMockStore } = await import("./store");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });

    expect(() => useMockStore.getState().setEnabled("GetUser", true)).not.toThrow();
    expect(useMockStore.getState().operations.GetUser.enabled).toBe(true);
  });

  it("says a save failed while storage is full, and stops saying so once a save goes through", async () => {
    vi.resetModules();
    const { useMockStore } = await import("./store");
    const { saveStatus } = await import("./save-status");
    const changed = vi.fn();
    saveStatus.subscribe(changed);
    expect(saveStatus.hasFailed()).toBe(false);

    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    useMockStore.getState().setEnabled("GetUser", true);
    expect(saveStatus.hasFailed()).toBe(true);
    // A change that is not saved writes nothing, so it says nothing new.
    useMockStore.getState().markOperationSeen("GetUser");
    expect(saveStatus.hasFailed()).toBe(true);
    expect(changed).toHaveBeenCalledTimes(1);

    setItem.mockRestore();
    useMockStore.getState().setEnabled("GetUser", false);
    expect(saveStatus.hasFailed()).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")).toMatchObject({
      state: { operations: { GetUser: { enabled: false } } },
    });
  });

  it("stops saying a save failed when the state is back to what is saved", async () => {
    vi.resetModules();
    const { useMockStore } = await import("./store");
    const { saveStatus } = await import("./save-status");
    useMockStore.getState().setEnabled("GetUser", true);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    useMockStore.getState().setEnabled("GetUser", false);
    expect(saveStatus.hasFailed()).toBe(true);

    useMockStore.getState().setEnabled("GetUser", true);

    expect(saveStatus.hasFailed()).toBe(false);
  });

  it("picks up changes another tab wrote", async () => {
    vi.resetModules();
    const { useMockStore } = await import("./store");
    useMockStore.getState().setEnabled("GetUser", false);

    const otherTab = {
      state: { operations: { GetUser: { enabled: true } } },
      version: 0,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(otherTab));
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useMockStore.getState().operations.GetUser.enabled).toBe(true);
  });
});
