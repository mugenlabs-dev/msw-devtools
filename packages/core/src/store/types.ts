/** `edited` lists the mocks with a delay, a status, headers, a body or an error set in the panel. */
export type FilterOption = "all" | "live" | "enabled" | "edited" | "rest" | "graphql";
export type SortOption = "default" | "a-z" | "z-a";

/** Error override: a common HTTP error status or a network failure. `null` is no error. */
export type ErrorOverride = 401 | 404 | 429 | 500 | "networkError" | null;

/** What the panel holds for one mock: whether it is on, which variant answers, and its overrides. */
export interface OperationMockConfig {
  /** Id of the selected variant. An unknown id (including the default) resolves to the first variant. */
  activeVariantId: string;
  /** Custom headers override as JSON string. null = use handler default. */
  customHeaders: string | null;
  /**
   * Id of the variant the headers override was written for, as
   * `customJsonOverrideVariantId` is for the JSON override.
   */
  customHeadersVariantId?: string | undefined;
  /** Custom JSON body override. null = use handler response. */
  customJsonOverride: string | null;
  /**
   * Id of the variant the JSON override was written for. The override is not
   * applied while another variant answers. Unset for an override saved by a
   * version that did not record it; such an override applies to any variant.
   */
  customJsonOverrideVariantId?: string | undefined;
  /**
   * Response delay in milliseconds. 0 = no delay, and 60,000 is the most the
   * store keeps. An answer that waits is given with the configuration held
   * once the wait is over.
   */
  delay: number;
  /** Whether the mock answers. While it is off, the request goes to the real network. */
  enabled: boolean;
  /** When set, the handler resolver is NOT called — a generic error is returned instead. */
  errorOverride: ErrorOverride;
  /** Status code override. null = use handler default. */
  statusCode: number | null;
  /**
   * Id of the variant the status override was written for, as
   * `customJsonOverrideVariantId` is for the JSON override.
   */
  statusCodeVariantId?: string | undefined;
}

/** Where the service worker is: not started, starting, answering requests, or failed to start. */
export type WorkerStatus = "idle" | "starting" | "active" | "error";

/** The operation of a GraphQL request. Queries and mutations are told apart; subscriptions are not listed. */
export interface GraphQLRequestOperation {
  /** `null` for an operation sent without a name. */
  operationName: string | null;
  /** Whether the request is a query or a mutation. */
  operationType: "query" | "mutation";
}

/** A request the app made that no handler took, so it went to the real network. */
export interface UnmockedRequest {
  /** How many times the request was seen. */
  count: number;
  /** Set when the request is a GraphQL operation. */
  graphql: GraphQLRequestOperation | null;
  /** What tells this request from others: its method and URL, and its operation when it is GraphQL. */
  key: string;
  /** Upper-case HTTP method. */
  method: string;
  /** The JSON body of the last real answer, pretty-printed. `null` when there was none, it was not JSON, or it was too long to keep. */
  responseJson: string | null;
  /** The status of the last real answer. `null` until one arrives, and when the request failed. */
  status: number | null;
  /** The URL without its query string. */
  url: string;
}

/** What the panel has of the answers of one variant of a mock, before the panel's overrides. */
export interface CapturedResponse {
  /**
   * The headers the variant's handler last answered with, as `[name, value]`
   * pairs with lower-case names. A header sent twice is listed twice.
   */
  headers?: [string, string][];
  /**
   * The last JSON body the variant answered with, pretty-printed. `null` when
   * no answer of its had JSON for the editor: it was another content type, had
   * no body, or was too long to keep. Unset until the body of its first answer
   * has been read.
   */
  json?: string | null;
  /** The status the variant's handler last answered with. */
  status?: number;
}

/** A mock created in the panel from an unmocked request. Persisted, keyed by operation name. */
export interface PanelMock {
  /** The JSON text the mock answers with. */
  body: string;
  /** Set when the mock answers a GraphQL operation. */
  graphql: { operationName: string; operationType: "query" | "mutation" } | null;
  /** Upper-case HTTP method. */
  method: string;
  /** The status the mock answers with. */
  status: number;
  /** The URL without its query string. */
  url: string;
}

