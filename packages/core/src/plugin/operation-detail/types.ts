import type { OperationMockConfig } from "#/store/types";

export interface OperationDetailProps {
  /** Called after the shown mock, one created in the panel, was deleted. */
  onDeleted?: () => void;
  operationName: string | null;
}

export interface OperationDetailHeaderProps {
  config: { enabled: boolean };
  /** Given for a mock created in the panel, which can be deleted from it. */
  onDelete?: (() => void) | undefined;
  /** Given while the panel has changed something on the mock: puts all of it back. */
  onResetAll?: (() => void) | undefined;
  onToggle: () => void;
  operationName: string;
  typeBadge: { bg: string; color: string; label: string };
}

export interface VariantSelectorProps {
  activeVariantId: string;
  onVariantChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  operationName: string;
  variants: { id: string; label: string }[];
}

export interface StatusCodeInputProps {
  config: OperationMockConfig;
  /** The status override, or else the status the variant answered with. `null` until it has answered. */
  effectiveStatusCode: number | null;
  onStatusCodeChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onStatusCodeReset: () => void;
  operationName: string;
}

export interface HeadersEditorProps {
  effectiveHeaders: string;
  hasHeadersOverride: boolean;
  /** Called (debounced) with valid header JSON, or null when the editor is emptied. */
  onHeadersChange: (headers: string | null) => void;
  onHeadersReset: () => void;
  operationName: string;
  /**
   * The headers the mock itself answers with, which the typed ones are merged
   * into. Not given until the selected variant has answered.
   */
  ownHeaders?: [string, string][] | undefined;
}

export interface DetailDerivedState {
  effectiveHeaders: string;
  effectiveStatusCode: number | null;
  hasHeadersOverride: boolean;
  isErrorOverrideActive: boolean;
  /** The headers the selected variant answered with. Not set until it has answered. */
  ownHeaders: [string, string][] | undefined;
  typeBadge: { bg: string; color: string; label: string };
}
