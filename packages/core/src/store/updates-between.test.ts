import { defaultConfig } from "./store";
import type { OperationMockConfig } from "./types";
import { updatesBetween } from "./updates-between";

const mock = (changes: Partial<OperationMockConfig> = {}): OperationMockConfig => ({
  ...defaultConfig,
  enabled: true,
  ...changes,
});

describe("updatesBetween", () => {
  it("gives nothing when every mock is as it was", () => {
    expect(updatesBetween({}, {})).toStrictEqual([]);
    expect(
      updatesBetween({ A: mock(), B: mock({ delay: 5 }) }, { A: mock(), B: mock({ delay: 5 }) })
    ).toStrictEqual([]);
  });

  it("names the one mock that changed and what changed on it", () => {
    expect(
      updatesBetween({ A: mock(), B: mock() }, { A: mock(), B: mock({ delay: 5 }) })
    ).toStrictEqual([{ changeType: "delay-override", operationName: "B" }]);
  });

  it("names the first of several changes on one mock: the switch, the variant, the error, then the overrides", () => {
    const every = mock({
      activeVariantId: "other",
      customHeaders: "{}",
      customJsonOverride: "{}",
      delay: 5,
      enabled: false,
      errorOverride: 500,
      statusCode: 404,
    });

    expect(updatesBetween({ A: mock() }, { A: every })[0]?.changeType).toBe("toggle");
    expect(updatesBetween({ A: mock() }, { A: { ...every, enabled: true } })[0]?.changeType).toBe(
      "variant"
    );
    expect(
      updatesBetween(
        { A: mock() },
        { A: mock({ delay: 5, errorOverride: 500, statusCode: 404 }) }
      )[0]?.changeType
    ).toBe("error-override");
  });

  it("tells a body that now belongs to another variant as a body change", () => {
    const before = mock({ customJsonOverride: "{}", customJsonOverrideVariantId: "variant-0" });
    const after = mock({ customJsonOverride: "{}", customJsonOverrideVariantId: "variant-1" });

    expect(updatesBetween({ A: before }, { A: after })).toStrictEqual([
      { changeType: "json-override", operationName: "A" },
    ]);
  });

  it("tells a status or headers that now belong to another variant as their change", () => {
    expect(
      updatesBetween(
        { A: mock({ statusCode: 404, statusCodeVariantId: "variant-0" }) },
        { A: mock({ statusCode: 404, statusCodeVariantId: "variant-1" }) }
      )
    ).toStrictEqual([{ changeType: "status-override", operationName: "A" }]);
    expect(
      updatesBetween(
        { A: mock({ customHeaders: "{}", customHeadersVariantId: "variant-0" }) },
        { A: mock({ customHeaders: "{}", customHeadersVariantId: "variant-1" }) }
      )
    ).toStrictEqual([{ changeType: "headers-override", operationName: "A" }]);
  });

  it("tells a mock that came or went as switched", () => {
    expect(updatesBetween({}, { A: mock() })).toStrictEqual([
      { changeType: "toggle", operationName: "A" },
    ]);
    expect(updatesBetween({ A: mock() }, {})).toStrictEqual([
      { changeType: "toggle", operationName: "A" },
    ]);
    expect(updatesBetween({ A: mock({ enabled: false }) }, {})).toStrictEqual([
      { changeType: "toggle", operationName: "A" },
    ]);
  });

  it("tells nothing of a mock that is off and came: its request goes to the network all along", () => {
    expect(updatesBetween({}, { A: mock({ enabled: false, statusCode: 404 }) })).toStrictEqual([]);
  });

  it("gives one event for all the mocks when several changed", () => {
    expect(
      updatesBetween(
        { A: mock(), B: mock(), C: mock() },
        { A: mock({ statusCode: 404 }), B: mock({ delay: 5 }), C: mock() }
      )
    ).toStrictEqual([{ changeType: "status-override", operationName: "*" }]);
  });

  it("calls several mocks switched the same way All on or All off", () => {
    const off = { A: mock({ enabled: false }), B: mock({ enabled: false }), C: mock() };
    const on = { A: mock(), B: mock(), C: mock() };

    expect(updatesBetween(off, on)).toStrictEqual([
      { changeType: "enable-all", operationName: "*" },
    ]);
    expect(
      updatesBetween(on, { A: mock({ enabled: false }), B: mock({ enabled: false }), C: mock() })
    ).toStrictEqual([{ changeType: "disable-all", operationName: "*" }]);
  });

  it("calls mocks switched in both directions a switch", () => {
    expect(
      updatesBetween(
        { A: mock(), B: mock({ enabled: false }) },
        { A: mock({ enabled: false }), B: mock() }
      )
    ).toStrictEqual([{ changeType: "toggle", operationName: "*" }]);
  });
});
