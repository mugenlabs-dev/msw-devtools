import { useMockStore } from "#/store/store";
import type { GraphQLRequestOperation, UnmockedRequest } from "#/store/types";

import { readJsonForEditor } from "./create-handler";

/** The MSW events the watcher listens to; the same names and fields on MSW 2 and 3. */
interface WatchedEvents {
  "request:unhandled": { request: Request; requestId: string };
  "response:bypass": { requestId: string; response: Response };
}

/** The part of `worker.events` that is used. Its own typing differs between MSW 2 and 3. */
interface WorkerEvents {
  on: <Name extends keyof WatchedEvents>(
    name: Name,
    listener: (event: WatchedEvents[Name]) => void
  ) => unknown;
}

type ListedRequest = Pick<UnmockedRequest, "graphql" | "key" | "method" | "url">;

/** Answers are matched to their request by id; ids of requests that never answer are dropped past this many. */
const MAX_AWAITED_ANSWERS = 200;

/** Drops the entries added first until the map holds no more than {@link MAX_AWAITED_ANSWERS}. */
const dropOldest = (map: Map<string, unknown>): void => {
  for (const oldest of map.keys()) {
    if (map.size <= MAX_AWAITED_ANSWERS) {
      break;
    }
    map.delete(oldest);
  }
};

const ASSET_PATH =
  /\.(?:s?css|less|m?jsx?|m?tsx?|html?|map|ttf|otf|woff2?|eot|gif|jpe?g|png|avif|webp|svg|ico|mp4|webm|ogg|mov|mp3|wav|flac|aac|pdf|txt|csv|md|zip|tar|gz|rar|7z|wasm)$/iu;

/** Paths a dev server serves modules and its own client from. */
const DEV_SERVER_PATH = /\/(?:node_modules|@vite|@fs|@id|@react-refresh|__vite|_next\/static)\b/u;

/**
 * Whether the request is one the app makes for data. Pages, the files a page
 * is built from and a dev server's own requests are not unmocked requests.
 */
const isDataRequest = (request: Request, url: URL): boolean =>
  (url.protocol === "http:" || url.protocol === "https:") &&
  request.mode !== "navigate" &&
  !ASSET_PATH.test(url.pathname) &&
  !DEV_SERVER_PATH.test(url.pathname);

const OPERATION = /^\s*(?<type>query|mutation|subscription)\b\s*(?<name>[_A-Za-z]\w*)?/u;

/** Comments may come before the operation and say nothing about it. */
const withoutComments = (query: string): string => query.replaceAll(/#[^\n\r]*/gu, "");

/**
 * The GraphQL operation a request body asks for. `null` for a body that is
 * not one GraphQL operation: another kind of body, a batch, a subscription.
 */
const graphqlOperationIn = (body: unknown): GraphQLRequestOperation | null => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }
  const { operationName, query } = body as { operationName?: unknown; query?: unknown };
  if (typeof query !== "string") {
    return null;
  }
  const source = withoutComments(query);
  const groups = OPERATION.exec(source)?.groups;
  // The shorthand `{ field }` is a query without a name.
  const type = groups?.type ?? (source.trimStart().startsWith("{") ? "query" : undefined);
  if (type !== "query" && type !== "mutation") {
    return null;
  }
  const named = typeof operationName === "string" && operationName !== "" ? operationName : null;
  return { operationName: named ?? groups?.name ?? null, operationType: type };
};

const readGraphqlOperation = async (request: Request): Promise<GraphQLRequestOperation | null> => {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (request.method.toUpperCase() !== "POST" || !contentType.includes("json")) {
    return null;
  }
  try {
    return graphqlOperationIn(await request.clone().json());
  } catch {
    return null;
  }
};

/** The key a request is listed under: requests with the same key share a row. */
export const unmockedRequestKey = ({
  graphql,
  method,
  url,
}: Pick<UnmockedRequest, "graphql" | "method" | "url">): string =>
  graphql
    ? `graphql ${graphql.operationType} ${graphql.operationName ?? ""} ${url}`
    : `${method} ${url}`;

/** What to list for a request, or `null` for a request that is not listed. */
const describeRequest = async (request: Request): Promise<ListedRequest | null> => {
  let parsed: URL;
  try {
    parsed = new URL(request.url);
  } catch {
    return null;
  }
  if (!isDataRequest(request, parsed)) {
    return null;
  }
  const url = `${parsed.origin}${parsed.pathname}`;
  const method = request.method.toUpperCase();
  const graphql = await readGraphqlOperation(request);
  return { graphql, key: unmockedRequestKey({ graphql, method, url }), method, url };
};

/**
 * The longest JSON answer that is kept, in characters as the editor shows it.
 * A mock made from it is saved in the browser's storage, which holds a few
 * megabytes in all: a longer answer would stop every later save.
 */
export const MAX_KEPT_ANSWER_LENGTH = 500_000;

const readAnswer = async (response: Response): Promise<{ json: string | null; status: number }> => {
  const body = await readJsonForEditor(response.clone());
  const json = body ? JSON.stringify(body.value, null, 2) : null;
  return {
    json: json !== null && json.length <= MAX_KEPT_ANSWER_LENGTH ? json : null,
    status: response.status,
  };
};

/**
 * Lists every data request MSW found no handler for, with the real answer it
 * got. Only reads: the request and its answer are untouched, and a failure
 * here never reaches the app. Returns a function that stops the listing.
 */
export const watchUnmockedRequests = (worker: { events: unknown }): (() => void) => {
  let isWatching = true;
  /** The key each request is listed under, by request id, until its answer arrives. */
  const awaited = new Map<string, Promise<string | null>>();
  /** How many answers have arrived, which numbers each of them. */
  let arrived = 0;
  /** The number of the answer each key holds: a body read slowly may finish after a later one. */
  const recorded = new Map<string, number>();

  const listRequest = async (request: Request): Promise<string | null> => {
    try {
      const listed = await describeRequest(request);
      if (!(listed && isWatching)) {
        return null;
      }
      useMockStore.getState().recordUnmockedRequest(listed);
      return listed.key;
    } catch {
      return null;
    }
  };

  const recordAnswer = async (requestId: string, response: Response): Promise<void> => {
    arrived += 1;
    const order = arrived;
    const key = await awaited.get(requestId);
    awaited.delete(requestId);
    if (key == null) {
      return;
    }
    try {
      const answer = await readAnswer(response);
      if (isWatching && order > (recorded.get(key) ?? 0)) {
        recorded.delete(key);
        recorded.set(key, order);
        dropOldest(recorded);
        // Status 0 is a network error, which has no status to show.
        useMockStore
          .getState()
          .setUnmockedResponse(key, answer.status === 0 ? null : answer.status, answer.json);
      }
    } catch {
      // A body that cannot be read leaves the request listed without an answer.
    }
  };

  const events = worker.events as WorkerEvents;

  events.on("request:unhandled", ({ request, requestId }) => {
    if (!isWatching) {
      return;
    }
    awaited.set(requestId, listRequest(request));
    dropOldest(awaited);
  });

  events.on("response:bypass", ({ requestId, response }) => {
    if (isWatching) {
      void recordAnswer(requestId, response);
    }
  });

  return () => {
    isWatching = false;
    awaited.clear();
  };
};
