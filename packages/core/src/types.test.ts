import { HttpResponse, http } from "msw";

import type { HandlerVariantInput as RootHandlerVariantInput } from "#/index";
import type { registerRestMocks } from "#/registry/registry";
import type {
  CapturedResponse,
  ErrorOverride,
  GraphqlMockDef,
  HandlerVariantInput,
  RestHandlerLike,
  RestMockDef,
} from "#/types";

describe("public type exports", () => {
  let registerRest: typeof registerRestMocks;

  beforeEach(async () => {
    vi.resetModules();
    registerRest = (await import("#/registry/registry")).registerRestMocks;
  });

  it("exports HandlerVariantInput from the root and from /types", () => {
    expectTypeOf<RootHandlerVariantInput<RestHandlerLike>>().toEqualTypeOf<
      HandlerVariantInput<RestHandlerLike>
    >();

    const handler = http.get("https://api.example.com/users", () => HttpResponse.json([]));
    const variants: HandlerVariantInput<RestHandlerLike>[] = [handler, { handler, label: "Empty" }];
    const def: RestMockDef = { operationName: "GET Users", variants };

    const [users] = registerRest(def);

    expect(users.operationName).toBe("GET Users");
  });

  it("exports the mock definitions and the store's value types from /types", () => {
    expectTypeOf<GraphqlMockDef>().toHaveProperty("operationType");
    expectTypeOf<CapturedResponse>().toHaveProperty("status");
    expectTypeOf<ErrorOverride>().toEqualTypeOf<401 | 404 | 429 | 500 | "networkError" | null>();
  });
});
