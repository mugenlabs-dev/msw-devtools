import { renderHook } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { onMockUpdate } from "#/adapter/event-bus";
import { mockRegistry, registerRestMocks } from "#/registry/registry";
import { defaultConfig, useMockStore } from "#/store/store";
import { useBulkActions } from "./hooks";

/** Which of the saved mocks are on. */
const switches = () =>
  Object.fromEntries(
    Object.entries(useMockStore.getState().operations).map(([name, { enabled }]) => [name, enabled])
  );

describe("All on and All off", () => {
  beforeEach(() => {
    registerRestMocks(
      { handler: http.get("/api/user", () => HttpResponse.json({})), operationName: "GetUser" },
      { handler: http.get("/api/users", () => HttpResponse.json([])), operationName: "ListUsers" }
    );
  });

  afterEach(() => {
    for (const descriptor of mockRegistry.getAll()) {
      mockRegistry.unregister(descriptor.operationName);
    }
    useMockStore.setState({ operations: {} });
  });

  it("All on switches on the registered mocks and leaves one saved for a route that is not loaded", () => {
    useMockStore.setState({
      operations: {
        GetUser: { ...defaultConfig, enabled: false },
        ListUsers: { ...defaultConfig, enabled: false },
        NotLoaded: { ...defaultConfig, enabled: false },
      },
    });
    const { result } = renderHook(() => useBulkActions());

    result.current.handleEnableAll();

    expect(switches()).toStrictEqual({ GetUser: true, ListUsers: true, NotLoaded: false });
  });

  it("All off switches off the registered mocks and leaves one saved for a route that is not loaded", () => {
    useMockStore.setState({
      operations: {
        GetUser: { ...defaultConfig, enabled: true },
        ListUsers: { ...defaultConfig, enabled: true },
        NotLoaded: { ...defaultConfig, enabled: true },
      },
    });
    const { result } = renderHook(() => useBulkActions());

    result.current.handleDisableAll();

    expect(switches()).toStrictEqual({ GetUser: false, ListUsers: false, NotLoaded: true });
  });

  it("switches a mock registered after the panel was shown", () => {
    const { result } = renderHook(() => useBulkActions());
    registerRestMocks({
      handler: http.get("/api/late", () => HttpResponse.json({})),
      operationName: "RegisteredLater",
    });
    // The worker manager does this when the registry changes.
    useMockStore.getState().syncWithRegistry(["RegisteredLater"]);

    result.current.handleEnableAll();

    expect(switches().RegisteredLater).toBe(true);
  });

  it("tells the adapters once, for all the mocks", () => {
    const listener = vi.fn();
    const unsubscribe = onMockUpdate(listener);
    const { result } = renderHook(() => useBulkActions());

    result.current.handleEnableAll();
    result.current.handleDisableAll();

    expect(listener.mock.calls).toStrictEqual([
      [{ changeType: "enable-all", operationName: "*" }],
      [{ changeType: "disable-all", operationName: "*" }],
    ]);
    unsubscribe();
  });
});