/** The state and the actions of `mockStore` and `useMockStore`. */
export interface MockStoreState {
  /** Saves a mock created in the panel under its operation name. */
  addPanelMock: (operationName: string, mock: PanelMock) => void;
  /**
   * What was captured of each mock's answers for the panel: by operation name,
   * then by the id of the variant that answered. A variant keeps what it gave
   * while another one answers.
   */
  capturedResponseData: Map<string, Map<string, CapturedResponse>>;
  /** Takes the LIVE mark off every mock. */
  clearSeenOperations: () => void;
  /** Empties the list of unmocked requests. */
  clearUnmockedRequests: () => void;
  /** Group names that are collapsed in the operation list. Persisted to localStorage. */
  collapsedGroups: Set<string>;
  /** Switches off the named mocks, or every saved one when no names are given. */
  disableAll: (operationNames?: readonly string[]) => void;
  /** Switches on the named mocks, or every saved one when no names are given. */
  enableAll: (operationNames?: readonly string[]) => void;
  /** Which mocks the list shows. Persisted to localStorage. */
  filter: FilterOption;
  /**
   * Forgets a deleted panel-made mock altogether: its definition, its settings,
   * the responses captured for it and its LIVE mark. Settings left under the
   * name would be taken over by a mock registered under it later.
   */
  forgetPanelMock: (operationName: string) => void;
  /** Whether the list is split into groups. Persisted to localStorage. */
  isGrouped: boolean;
  /** Gives a mock its LIVE mark: the page has sent a request it matches. */
  markOperationSeen: (operationName: string) => void;
  /** The settings of every mock, keyed by operation name. Persisted to localStorage. */
  operations: Record<string, OperationMockConfig>;
  /** Mocks created in the panel, keyed by operation name. Persisted to localStorage. */
  panelMocks: Record<string, PanelMock>;
  /** Counts a request no handler took, adding it to the list the first time. */
  recordUnmockedRequest: (
    request: Pick<UnmockedRequest, "graphql" | "key" | "method" | "url">
  ) => void;
  /**
   * Forgets the definition of a panel-made mock and the responses captured for
   * it. Its settings stay, for the app's own mock that took its name.
   */
  removePanelMock: (operationName: string) => void;
  /** Takes one request off the list of unmocked requests. */
  removeUnmockedRequest: (key: string) => void;
  /** Puts back the delay, status, headers, body and error of a mock. Its variant and on/off state stay. */
  resetOverrides: (operationName: string) => void;
  /** The mocks with a LIVE mark, by operation name. Not persisted. */
  seenOperations: Set<string>;
  /** Selects the variant that answers, and drops the status, headers, body and error set for the one before. */
  setActiveVariant: (operationName: string, variantId: string) => void;
  /**
   * Records what is known of an answer of the variant, on top of what is held
   * for it: its status and headers once the handler answers, its JSON once the
   * body is read. An answer with no JSON to show (`json` is `null`) leaves the JSON
   * the same variant gave before.
   */
  setCapturedResponse: (operationName: string, variantId: string, answer: CapturedResponse) => void;
  /** `variantId` is the variant the override is written for: the one that answers now. */
  setCustomHeaders: (operationName: string, headers: string | null, variantId?: string) => void;
  /** `variantId` is the variant the override is written for: the one that answers now. */
  setCustomJsonOverride: (operationName: string, json: string | null, variantId?: string) => void;
  /** Sets the delay in milliseconds. It is kept between 0 and 60,000. */
  setDelay: (operationName: string, delay: number) => void;
  /** Switches one mock on or off. */
  setEnabled: (operationName: string, enabled: boolean) => void;
  /** Makes the mock answer with an error in place of its handler. `null` takes the error off. */
  setErrorOverride: (operationName: string, override: ErrorOverride) => void;
  /** Sets which mocks the list shows. */
  setFilter: (filter: FilterOption) => void;
  /** Sets whether the list is split into groups. */
  setIsGrouped: (isGrouped: boolean) => void;
  /** Sets the order of the list. */
  setSort: (sort: SortOption) => void;
  /** `variantId` is the variant the override is written for: the one that answers now. */
  setStatusCode: (operationName: string, statusCode: number | null, variantId?: string) => void;
  /** Records the real answer to a listed request. Does nothing for a request that is not listed. */
  setUnmockedResponse: (key: string, status: number | null, responseJson: string | null) => void;
  /** `error` is why the worker did not start. It is kept only with the `error` status. */
  setWorkerStatus: (status: WorkerStatus, error?: string) => void;
  /** The order of the list. Persisted to localStorage. */
  sort: SortOption;
  /** Gives default settings to each named mock that has none yet. Settings already held stay. */
  syncWithRegistry: (operationNames: string[]) => void;
  /** Collapses a group of the list, or opens it again. */
  toggleGroupCollapsed: (group: string) => void;
  /** Requests no handler took, oldest first, keyed by {@link UnmockedRequest.key}. Not persisted. */
  unmockedRequests: Map<string, UnmockedRequest>;
  /** Why the worker did not start, while {@link MockStoreState.workerStatus} is `error`. */
  workerError: string | null;
  /** Where the service worker is. */
  workerStatus: WorkerStatus;
}
