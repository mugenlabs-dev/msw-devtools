import { theme } from "#/plugin/theme";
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

const METHOD_COLORS: Record<string, { bg: string; color: string }> = {
  DELETE: theme.colors.methodDelete,
  GET: theme.colors.methodGet,
  PATCH: theme.colors.methodPatch,
  POST: theme.colors.methodPost,
  PUT: theme.colors.methodPut,
};

/** The badge next to the request's name: where it goes, in the colours a mock of its kind has. */
export const unmockedRequestBadge = (
  request: UnmockedRequest
): { bg: string; color: string; label: string } => {
  if (request.graphql) {
    const colors =
      request.graphql.operationType === "mutation"
        ? theme.colors.gqlMutation
        : theme.colors.gqlQuery;
    return { label: `${request.graphql.operationType} ${request.url}`, ...colors };
  }
  const colors = METHOD_COLORS[request.method] ?? {
    bg: theme.colors.border,
    color: theme.colors.textDisabled,
  };
  return { label: `${request.method} ${request.url}`, ...colors };
};
