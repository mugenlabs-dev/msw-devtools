import { panelMockUrl } from "#/msw/panel-mocks";
import { theme } from "#/plugin/theme";
import type { MockOperationDescriptor } from "#/registry/types";
import type { CapturedResponse, OperationMockConfig } from "#/store/types";

import type { DetailDerivedState } from "./types";

export const getTypeBadge = (descriptor: MockOperationDescriptor) => {
  if (descriptor.type === "graphql") {
    const opType = descriptor.operationType;
    const colors = opType === "mutation" ? theme.colors.gqlMutation : theme.colors.gqlQuery;
    return { label: opType, ...colors };
  }
  const method = descriptor.method.toUpperCase();
  const colors: Record<string, { bg: string; color: string }> = {
    DELETE: theme.colors.methodDelete,
    GET: theme.colors.methodGet,
    PATCH: theme.colors.methodPatch,
    POST: theme.colors.methodPost,
    PUT: theme.colors.methodPut,
  };
  const c = colors[method] ?? { bg: theme.colors.border, color: theme.colors.textDisabled };
  const path = panelMockUrl(descriptor.operationName) ?? descriptor.path;
  return { label: `${method} ${path}`, ...c };
};

/**
 * What the detail pane shows. `captured` is what the selected variant last
 * answered with: without a status override the status field shows its status,
 * and nothing until it has answered. Its headers are listed above the header
 * overrides, which are merged into them.
 */
export const getDerivedState = (
  descriptor: MockOperationDescriptor,
  config: OperationMockConfig,
  captured?: CapturedResponse
): DetailDerivedState => ({
  effectiveHeaders: config.customHeaders ?? "{}",
  effectiveStatusCode: config.statusCode ?? captured?.status ?? null,
  hasHeadersOverride: config.customHeaders !== null,
  isErrorOverrideActive: config.errorOverride != null,
  ownHeaders: captured?.headers,
  typeBadge: getTypeBadge(descriptor),
});
