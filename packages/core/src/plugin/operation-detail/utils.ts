import { panelMockUrl } from "#/msw/panel-mocks";
import type { MockOperationDescriptor } from "#/registry/types";
import type { CapturedResponse, OperationMockConfig } from "#/store/types";

import type { DetailDerivedState } from "./types";

/** What a mock answers to, next to its name: the GraphQL operation type, or the method and path. */
export const getTypeBadge = (descriptor: MockOperationDescriptor): { label: string } => {
  if (descriptor.type === "graphql") {
    return { label: descriptor.operationType };
  }
  const path = panelMockUrl(descriptor.operationName) ?? descriptor.path;
  return { label: `${descriptor.method.toUpperCase()} ${path}` };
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
