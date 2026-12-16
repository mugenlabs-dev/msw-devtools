import { HttpResponse, http } from "msw";

import { defaultConfig } from "#/store/store";
import type { OperationMockConfig } from "#/store/types";

import type { HandlerVariant, MockOperationDescriptor } from "./types";
import { isGraphQLDescriptor, isRestDescriptor, overridesFor } from "./types";

describe("type guards", () => {
  const graphqlDescriptor: MockOperationDescriptor = {
    endpoint: "*",
    graphqlOperationName: "GetUser",
    operationName: "GetUser",
    operationType: "query",
    type: "graphql",
    variants: [],
  };

  const restDescriptor: MockOperationDescriptor = {
    method: "get",
    operationName: "GET Users",
    path: "/api/users",
    type: "rest",
    variants: [],
  };

  describe("graphql descriptor type guard", () => {
    it("returns true for GraphQL descriptors", () => {
      expect(isGraphQLDescriptor(graphqlDescriptor)).toBeTruthy();
    });

    it("returns false for REST descriptors", () => {
      expect(isGraphQLDescriptor(restDescriptor)).toBeFalsy();
    });
  });

  describe("rest descriptor type guard", () => {
    it("returns true for REST descriptors", () => {
      expect(isRestDescriptor(restDescriptor)).toBeTruthy();
    });

    it("returns false for GraphQL descriptors", () => {
      expect(isRestDescriptor(graphqlDescriptor)).toBeFalsy();
    });
  });
});

describe("overridesFor", () => {
  const variant = (id: string): HandlerVariant => ({
    handler: http.get("/api/users", () => HttpResponse.json([])),
    id,
    label: id,
  });
  const set: OperationMockConfig = {
    ...defaultConfig,
    customHeaders: '{"x-a":"1"}',
    customJsonOverride: "{}",
    delay: 100,
    enabled: true,
    errorOverride: 500,
    statusCode: 404,
  };

  it("keeps overrides written for the variant that answers, as the same object", () => {
    const config: OperationMockConfig = {
      ...set,
      customHeadersVariantId: "first",
      customJsonOverrideVariantId: "first",
      statusCodeVariantId: "first",
    };

    expect(overridesFor(config, variant("first"))).toBe(config);
  });

  it("keeps overrides that record no variant, as an earlier version saved them", () => {
    expect(overridesFor(set, variant("first"))).toBe(set);
    expect(overridesFor(set, undefined)).toBe(set);
  });

  it("leaves out each override written for another variant, and nothing else", () => {
    const forSecond = (field: "customHeaders" | "customJsonOverride" | "statusCode") =>
      overridesFor({ ...set, [`${field}VariantId`]: "second" }, variant("first"));

    expect(forSecond("statusCode")).toStrictEqual({
      ...set,
      statusCode: null,
      statusCodeVariantId: "second",
    });
    expect(forSecond("customHeaders")).toStrictEqual({
      ...set,
      customHeaders: null,
      customHeadersVariantId: "second",
    });
    expect(forSecond("customJsonOverride")).toStrictEqual({
      ...set,
      customJsonOverride: null,
      customJsonOverrideVariantId: "second",
    });
  });

  it("leaves out every override written for a variant when none answers", () => {
    const config: OperationMockConfig = {
      ...set,
      customHeadersVariantId: "first",
      customJsonOverrideVariantId: "first",
      statusCodeVariantId: "first",
    };

    expect(overridesFor(config, undefined)).toMatchObject({
      customHeaders: null,
      customJsonOverride: null,
      delay: 100,
      errorOverride: 500,
      statusCode: null,
    });
  });
});
