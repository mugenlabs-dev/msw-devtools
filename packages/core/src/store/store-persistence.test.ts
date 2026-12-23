import type { MockUpdateEvent } from "#/adapter/types";

import type { PersistedMockState } from "./store";
import type { OperationMockConfig } from "./types";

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
            customHeadersVariantId: 7,
            customJsonOverrideVariantId: 7,
            statusCodeVariantId: 7,
            errorOverride: 418,
            statusCode: "500",
          },
          Written: {
            customHeaders: "{}",
            customHeadersVariantId: "error",
            customJsonOverride: "{}",
            customJsonOverrideVariantId: "error",
            statusCode: 404,
            statusCodeVariantId: "error",
          },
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
      customHeaders: "{}",
      customHeadersVariantId: "error",
      customJsonOverride: "{}",
      customJsonOverrideVariantId: "error",
      statusCode: 404,
      statusCodeVariantId: "error",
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

  describe("telling the adapters what another tab changed", () => {
    afterEach(() => {
      vi.doUnmock("#/adapter/event-bus");
    });

    /**
     * Loads a store and gives what it tells the adapters. Every store loaded by
     * this file listens to the same window, so only this one's telling is read.
     */
    const loadStore = async () => {
      vi.resetModules();
      const told: MockUpdateEvent[] = [];
      vi.doMock("#/adapter/event-bus", () => ({
        dispatchMockUpdate: (operationName: string, changeType: MockUpdateEvent["changeType"]) => {
          told.push({ changeType, operationName });
        },
      }));
      return { ...(await import("./store")), told };
    };

    /** Has a store hold `mine` and another tab save `theirs`, and gives what the adapters were told. */
    const toldAfter = async (
      mine: Record<string, Partial<OperationMockConfig>>,
      theirs: Record<string, Partial<OperationMockConfig>>
    ) => {
      const { defaultConfig, told, useMockStore } = await loadStore();
      useMockStore.setState({
        operations: Object.fromEntries(
          Object.entries(mine).map(([name, config]) => [name, { ...defaultConfig, ...config }])
        ),
      });

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ state: { operations: theirs }, version: 0 })
      );
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      return told;
    };

    it("tells them the mock another tab switched", async () => {
      const told = await toldAfter(
        { GetUser: { enabled: false }, ListUsers: { enabled: true } },
        { GetUser: { enabled: true }, ListUsers: { enabled: true } }
      );

      expect(told).toStrictEqual([{ changeType: "toggle", operationName: "GetUser" }]);
    });

    it("names what another tab changed on the mock", async () => {
      const mine = { GetUser: { enabled: true } };
      const theirs = (change: Partial<OperationMockConfig>) => ({
        GetUser: { enabled: true, ...change },
      });

      await expect(toldAfter(mine, theirs({ activeVariantId: "empty" }))).resolves.toStrictEqual([
        { changeType: "variant", operationName: "GetUser" },
      ]);
      await expect(toldAfter(mine, theirs({ errorOverride: 500 }))).resolves.toStrictEqual([
        { changeType: "error-override", operationName: "GetUser" },
      ]);
      await expect(toldAfter(mine, theirs({ statusCode: 404 }))).resolves.toStrictEqual([
        { changeType: "status-override", operationName: "GetUser" },
      ]);
      await expect(toldAfter(mine, theirs({ customHeaders: "{}" }))).resolves.toStrictEqual([
        { changeType: "headers-override", operationName: "GetUser" },
      ]);
      await expect(toldAfter(mine, theirs({ customJsonOverride: "{}" }))).resolves.toStrictEqual([
        { changeType: "json-override", operationName: "GetUser" },
      ]);
      await expect(toldAfter(mine, theirs({ delay: 500 }))).resolves.toStrictEqual([
        { changeType: "delay-override", operationName: "GetUser" },
      ]);
    });

    it("tells them nothing when no mock answers differently", async () => {
      const told = await toldAfter(
        { GetUser: { enabled: true, statusCode: 404 } },
        { GetUser: { enabled: true, statusCode: 404 } }
      );

      expect(told).toStrictEqual([]);
    });

    it("tells them nothing of a mock another tab registered and left off", async () => {
      const told = await toldAfter(
        { GetUser: { enabled: true } },
        { GetUser: { enabled: true }, ListUsers: { enabled: false } }
      );

      expect(told).toStrictEqual([]);
    });

    it("tells them nothing when another key of the storage changes", async () => {
      const { told, useMockStore } = await loadStore();
      useMockStore.getState().setEnabled("GetUser", false);

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ state: { operations: { GetUser: { enabled: true } } }, version: 0 })
      );
      window.dispatchEvent(new StorageEvent("storage", { key: "something-else" }));
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(told).toStrictEqual([]);
      expect(useMockStore.getState().operations.GetUser.enabled).toBe(false);
    });

    it("tells several mocks as one event, since the adapters refetch on each", async () => {
      const told = await toldAfter(
        { GetUser: { enabled: true }, ListUsers: { enabled: true } },
        { GetUser: { enabled: true, statusCode: 404 }, ListUsers: { delay: 100, enabled: true } }
      );

      expect(told).toStrictEqual([{ changeType: "status-override", operationName: "*" }]);
    });

    it("tells All on and All off in another tab as what they are", async () => {
      const off = { GetUser: { enabled: false }, ListUsers: { enabled: false } };
      const on = { GetUser: { enabled: true }, ListUsers: { enabled: true } };

      await expect(toldAfter(off, on)).resolves.toStrictEqual([
        { changeType: "enable-all", operationName: "*" },
      ]);
      await expect(toldAfter(on, off)).resolves.toStrictEqual([
        { changeType: "disable-all", operationName: "*" },
      ]);
    });
  });
});

