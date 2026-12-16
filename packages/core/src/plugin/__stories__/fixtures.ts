import { HttpResponse, http } from "msw";
import type {
  GraphQLMockDescriptor,
  HandlerVariant,
  MockOperationDescriptor,
  RestMockDescriptor,
} from "#/registry/types";
import type { OperationMockConfig, UnmockedRequest } from "#/store/types";
import { graphql } from "#/test-utils/graphql";

// ---------------------------------------------------------------------------
// Handler variants — real MSW handlers wrapped as HandlerVariant objects
// ---------------------------------------------------------------------------

const makeVariant = (
  handler: HandlerVariant["handler"],
  id: string,
  label: string
): HandlerVariant => ({ handler, id, label });

const usersGetHandler = http.get("/api/users", () =>
  HttpResponse.json([
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
  ])
);

const usersGetEmptyHandler = http.get("/api/users", () => HttpResponse.json([]));

const usersPostHandler = http.post("/api/users", () =>
  HttpResponse.json({ id: 3, name: "Charlie" }, { status: 201 })
);

const usersDeleteHandler = http.delete(
  "/api/users/:id",
  () => new HttpResponse(null, { status: 204 })
);

const userGetHandler = http.get("/api/users/:id", () =>
  HttpResponse.json({ id: 1, name: "Alice" })
);

const userGetNotFoundHandler = http.get("/api/users/:id", () =>
  HttpResponse.text("Not found", { status: 404 })
);

const productsGetHandler = http.get("/api/products", () =>
  HttpResponse.json([{ id: 1, name: "Widget", price: 9.99 }])
);

const ordersGetHandler = http.get("/api/orders", () =>
  HttpResponse.json([{ id: 1, status: "shipped" }])
);

const getUsersQueryHandler = graphql.query("GetUsers", () =>
  HttpResponse.json({ data: { users: [{ id: "1", name: "Alice" }] } })
);

const createUserMutationHandler = graphql.mutation("CreateUser", () =>
  HttpResponse.json({ data: { createUser: { id: "3", name: "Charlie" } } })
);

// ---------------------------------------------------------------------------
// Mock operation descriptors
// ---------------------------------------------------------------------------

export const restGetDescriptor: RestMockDescriptor = {
  group: "Users",
  method: "get",
  operationName: "GET /api/users",
  path: "/api/users",
  type: "rest",
  variants: [
    makeVariant(usersGetHandler, "variant-0", "Default"),
    makeVariant(usersGetEmptyHandler, "variant-1", "Empty list"),
  ],
};

export const restPostDescriptor: RestMockDescriptor = {
  group: "Users",
  method: "post",
  operationName: "POST /api/users",
  path: "/api/users",
  type: "rest",
  variants: [makeVariant(usersPostHandler, "variant-0", "Default")],
};

export const restDeleteDescriptor: RestMockDescriptor = {
  group: "Users",
  method: "delete",
  operationName: "DELETE /api/users/:id",
  path: "/api/users/:id",
  type: "rest",
  variants: [makeVariant(usersDeleteHandler, "variant-0", "Default")],
};

/** A mock whose second variant answers with plain text. */
export const restTextVariantDescriptor: RestMockDescriptor = {
  group: "Users",
  method: "get",
  operationName: "GET /api/users/:id",
  path: "/api/users/:id",
  type: "rest",
  variants: [
    makeVariant(userGetHandler, "variant-0", "Default"),
    makeVariant(userGetNotFoundHandler, "not-found", "Not found"),
  ],
};

export const restProductsDescriptor: RestMockDescriptor = {
  group: "Products",
  method: "get",
  operationName: "GET /api/products",
  path: "/api/products",
  type: "rest",
  variants: [makeVariant(productsGetHandler, "variant-0", "Default")],
};

export const restOrdersDescriptor: RestMockDescriptor = {
  method: "get",
  operationName: "GET /api/orders",
  path: "/api/orders",
  type: "rest",
  variants: [makeVariant(ordersGetHandler, "variant-0", "Default")],
};

export const graphqlQueryDescriptor: GraphQLMockDescriptor = {
  endpoint: "*",
  graphqlOperationName: "GetUsers",
  group: "Users",
  operationName: "GetUsers",
  operationType: "query",
  type: "graphql",
  variants: [makeVariant(getUsersQueryHandler, "variant-0", "Default")],
};

