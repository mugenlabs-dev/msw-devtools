import type { UnmockedRequest } from "#/store/types";

export interface UnmockedListProps {
  onClear: () => void;
  /** Called with the request's key. */
  onSelect: (key: string) => void;
  requests: Map<string, UnmockedRequest>;
  selectedKey: string | null;
}

export interface UnmockedDetailProps {
  /** Called with the new mock's operation name once the request is mocked. */
  onMocked: (operationName: string) => void;
  /** The key of the listed request to show, or `null` when none is selected. */
  requestKey: string | null;
}