describe("two tabs that save before they read each other", () => {
  const panelMock = {
    body: "{}",
    graphql: null,
    method: "GET",
    status: 200,
    url: "https://api.example.com/api/users",
  };

  /**
   * Loads the store as a tab does. Its `storage` listener is kept from the
   * window, so that `hear` tells this tab alone of a save, when the test says so.
   */
  const openTab = async () => {
    vi.resetModules();
    const heard: EventListener[] = [];
    const listen = vi
      .spyOn(window, "addEventListener")
      .mockImplementation((_type, listener) => heard.push(listener as EventListener));
    const { useMockStore } = await import("./store");
    const { saveStatus } = await import("./save-status");
    listen.mockRestore();
    return {
      hear: async () => {
        for (const listener of heard) {
          listener(new StorageEvent("storage", { key: STORAGE_KEY }));
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
      },
      saveStatus,
      state: () => useMockStore.getState(),
    };
  };

  const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}").state;

  /** Storage that takes no text longer than this. */
  const limitStorage = (longest: number) => {
    const { setItem } = Storage.prototype;
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function limited(
      this: Storage,
      key,
      value
    ) {
      if (value.length > longest) {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      setItem.call(this, key, value);
    });
  };

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("keeps a mock deleted that the other tab still held when it saved", async () => {
    const a = await openTab();
    a.state().addPanelMock("GET /api/users", panelMock);
    a.state().setEnabled("GET /api/users", true);
    const b = await openTab();
    expect(b.state().panelMocks).toHaveProperty("GET /api/users");

    a.state().forgetPanelMock("GET /api/users");
    b.state().setSort("a-z");
    // A second save before it hears must not bring the mock back either.
    b.state().setFilter("enabled");
    // Nor does a change to the deleted mock itself.
    b.state().setDelay("GET /api/users", 100);

    expect(saved()).toMatchObject({
      filter: "enabled",
      operations: {},
      panelMocks: {},
      sort: "a-z",
    });
    expect(saved().operations).not.toHaveProperty("GET /api/users");
    expect(saved().panelMocks).not.toHaveProperty("GET /api/users");

    await a.hear();
    await b.hear();
    expect(a.state().panelMocks).toStrictEqual({});
    expect(b.state().panelMocks).toStrictEqual({});
    expect(a.state().sort).toBe("a-z");
  });

  it("keeps what each tab changed: a setting, a mock, a group, a mock made in the panel", async () => {
    const a = await openTab();
    a.state().syncWithRegistry(["Users", "Orders"]);
    a.state().toggleGroupCollapsed("Old");
    const b = await openTab();

    a.state().setEnabled("Users", true);
    a.state().addPanelMock("GET /api/users", panelMock);
    a.state().toggleGroupCollapsed("Mine");
    a.state().setIsGrouped(false);
    b.state().setDelay("Orders", 100);
    b.state().toggleGroupCollapsed("Old");
    b.state().toggleGroupCollapsed("Theirs");
    b.state().setFilter("live");
    await a.hear();
    await b.hear();

    for (const tab of [a, b]) {
      expect(tab.state()).toMatchObject({
        collapsedGroups: new Set(["Mine", "Theirs"]),
        filter: "live",
        isGrouped: false,
        operations: { Orders: { delay: 100 }, Users: { enabled: true } },
        panelMocks: { "GET /api/users": panelMock },
      });
    }
  });

  it("keeps the settings another tab saved for a mock this tab only registers", async () => {
    const a = await openTab();
    const b = await openTab();

    a.state().setEnabled("Users", true);
    b.state().syncWithRegistry(["Users"]);
    await b.hear();

    expect(saved().operations.Users.enabled).toBe(true);
    expect(b.state().operations.Users.enabled).toBe(true);
  });

  it("replaces a saved text it cannot read", async () => {
    const tab = await openTab();
    tab.state().setEnabled("Users", true);

    localStorage.setItem(STORAGE_KEY, "{");
    tab.state().setSort("a-z");

    expect(saved()).toMatchObject({ operations: { Users: { enabled: true } }, sort: "a-z" });
  });

  it("keeps a change it could not save when another tab saves, and goes on saying so", async () => {
    const a = await openTab();
    a.state().syncWithRegistry(["Users", "Orders"]);
    const b = await openTab();
    limitStorage(2000);
    const long = JSON.stringify("x".repeat(3000));
    a.state().setCustomJsonOverride("Users", long);
    expect(a.saveStatus.hasFailed()).toBe(true);

    b.state().setDelay("Orders", 100);
    await a.hear();

    expect(a.state().operations.Users.customJsonOverride).toBe(long);
    expect(a.state().operations.Orders.delay).toBe(100);
    expect(a.saveStatus.hasFailed()).toBe(true);
    expect(saved().operations.Users.customJsonOverride).toBeNull();
  });

  it("saves the change once another tab has made room for it", async () => {
    const a = await openTab();
    a.state().syncWithRegistry(["Users"]);
    const b = await openTab();
    const limit = limitStorage(2000);
    const long = JSON.stringify("x".repeat(3000));
    a.state().setCustomJsonOverride("Users", long);

    limit.mockRestore();
    b.state().setSort("a-z");
    await a.hear();

    expect(a.saveStatus.hasFailed()).toBe(false);
    expect(saved()).toMatchObject({
      operations: { Users: { customJsonOverride: long } },
      sort: "a-z",
    });
  });
});
