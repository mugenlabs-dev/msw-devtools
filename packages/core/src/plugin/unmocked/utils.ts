import type { UnmockedRequest } from "#/store/types";

/** The name a listed request is shown under: its GraphQL operation, or its method and path. */
export const unmockedRequestName = (request: UnmockedRequest): string => {
  if (request.graphql) {
    return request.graphql.operationName ?? "Unnamed operation";
  }
  let path = request.url;
  try {
    path = new URL(request.url).pathname;
  } catch {
    // Not a URL the browser can parse: show it as it is.
  }
  return `${request.method} ${path}`;
};

/** The kind of request in a word: the GraphQL operation type, or the HTTP method. */
export const unmockedRequestKind = (request: UnmockedRequest): string =>
  request.graphql ? request.graphql.operationType : request.method;

/** The last real answer in a word. */
export const unmockedAnswer = (request: UnmockedRequest): string =>
  request.status === null ? "no answer" : String(request.status);

/** Where the request goes, next to its name: the GraphQL operation type or the method, and the address. */
export const unmockedRequestAddress = (request: UnmockedRequest): string =>
  `${unmockedRequestKind(request)} ${request.url}`;
