import { HttpResponse, http } from "msw";
import type { RestMockDescriptor } from "#/registry/types";
import { defaultConfig } from "#/store/store";
import { getDerivedState } from "./utils";

const descriptor: RestMockDescriptor = {
  method: "get",
  operationName: "GET /api/users",
  path: "/api/users",
  type: "rest",
  variants: [
    {
      handler: http.get("/api/users", () => HttpResponse.json([])),
      id: "variant-0",
      label: "Default",
    },
  ],
};

describe("getDerivedState", () => {
  describe("the status shown", () => {
    it("is not known before the variant has answered", () => {
      expect(getDerivedState(descriptor, defaultConfig).effectiveStatusCode).toBeNull();
      expect(
        getDerivedState(descriptor, defaultConfig, { json: "{}" }).effectiveStatusCode
      ).toBeNull();
    });

    it("is the status the variant answered with", () => {
      expect(getDerivedState(descriptor, defaultConfig, { status: 404 }).effectiveStatusCode).toBe(
        404
      );
    });

    it("is the status override when one is set", () => {
      const config = { ...defaultConfig, statusCode: 503 };

      expect(getDerivedState(descriptor, config, { status: 404 }).effectiveStatusCode).toBe(503);
      expect(getDerivedState(descriptor, config).effectiveStatusCode).toBe(503);
    });
  });
});