export const graphqlMutationDescriptor: GraphQLMockDescriptor = {
  endpoint: "*",
  graphqlOperationName: "CreateUser",
  group: "Users",
  operationName: "CreateUser",
  operationType: "mutation",
  type: "graphql",
  variants: [makeVariant(createUserMutationHandler, "variant-0", "Default")],
};

export const allDescriptors: MockOperationDescriptor[] = [
  restGetDescriptor,
  restPostDescriptor,
  restDeleteDescriptor,
  restProductsDescriptor,
  restOrdersDescriptor,
  graphqlQueryDescriptor,
  graphqlMutationDescriptor,
];

// ---------------------------------------------------------------------------
// Pre-built OperationMockConfig variants
// ---------------------------------------------------------------------------

export const defaultConfig: OperationMockConfig = {
  activeVariantId: "variant-0",
  customHeaders: null,
  customJsonOverride: null,
  delay: 0,
  enabled: false,
  errorOverride: null,
  statusCode: null,
};

export const enabledConfig: OperationMockConfig = {
  ...defaultConfig,
  enabled: true,
};

export const errorOverrideConfig: OperationMockConfig = {
  ...defaultConfig,
  enabled: true,
  errorOverride: 500,
};

export const customJsonConfig: OperationMockConfig = {
  ...defaultConfig,
  customJsonOverride: '{"custom": true}',
  enabled: true,
};

export const delayedConfig: OperationMockConfig = {
  ...defaultConfig,
  delay: 2000,
  enabled: true,
};

export const customStatusConfig: OperationMockConfig = {
  ...defaultConfig,
  enabled: true,
  statusCode: 201,
};

export const customHeadersConfig: OperationMockConfig = {
  ...defaultConfig,
  customHeaders: '{"X-Custom": "value"}',
  enabled: true,
};

// ---------------------------------------------------------------------------
// Helper to build operations record from descriptors
// ---------------------------------------------------------------------------

export const buildOperations = (
  descriptors: MockOperationDescriptor[],
  config: OperationMockConfig = defaultConfig
): Record<string, OperationMockConfig> => {
  const operations: Record<string, OperationMockConfig> = {};
  for (const d of descriptors) {
    operations[d.operationName] = { ...config };
  }
  return operations;
};

// ---------------------------------------------------------------------------
// Unmocked requests — what the panel lists for requests no mock took
// ---------------------------------------------------------------------------

export const unmockedBerry: UnmockedRequest = {
  count: 4,
  graphql: null,
  key: "GET https://api.example.com/api/berries/1",
  method: "GET",
  responseJson: JSON.stringify({ id: 1, name: "cheri" }, null, 2),
  status: 200,
  url: "https://api.example.com/api/berries/1",
};

export const unmockedEvolution: UnmockedRequest = {
  count: 1,
  graphql: { operationName: "GetEvolutionChain", operationType: "query" },
  key: "graphql query GetEvolutionChain https://api.example.com/graphql",
  method: "POST",
  responseJson: JSON.stringify({ data: { chain: [] } }, null, 2),
  status: 200,
  url: "https://api.example.com/graphql",
};

/** A request to an endpoint that does not exist yet: it never got an answer. */
export const unmockedTeam: UnmockedRequest = {
  count: 2,
  graphql: null,
  key: "POST https://api.example.com/api/team",
  method: "POST",
  responseJson: null,
  status: null,
  url: "https://api.example.com/api/team",
};

export const unmockedAnonymous: UnmockedRequest = {
  count: 1,
  graphql: { operationName: null, operationType: "query" },
  key: "graphql query  https://api.example.com/graphql",
  method: "POST",
  responseJson: null,
  status: 200,
  url: "https://api.example.com/graphql",
};

/** Oldest first, the order the store keeps them in. */
export const allUnmockedRequests: UnmockedRequest[] = [
  unmockedTeam,
  unmockedEvolution,
  unmockedBerry,
];

export const buildUnmockedRequests = (
  requests: UnmockedRequest[] = allUnmockedRequests
): Map<string, UnmockedRequest> => new Map(requests.map((request) => [request.key, request]));

/**
 * Finds a row of the list by the name of its mock or request. A row's accessible name is
 * all of its text and starts with that name, so "GET /api/users" does not also match
 * "GET /api/users/:id".
 */
export const rowNamed = (name: string): RegExp =>
  new RegExp(`^${name.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`)}(?: |$)`, "u");
