import { renderHook } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ChangeEvent } from "react";
import { onMockUpdate } from "#/adapter/event-bus";
import { mockRegistry, registerRestMocks } from "#/registry/registry";
import { defaultConfig, useMockStore } from "#/store/store";
import { useErrorOverrideHandler, useFieldHandlers, useHeaderAndResetHandlers } from "./hooks";

const inputChange = (value: string): ChangeEvent<HTMLInputElement> =>
  ({
    target: { value },
  }) as ChangeEvent<HTMLInputElement>;

describe("operation-detail handlers", () => {
  beforeEach(() => {
    useMockStore.setState({
      operations: {
        GetUser: { ...defaultConfig, enabled: true },
      },
    });
  });

  it("writes a JSON override for the variant that answers", () => {
    registerRestMocks({
      operationName: "GetUser",
      variants: [
        { handler: http.get("/api/user", () => HttpResponse.json({})), label: "Success" },
        { handler: http.get("/api/user", () => HttpResponse.json({})), label: "Error" },
      ],
    });
    const { result } = renderHook(() => useFieldHandlers("GetUser"));

    // Nothing is selected yet, so the first variant answers.
    result.current.handleJsonChange('{"a":1}');
    expect(useMockStore.getState().operations.GetUser.customJsonOverrideVariantId).toBe("success");

    useMockStore.getState().setActiveVariant("GetUser", "error");
    result.current.handleJsonChange('{"a":2}');
    expect(useMockStore.getState().operations.GetUser.customJsonOverrideVariantId).toBe("error");
    mockRegistry.unregister("GetUser");
  });

  it("writes a status and headers for the variant that answers", () => {
    registerRestMocks({
      operationName: "GetUser",
      variants: [
        { handler: http.get("/api/user", () => HttpResponse.json({})), label: "Success" },
        { handler: http.get("/api/user", () => HttpResponse.json({})), label: "Error" },
      ],
    });
    const fields = renderHook(() => useFieldHandlers("GetUser"));
    const headers = renderHook(() => useHeaderAndResetHandlers("GetUser"));

    fields.result.current.handleStatusCodeChange(inputChange("404"));
    headers.result.current.handleHeadersChange('{"x-a":"1"}');
    expect(useMockStore.getState().operations.GetUser).toMatchObject({
      customHeadersVariantId: "success",
      statusCodeVariantId: "success",
    });

    useMockStore.getState().setActiveVariant("GetUser", "error");
    fields.result.current.handleStatusCodeChange(inputChange("500"));
    headers.result.current.handleHeadersChange('{"x-a":"2"}');
    expect(useMockStore.getState().operations.GetUser).toMatchObject({
      customHeadersVariantId: "error",
      statusCodeVariantId: "error",
    });
    mockRegistry.unregister("GetUser");
  });

  it("dispatches delay-override when the delay input changes", () => {
    const listener = vi.fn();
    const unsubscribe = onMockUpdate(listener);
    const { result } = renderHook(() => useFieldHandlers("GetUser"));

    result.current.handleDelayChange(inputChange("250"));

    expect(useMockStore.getState().operations.GetUser.delay).toBe(250);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith({
      changeType: "delay-override",
      operationName: "GetUser",
    });
    unsubscribe();
  });

  it("dispatches delay-override with delay 0 when the input is not a number", () => {
    const listener = vi.fn();
    const unsubscribe = onMockUpdate(listener);
    const { result } = renderHook(() => useFieldHandlers("GetUser"));

    result.current.handleDelayChange(inputChange(""));

    expect(useMockStore.getState().operations.GetUser.delay).toBe(0);
    expect(listener).toHaveBeenCalledWith({
      changeType: "delay-override",
      operationName: "GetUser",
    });
    unsubscribe();
  });

  it("dispatches error-override instead of toggle", () => {
    const listener = vi.fn();
    const unsubscribe = onMockUpdate(listener);
    const { result } = renderHook(() => useErrorOverrideHandler("GetUser"));

    result.current.handleErrorOverrideChange(500);

    expect(useMockStore.getState().operations.GetUser.errorOverride).toBe(500);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith({
      changeType: "error-override",
      operationName: "GetUser",
    });
    unsubscribe();
  });
});
