// @vitest-environment-options { "url": "http://localhost:39217/" }
/*
 * This oracle owns the response a registered mock gives: the answer of the
 * devtools handler, switched on or off, with and without the panel's
 * overrides, next to the answer plain MSW gives for the same handler, and what
 * a request gives the JSON editor. It owns `src/msw/create-handler.ts`.
 *
 * ```ts
 * registerRestMocks({ handler: http.get("/api/thing", resolver), operationName: "Thing" });
 * // nothing set in the panel   → the response plain MSW gives: status, headers, bytes
 * store.setStatusCode("Thing", 404);            // → status 404, same headers, same bytes
 * store.setCustomHeaders("Thing", '{"x-a":"9"}'); // → x-a is 9, every other header as it was
 * store.setCustomJsonOverride("Thing", '{"a":2}'); // → the body is {"a":2}, described as JSON
 * store.setErrorOverride("Thing", 500);         // → a 500, and the resolver is not called
 * ```
 *
 * What does a status override owe the body? The same bytes. A body that is
 * parsed and written again comes back with a 64-bit id rounded, its keys in
 * another order and its whitespace gone, and a second `Set-Cookie` copied with
 * `set` replaces the first. Each override names one part of the response, and
 * the rest is the handler's.
 *
 * Three parts decide the result. The referee is plain MSW with the handler as
 * the app wrote it, followed by a catch-all handler that stands for "the next
 * handler". The configuration is what the panel saved for the operation:
 * a status, headers, a JSON body, an error. The answer is what `fetch` gets:
 * a response (status, status text, headers, body bytes) or a network error.
 *
 * No override, no change: for every handler and every sequence of requests,
 * a switched-on mock with nothing set answers each request as the referee
 * does, and the handler's stream is cancelled when the client cancels. README:
 * "no changes to your handler code required"; "streams and other non-JSON
 * responses pass through untouched". When this breaks, turning the devtools
 * on changes what the app receives.
 *
 * An override changes only what it names: for every handler, configuration
 * and request, the answer is the referee's with the status replaced by a valid
 * status override, the listed headers set, and the body replaced by a valid
 * JSON override; everything else is the referee's. A status that cannot carry
 * a body (204, 205, 304) empties it. An override that is not valid is ignored,
 * and so is a status, header or JSON override written for another variant than
 * the one that answers, as after the selected variant is renamed or removed. The panel's
 * list says which it is: a status override that is served is marked with its
 * number, and one that is not with its number and a question mark.
 * A network error, a passthrough and a request the handler leaves to the next
 * handler stay what they were. Two headers have a rule of their own. A
 * `content-type` in a header override wins over the one a JSON override gives
 * the body: it was typed on purpose. A `content-length` in a header override
 * is ignored: the length is the body's to state. README, Features: "Edit JSON
 * response bodies, status codes, headers, and delays"; "Header overrides are
 * merged into the handler's own headers. A `content-type` set there is kept
 * next to a JSON override, and a `content-length` is ignored, so the length
 * always matches the body".
 *
 * An error override replaces the answer: for every handler and request, an
 * error override of 401, 404, 429 or 500 answers with that status and a JSON
 * body naming it, `networkError` answers with a network error, and the
 * handler's resolver is not called. `OperationMockConfig.errorOverride` JSDoc:
 * "When set, the handler resolver is NOT called — a generic error is returned
 * instead."
 *
 * Reset all puts a mock back: for every handler, configuration and request,
 * once Reset all is pressed the mock answers as it does with nothing set, and
 * the panel's list shows no mark on it. The variant that is selected and the
 * switch stay as they were. README, Features: "The list marks each mock you
 * have changed (status, delay, body, headers, forced error), and **Reset all**
 * puts a mock back". When this breaks, a mock that reads as untouched in the
 * panel still answers with an edit.
 *
 * The editor is given the handler's JSON: once the client has read the answer,
 * the editor holds the JSON value of the body the handler answered with, when
 * that body is described as JSON, parses, and is at most 5 MB, whether or not
 * an override kept it from the client; any other body gives the editor
 * nothing, and a stream kept from the client is read no further than 5 MB.
 * The panel is told the status and the headers the handler answered with as
 * soon as the handler answers, whatever the panel then sets on the answer: the
 * status field shows that status while nothing is overridden, and the headers
 * are listed above the header overrides, which are merged into them.
 * Each variant has a place of its own in the editor: what a request gives is
 * held for the variant that answered, and what another variant gave before
 * stays as it was. README, Features: "Only JSON responses are read for the
 * editor".
 *
 * A switched-off mock leaves the request to the network: whatever is set, each
 * request its handler takes goes to the network and the resolver is not
 * called. Docs, Toggle Mocks: "Disabled handlers pass requests straight
 * through to the real network".
 *
 * What is saved while an answer waits applies to it: for every handler and
 * configuration, when a delay is set and the rest is saved while the first
 * request's delayed answer waits, each answer is the one the mock gives with
 * the same configuration saved before the requests. README, Features: "A
 * change made while a delayed answer waits applies to that answer". When this
 * breaks, a slow request that is still waiting answers with what the panel
 * showed when it was sent, not with what it shows now.
 *
 * The model reads the plan and the referee's answers, which the driver records
 * from a run that loads no devtools code, and applies the configuration to
 * them by the rules above. The driver then registers the same handler
 * with the devtools, saves the configuration through the store's actions and
 * sends the same requests, with MSW's Node server and real `fetch` both times.
 *
 * Limits. How long a delayed answer takes is not judged here; unit tests hold
 * it. A delay is set only before a Reset all, where one left behind is seen
 * as its mark, and before the requests of a history whose configuration is
 * saved while the first answer waits. The variant is selected before the
 * requests, never while an answer waits; unit tests hold that. Reset all is
 * the store's action; the button, and the event it
 * sends to adapters, are held by unit and browser tests. What registering
 * a mock gives the editor is not judged, only what a request gives it.
 * Handlers come from the fixed shapes below; overrides from fixed lists. The
 * status text is not judged once the status is overridden, and `content-length`
 * is only held to the body's length once the body is replaced. A thrown error's
 * body carries a stack trace, so only its status is compared. One variant per
 * operation, or the second of two of the same shape: which id a variant gets
 * is the variant-id oracle's. Three guards are not driven: an operation with
 * no variants, a GraphQL operation whose first variant is not a GraphQL
 * handler, and a descriptor of an unknown type. Registering a mock never
 * builds one of these. The descriptor types are public, so a descriptor built
 * by hand can, and the guards stay, held by unit tests.
 */
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import type { Observation, Verdict } from "@tanstack/oracles";
import { differs, oracleProperty, pass } from "@tanstack/oracles";
import fc from "fast-check";
import { HttpResponse, http, passthrough } from "msw";
import { setupServer } from "msw/node";
import { vi } from "vitest";
import { getOverrideMarks } from "#/plugin/operation-list/utils";
import { mockRegistry, registerGraphqlMocks, registerRestMocks } from "#/registry/registry";
import type { MockOperationDescriptor } from "#/registry/types";
import { resolveActiveVariant } from "#/registry/types";
import { useMockStore } from "#/store/store";
import type { ErrorOverride } from "#/store/types";
import { graphql } from "#/test-utils/graphql";
import { createDynamicHandler } from "./create-handler";

// ---------------------------------------------------------------------------
// Histories: one handler shape, one configuration, a few requests
// ---------------------------------------------------------------------------

const APP = "http://localhost:39217";
const THING = `${APP}/api/thing`;
const OPERATION = "Thing";
const CHUNK_BYTES = 65_536;
const STREAM_CHUNKS = 400;

/** What the handler's side of an exchange saw, per run. */
interface Side {
  calls: number;
  streams: { cancelled: boolean }[];
}

type Info = { request?: Request } | undefined;

const text = (value: string): Uint8Array => new TextEncoder().encode(value);

const GZIPPED = new Uint8Array(gzipSync("zipped text"));

/** The editor is given JSON bodies of at most this many bytes. */
const EDITOR_LIMIT = 5 * 1024 * 1024;

/** A JSON string of exactly this many bytes, quotes included. */
const jsonOfLength = (bytes: number): string => `"${"a".repeat(bytes - 2)}"`;

const AT_THE_LIMIT = jsonOfLength(EDITOR_LIMIT);
const OVER_THE_LIMIT = jsonOfLength(EDITOR_LIMIT + 1);

const BRIEF_ABOVE = 65_536;

const digest = (value: Uint8Array | string): string =>
  createHash("sha256").update(value).digest("hex");

/** The editor's text; a long one as its length and a digest. */
const brief = (value: string): string =>
  value.length > BRIEF_ABOVE ? `${value.length} characters, sha256 ${digest(value)}` : value;

const AT_THE_LIMIT_IN_BRIEF = brief(AT_THE_LIMIT);

/** A long stream that says whether the reader cancelled it. */
const longStream = (side: Side, info: Info): ReadableStream<Uint8Array> => {
  const state = { cancelled: false };
  if (info?.request) {
    side.streams.push(state);
  }
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    cancel: () => {
      state.cancelled = true;
    },
    pull: async (controller) => {
      await new Promise((resolve) => {
        setImmediate(resolve);
      });
      sent += 1;
      if (sent > STREAM_CHUNKS) {
        controller.close();
        return;
      }
      controller.enqueue(new Uint8Array(CHUNK_BYTES).fill(32));
    },
  });
};

interface Shape {
  /** True when the client reads one chunk and cancels. */
  cancels?: boolean;
  /**
   * What a request gives the editor, as the driver reports it, written out
   * where the body is too long to report in full; null for nothing.
   */
  editor?: string | null;
  graphql?: boolean;
  /** Builds a fresh handler: generator state and `once` are per instance. */
  make: (side: Side) => unknown;
  /** True when the handler takes one request and MSW gives the rest to the next handler. */
  once?: boolean;
  /**
   * True for a resolver that MSW 2.0 does not run: where plain MSW fails the
   * request, the devtools owes nothing for it.
   */
  plainMayRefuse?: boolean;
  request: () => Request;
  /** False when the resolver gives no response of its own to override. */
  responds: boolean;
  /** False when the body differs from run to run (a stack trace). */
  stableBody?: boolean;
}

const get = (): Request => new Request(THING);

/** The message of the error the `throws` shape throws. */
const THROWN = "boom";

const rest =
  (resolve: (info: Info, side: Side) => unknown) =>
  (side: Side): unknown =>
    http.all(THING, ((info: Info) => {
      if (info?.request) {
        side.calls += 1;
      }
      return resolve(info, side);
    }) as never);

const SHAPES = {
  "async-generator": {
    // Ends without a value, so the last yielded response is repeated.
    make: (side: Side): unknown =>
      http.all(THING, async function* generate() {
        side.calls += 1;
        yield HttpResponse.json({ n: 1 });
        yield await Promise.resolve(HttpResponse.json({ n: 2 }));
      } as never),
    plainMayRefuse: true,
    request: get,
    responds: true,
  },
  binary: {
    make: rest(() =>
      HttpResponse.arrayBuffer(new Uint8Array([255, 254, 0, 128]).buffer, {
        headers: { "content-type": "application/octet-stream" },
      })
    ),
    request: get,
    responds: true,
  },
  cookies: {
    make: rest(
      () =>
        new HttpResponse("ok", {
          headers: [
            ["set-cookie", "a=1"],
            ["set-cookie", "b=2"],
            ["x-a", "1"],
          ],
        })
    ),
    request: get,
    responds: true,
  },
  echo: {
    make: rest(async (info) => HttpResponse.json({ got: await info?.request?.json() })),
    request: () =>
      new Request(THING, {
        body: '{"name":"Ada"}',
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    responds: true,
  },
  "empty-204": {
    make: rest(() => new HttpResponse(null, { headers: { "x-a": "1" }, status: 204 })),
    request: get,
    responds: true,
  },
  "empty-generator": {
    // Yields nothing: no response, so the request is the next handler's.
    make: (side: Side): unknown =>
      // biome-ignore lint/correctness/useYield: a generator that yields nothing is the shape
      http.all(THING, function* generate() {
        side.calls += 1;
      }),
    plainMayRefuse: true,
    request: get,
    responds: false,
  },
  generator: {
    make: (side: Side): unknown =>
      http.all(THING, function* generate() {
        side.calls += 1;
        yield HttpResponse.json({ n: 1 });
        yield HttpResponse.json({ n: 2 });
        return HttpResponse.json({ n: "last" });
      } as never),
    request: get,
    responds: true,
  },
  graphql: {
    graphql: true,
    make: (side: Side): unknown =>
      graphql.link(`${APP}/graphql`).query("GetUser", ((info: Info) => {
        if (info?.request) {
          side.calls += 1;
        }
        return HttpResponse.json({
          data: null,
          errors: [{ message: "no user" }],
          extensions: { trace: 1 },
        });
      }) as never),
    request: () =>
      new Request(`${APP}/graphql`, {
        body: JSON.stringify({ query: "query GetUser { user { id } }" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    responds: true,
  },
  "graphql-once": {
    graphql: true,
    make: (side: Side): unknown =>
      graphql.link(`${APP}/graphql`).query(
        "GetUser",
        ((info: Info) => {
          if (info?.request) {
            side.calls += 1;
          }
          return HttpResponse.json({ data: { user: { id: 1 } } });
        }) as never,
        { once: true }
      ),
    once: true,
    request: () =>
      new Request(`${APP}/graphql`, {
        body: JSON.stringify({ query: "query GetUser { user { id } }" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    responds: true,
  },
  gzip: {
    make: rest(
      () =>
        new HttpResponse(GZIPPED, {
          headers: { "content-encoding": "gzip", "content-type": "text/plain" },
        })
    ),
    request: get,
    responds: true,
  },
  head: {
    make: rest(
      () =>
        new HttpResponse(null, {
          headers: { "content-length": "1234", "content-type": "application/json" },
        })
    ),
    request: () => new Request(THING, { method: "HEAD" }),
    responds: true,
  },
  json: {
    make: rest(() => HttpResponse.json({ id: 1, name: "Ada" }, { headers: { "x-a": "1" } })),
    request: get,
    responds: true,
  },
  "json-as-written": {
    make: rest(
      () =>
        new HttpResponse(
          '{"id":12345678901234567890,"price":1.10,"b":  [1,\n 2],"2":"b","1":"a"}',
          { headers: { "content-type": "application/json", "x-a": "1" } }
        )
    ),
    request: get,
    responds: true,
  },
  "json-as-text": {
    // Reads like JSON, and is described as text.
    make: rest(
      () => new HttpResponse('{"looks":"like JSON"}', { headers: { "content-type": "text/plain" } })
    ),
    request: get,
    responds: true,
  },
  "json-at-the-limit": {
    // A JSON string prints as itself.
    editor: AT_THE_LIMIT_IN_BRIEF,
    make: rest(
      () => new HttpResponse(AT_THE_LIMIT, { headers: { "content-type": "application/json" } })
    ),
    request: get,
    responds: true,
  },
  "json-malformed": {
    // Described as JSON, and does not parse.
    make: rest(
      () => new HttpResponse('{"broken":', { headers: { "content-type": "application/json" } })
    ),
    request: get,
    responds: true,
  },
  "json-over-the-limit": {
    editor: null,
    make: rest(
      () => new HttpResponse(OVER_THE_LIMIT, { headers: { "content-type": "application/json" } })
    ),
    request: get,
    responds: true,
  },
  "json-stream": {
    cancels: true,
    make: rest(
      (info, side) =>
        new HttpResponse(longStream(side, info), {
          headers: { "content-type": "application/json" },
        })
    ),
    request: get,
    responds: true,
  },
  "network-error": {
    make: rest(() => HttpResponse.error()),
    request: get,
    responds: false,
  },
  "next-handler": {
    make: rest(() => undefined),
    request: get,
    responds: false,
  },
  once: {
    make: (side: Side): unknown =>
      http.all(
        THING,
        ((info: Info) => {
          if (info?.request) {
            side.calls += 1;
          }
          return HttpResponse.json({ served: "once" });
        }) as never,
        { once: true }
      ),
    once: true,
    request: get,
    responds: true,
  },
  passthrough: {
    make: rest(() => passthrough()),
    request: get,
    responds: false,
  },
  "problem-json": {
    make: rest(
      () =>
        new HttpResponse('{"title":"Invalid"}', {
          headers: { "content-type": "application/problem+json" },
          status: 422,
        })
    ),
    request: get,
    responds: true,
  },
  redirect: {
    make: rest(() => new HttpResponse(null, { headers: { location: "/elsewhere" }, status: 302 })),
    request: () => new Request(THING, { redirect: "manual" }),
    responds: true,
  },
  "status-text": {
    make: rest(() => HttpResponse.json({ ok: false }, { status: 418, statusText: "Teapot!" })),
    request: get,
    responds: true,
  },
  stream: {
    make: rest(
      () =>
        new HttpResponse(
          new ReadableStream<Uint8Array>({
            start: (controller) => {
              controller.enqueue(text("one,"));
              controller.enqueue(text("two,"));
              controller.enqueue(text("three"));
              controller.close();
            },
          }),
          { headers: { "content-type": "text/plain" } }
        )
    ),
    request: get,
    responds: true,
  },
  text: {
    make: rest(() => HttpResponse.text("plain text", { headers: { "x-a": "1" } })),
    request: get,
    responds: true,
  },
  throws: {
    make: rest(() => {
      throw new Error(THROWN);
    }),
    request: get,
    responds: false,
    stableBody: false,
  },
  untyped: {
    // Bytes with no content type at all.
    make: rest(() => new HttpResponse(new Uint8Array([0, 1, 2]))),
    request: get,
    responds: true,
  },
} satisfies Record<string, Shape>;

type ShapeName = keyof typeof SHAPES;

const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[];

const STATUSES = [200, 201, 404, 204, 205, 304, 599, 600, 199, 42, 200.5] as const;

// The typed content-length is shorter than every body here: were it sent, the
// client would get the body cut to one byte. A longer one leaves the read waiting.
const HEADER_OVERRIDES = [
  '{"x-a":"9"}',
  '{"x-new":"1","content-type":"text/csv"}',
  '{"bad name":"1","x-ok":"2"}',
  '{"x-line":"a\\nb","x-ok":"2"}',
  '{"set-cookie":"c=3"}',
  '{"content-length":"1","x-ok":"2"}',
  "not json",
  "[1]",
] as const;

const JSON_OVERRIDES = ['{"a":2}', "null", "0", '"x"', "[1,2]", "{bad", ""] as const;

const ERRORS = [401, 404, 429, 500, "networkError"] as const;

interface History {
  /** True when a delay is set as well. Only before a Reset all: see the limits. */
  delayed: boolean;
  error: ErrorOverride;
  headers: string | null;
  /** The variant the store records the header override for: see `writtenFor`. */
  headersWrittenFor: "another" | "this" | null;
  json: string | null;
  /**
   * True when the mock is on with only a delay as the first request is sent,
   * and the configuration is saved while that request's answer waits.
   */
  late: boolean;
  /** False when the mock is switched off in the panel. */
  on: boolean;
  /** How many times the same request is sent. */
  requests: number;
  /** True when Reset all is pressed once the configuration is saved, before the requests. */
  reset: boolean;
  /**
   * Which variant answers: the only one, or the second of two that is selected
   * in the panel. The first of the two is the same shape with counters of its
   * own, so `once` is the same for both and a call to it is seen.
   */
  selected: "only" | "second";
  shape: ShapeName;
  status: number | null;
  /** The variant the store records the status override for: see `writtenFor`. */
  statusWrittenFor: "another" | "this" | null;
  /**
   * The variant the store records the JSON override for: the one that answers,
   * or another one, as after the selected variant is renamed or removed. Null
   * when none is recorded, as for an override an earlier version saved.
   */
  writtenFor: "another" | "this" | null;
}

/** The JSON override that counts: none when it was written for another variant. */
const jsonOf = (plan: History): string | null => (plan.writtenFor === "another" ? null : plan.json);

/** The status override that counts, by the same rule. */
const statusOf = (plan: History): number | null =>
  plan.statusWrittenFor === "another" ? null : plan.status;

/** The header override that counts, by the same rule. */
const headersOf = (plan: History): string | null =>
  plan.headersWrittenFor === "another" ? null : plan.headers;

/** Mostly unset, so single overrides are as common as pairs. */
const maybe = <T>(values: readonly T[], weight = 2): fc.Arbitrary<T | null> =>
  fc.oneof(
    { arbitrary: fc.constant(null), weight: 3 },
    { arbitrary: fc.constantFrom(...values), weight }
  );

/** Mostly no variant recorded, as for an override an earlier version saved. */
const writtenForArbitrary = fc.oneof(
  { arbitrary: fc.constant(null), weight: 4 },
  { arbitrary: fc.constantFrom("this" as const, "another" as const), weight: 1 }
);

/**
 * Built from primitive leaves, so a constructed history can be taken back and
 * shrunk. Reset all, and the delay before it, are fixed per set of histories.
 */
const historiesWith = (
  delayed: fc.Arbitrary<boolean>,
  reset: boolean,
  late: fc.Arbitrary<boolean> = fc.constant(false)
): fc.Arbitrary<History> =>
  fc.record({
    delayed,
    error: maybe<ErrorOverride>(ERRORS, 1),
    headers: maybe(HEADER_OVERRIDES),
    headersWrittenFor: writtenForArbitrary,
    json: maybe(JSON_OVERRIDES),
    late,
    on: fc.oneof(
      { arbitrary: fc.constant(true), weight: 6 },
      { arbitrary: fc.constant(false), weight: 1 }
    ),
    requests: fc.constantFrom(1, 2, 3),
    reset: fc.constant(reset),
    selected: fc.oneof(
      { arbitrary: fc.constant("only" as const), weight: 3 },
      { arbitrary: fc.constant("second" as const), weight: 1 }
    ),
    shape: fc.constantFrom(...SHAPE_NAMES),
    status: maybe(STATUSES),
    statusWrittenFor: writtenForArbitrary,
    writtenFor: writtenForArbitrary,
  });

/** One in four is saved while the first answer waits, so every law sees that too. */
const historyArbitrary = historiesWith(
  fc.constant(false),
  false,
  fc.oneof(
    { arbitrary: fc.constant(false), weight: 3 },
    { arbitrary: fc.constant(true), weight: 1 }
  )
);

/** The same configurations, each saved while the first answer waits. */
const lateArbitrary = historiesWith(fc.constant(false), false, fc.constant(true));

/** The same configurations, with or without a delay, and Reset all pressed on each. */
const resetArbitrary = historiesWith(fc.boolean(), true);

// ---------------------------------------------------------------------------
// The model: the referee's answer, with the configuration applied to it
// ---------------------------------------------------------------------------

/** What `fetch` got. */
interface Answer {
  /** The body's bytes in hex; for a cancelled stream, the first chunk's length. */
  body?: string;
  /** For a cancelled stream: whether the handler's stream was cancelled. */
  cancelled?: boolean;
  headers?: [string, string][];
  outcome: "network-error" | "response";
  status?: number;
  statusText?: string;
}

const NO_BODY = new Set([204, 205, 304]);
const ENTITY_HEADERS = new Set(["content-length", "content-encoding", "transfer-encoding"]);
const ERROR_NAMES: Record<number, string> = {
  401: "Unauthorized",
  404: "Not Found",
  429: "Too Many Requests",
  500: "Internal Server Error",
};

/** The bytes in hex; a long body as its length and a digest, so a failure stays readable. */
const hex = (bytes: Uint8Array): string =>
  bytes.byteLength > BRIEF_ABOVE
    ? `${bytes.byteLength} bytes, sha256 ${digest(bytes)}`
    : [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const HEX_PAIR = /../gu;

const unhex = (value: string): Uint8Array =>
  new Uint8Array((value.match(HEX_PAIR) ?? []).map((pair) => Number.parseInt(pair, 16)));

const sortHeaders = (headers: [string, string][]): [string, string][] =>
  headers.toSorted(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y));

/** `Response` takes a status from 200 to 599; the panel's input can hold anything. */
const validStatus = (status: number | null): number | null =>
  status !== null && Number.isInteger(status) && status >= 200 && status <= 599 ? status : null;

const parsed = (json: string | null): { value: unknown } | null => {
  if (json === null || json === "") {
    return null;
  }
  try {
    return { value: JSON.parse(json) };
  } catch {
    return null;
  }
};

/** The value a header holds once set, or null when the platform refuses the pair. */
const headerValue = (name: string, value: string): string | null => {
  try {
    const probe = new Headers();
    probe.set(name, value);
    return probe.get(name);
  } catch {
    return null;
  }
};

/**
 * README: "Header overrides are merged into the handler's own headers. A
 * `content-type` set there is kept next to a JSON override, and a
 * `content-length` is ignored, so the length always matches the body".
 */
const withHeaderOverrides = (
  headers: [string, string][],
  raw: string | null
): [string, string][] => {
  const overrides = parsed(raw)?.value;
  if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides)) {
    return headers;
  }
  let next = headers;
  for (const [name, value] of Object.entries(overrides)) {
    const held = headerValue(name, String(value));
    const lower = name.toLowerCase();
    if (held !== null && lower !== "content-length") {
      next = [...next.filter(([key]) => key !== lower), [lower, held]];
    }
  }
  return sortHeaders(next);
};

const isJsonType = (headers: [string, string][]): boolean => {
  const type = headers.find(([key]) => key === "content-type")?.[1].toLowerCase() ?? "";
  return type.includes("application/json") || type.includes("+json");
};

interface Expectation {
  /** The answer owed, field by field; a missing field is not judged. */
  answer: Answer;
  /** What the request gives the editor; null for nothing. */
  editor: string | null;
  /** True when the body was replaced or emptied, so `content-length` is held to the new body. */
  newBody: boolean;
  /** The headers the request tells the panel the handler answered with; null for nothing. */
  ownHeaders: [string, string][] | null;
  /** The status the request tells the panel the handler answered with; null for nothing. */
  ownStatus: number | null;
  /** True when plain MSW cannot run the handler, so nothing is owed. */
  unjudged?: boolean;
}

/**
 * A new body as the driver reports it for this shape: its bytes in hex, or its
 * length where the client reads one chunk and cancels. Undefined for a HEAD,
 * where it is not judged: the platform drops the body, MSW 2.0 delivers it.
 */
const reportedBody = (plan: History, bytes: Uint8Array): string | undefined => {
  if (plan.shape === "head") {
    return;
  }
  return (SHAPES[plan.shape] as Shape).cancels ? String(bytes.byteLength) : hex(bytes);
};

const bodyField = (body: string | undefined): { body?: string } =>
  body === undefined ? {} : { body };

const errorAnswer = (plan: History, error: Exclude<ErrorOverride, null>): Answer =>
  error === "networkError"
    ? { outcome: "network-error" }
    : {
        ...bodyField(
          reportedBody(plan, text(JSON.stringify({ error: ERROR_NAMES[error], status: error })))
        ),
        outcome: "response",
        status: error,
      };

/**
 * README: "Only JSON responses are read for the editor". The editor is given
 * the JSON value of the handler's body, which is the referee's body, printed
 * with two spaces, whether or not an override keeps that body from the client.
 */
/** True when the request is answered with the response of the selected variant's resolver. */
const answersItself = (plan: History, plain: Answer, index: number): boolean => {
  const shape: Shape = SHAPES[plan.shape];
  return (
    plan.on &&
    plan.error === null &&
    shape.responds &&
    !(shape.once && index > 0) &&
    plain.outcome === "response"
  );
};

/**
 * The status field shows the status the handler answered with: the referee's
 * status, whatever status override is then applied to the answer.
 */
const statusToldToPanel = (plan: History, plain: Answer, index: number): number | null =>
  answersItself(plan, plain, index) ? (plain.status ?? null) : null;

/** The headers listed as the mock's own are the referee's, whatever header override is set. */
const headersToldToPanel = (
  plan: History,
  plain: Answer,
  index: number
): [string, string][] | null =>
  answersItself(plan, plain, index) ? (plain.headers ?? null) : null;

const givenToEditor = (plan: History, plain: Answer, index: number): string | null => {
  const shape: Shape = SHAPES[plan.shape];
  if (!answersItself(plan, plain, index) || shape.cancels) {
    return null;
  }
  if (shape.editor !== undefined) {
    return shape.editor;
  }
  if (!isJsonType(plain.headers ?? []) || plain.body === undefined) {
    return null;
  }
  const json = parsed(new TextDecoder().decode(unhex(plain.body)));
  return json === null ? null : JSON.stringify(json.value, null, 2);
};

/** The referee's answer with the status, header and JSON overrides applied. */
const overridden = (plan: History, plain: Answer): Pick<Expectation, "answer" | "newBody"> => {
  const status = validStatus(statusOf(plan));
  const json = parsed(jsonOf(plan));
  const headers = plain.headers ?? [];
  const finalStatus = status ?? plain.status ?? 200;
  const emptied = status !== null && NO_BODY.has(status);
  const replaced = json !== null && !NO_BODY.has(finalStatus);
  const newBody = emptied || replaced;
  const kept = newBody ? headers.filter(([key]) => !ENTITY_HEADERS.has(key)) : headers;
  const typed =
    replaced && !isJsonType(kept)
      ? sortHeaders([
          ...kept.filter(([key]) => key !== "content-type"),
          ["content-type", "application/json"],
        ])
      : kept;
  let { body } = plain;
  if (emptied) {
    body = reportedBody(plan, new Uint8Array());
  }
  if (replaced) {
    body = reportedBody(plan, text(JSON.stringify(json.value)));
  }
  const answer: Answer = {
    ...bodyField(body),
    headers: withHeaderOverrides(typed, headersOf(plan)),
    outcome: "response",
    status: finalStatus,
  };
  if (status === null) {
    answer.statusText = plain.statusText;
  }
  // A body the client does not receive is not the client's to cancel.
  if (plain.cancelled !== undefined && !newBody) {
    answer.cancelled = plain.cancelled;
  }
  return { answer, newBody };
};

const hasOverride = (plan: History): boolean =>
  statusOf(plan) !== null || headersOf(plan) !== null || jsonOf(plan) !== null;

/**
 * The history as the handler is owed to see it. README: "**Reset all** puts a
 * mock back": nothing the panel set is left. The selected variant and the
 * switch are not Reset all's.
 */
const inForce = (plan: History): History =>
  plan.reset ? { ...plan, error: null, headers: null, json: null, status: null } : plan;

const valueAt = (trace: readonly Observation[], checkpoint: string): unknown =>
  trace.find((observation) => observation.checkpoint === checkpoint)?.value;

const answerOwed = (
  plan: History,
  plain: Answer,
  index: number
): Pick<Expectation, "answer" | "newBody"> => {
  // A `once` handler takes the first request; the rest are the next handler's.
  if ((SHAPES[plan.shape] as Shape).once && index > 0) {
    return { answer: plain, newBody: false };
  }
  // Docs, Toggle Mocks: "Disabled handlers pass requests straight through to
  // the real network". Nothing listens on the app's port, so the request fails.
  if (!plan.on) {
    return { answer: { outcome: "network-error" }, newBody: false };
  }
  if (plan.error !== null) {
    // `errorOverride` JSDoc: "a generic error is returned instead".
    return { answer: errorAnswer(plan, plan.error), newBody: false };
  }
  // A network error, a passthrough, a thrown error and a request left to the
  // next handler are not the resolver's response: there is nothing to override.
  if (!(SHAPES[plan.shape].responds && plain.outcome === "response" && hasOverride(plan))) {
    return { answer: plain, newBody: false };
  }
  return overridden(plan, plain);
};

const model = (plan: History, trace: readonly Observation[]): Expectation[] => {
  const first = valueAt(trace, "plain:0") as Answer | undefined;
  const unjudged =
    (SHAPES[plan.shape] as Shape).plainMayRefuse === true && first?.outcome === "network-error";
  const config = inForce(plan);
  return Array.from({ length: plan.requests }, (_, index): Expectation => {
    const plain = valueAt(trace, `plain:${index}`) as Answer;
    return {
      ...answerOwed(config, plain, index),
      editor: givenToEditor(config, plain, index),
      ownHeaders: headersToldToPanel(config, plain, index),
      ownStatus: statusToldToPanel(config, plain, index),
      ...(unjudged ? { unjudged } : {}),
    };
  });
};

// ---------------------------------------------------------------------------
// Reach
// ---------------------------------------------------------------------------

const PLAIN_RESPONSE = "nothing is set and the handler responds";
const PLAIN_OTHER = "nothing is set and the handler gives no response of its own";
const STATUS_ONLY = "a status override on a response with a body, and nothing else";
const HEADERS_ONLY = "a header override on a response, and nothing else";
const EMPTYING_STATUS = "a status override that cannot carry a body";
const INVALID_HEADER = "a header override the platform refuses";
const JSON_ON_JSON = "a JSON override on a JSON response";
const JSON_ON_OTHER = "a JSON override on a response that is not JSON";
const IGNORED = "an override that is not valid, and nothing else";
const OVERRIDE_ON_ERROR = "an override on a handler that gives no response of its own";
const COOKIES_KEPT = "an override on a response with two Set-Cookie headers";
const STREAM_CANCELLED = "the client cancels a JSON stream";
const GENERATOR_AGAIN = "a generator handler is asked twice";
const ERROR_STATUS = "an error override with a status";
const ERROR_NETWORK = "the network error override";
const OFF_PLAIN = "the mock is switched off and nothing else is set";
const OFF_WITH_OVERRIDE = "the mock is switched off with an override set";
const ONCE_AGAIN = "a handler that answers once is asked twice";
const KEPT_FROM_CLIENT = "an override keeps a JSON body from the client";
const AT_LIMIT = "a JSON body of exactly the editor's limit";
const OVER_LIMIT = "a JSON body one byte over the editor's limit";
const KEPT_STREAM = "an override keeps a JSON stream longer than the limit from the client";
const FOR_ANOTHER = "a JSON override written for a variant that no longer answers";
const STATUS_FOR_ANOTHER = "a status override written for a variant that no longer answers";
const HEADERS_FOR_ANOTHER = "a header override written for a variant that no longer answers";
const SECOND_SELECTED = "the second of two variants answers, with a JSON override written for it";
const LENGTH_TYPED = "a header override sets content-length";
const TYPE_NEXT_TO_JSON = "a header override sets content-type next to a JSON override";

const LATE_OVERRIDE = "an override is saved while a delayed answer waits";
const LATE_ERROR = "an error override is saved while a delayed answer waits";
const LATE_OFF = "the mock is switched off while a delayed answer waits";

const RESET_OVERRIDES = "Reset all after a status, header or JSON override";
const RESET_ERROR = "Reset all after an error override";
const RESET_DELAY = "Reset all after a delay";
const RESET_OFF = "Reset all on a switched-off mock";
const RESET_SECOND = "Reset all on the second of two variants";
const RESET_NOTHING = "Reset all with nothing set";

const BODY_SHAPES: ShapeName[] = ["json", "json-as-written", "text", "binary", "gzip", "stream"];
const JSON_SHAPES: ShapeName[] = ["json", "json-as-written", "problem-json", "echo", "graphql"];
const OTHER_SHAPES: ShapeName[] = ["text", "binary", "gzip", "stream", "cookies", "redirect"];

const reachedBy = (plan: History): (string | false)[] => {
  const shape = SHAPES[plan.shape];
  const status = validStatus(statusOf(plan));
  const json = parsed(jsonOf(plan));
  const headers = headersOf(plan);
  const refused = headers !== null && (headers.includes("bad name") || headers.includes("x-line"));
  if (!plan.on) {
    return [plan.error !== null || hasOverride(plan) ? OFF_WITH_OVERRIDE : OFF_PLAIN];
  }
  if (plan.error !== null) {
    return [plan.error === "networkError" ? ERROR_NETWORK : ERROR_STATUS];
  }
  if (!hasOverride(plan)) {
    return [
      shape.responds ? PLAIN_RESPONSE : PLAIN_OTHER,
      (shape as Shape).once === true && plan.requests > 1 && ONCE_AGAIN,
      plan.shape === "json-stream" && STREAM_CANCELLED,
      plan.shape === "generator" && plan.requests > 1 && GENERATOR_AGAIN,
    ];
  }
  if (!shape.responds) {
    return [OVERRIDE_ON_ERROR];
  }
  const only = (kind: "headers" | "json" | "status"): boolean =>
    (kind === "status") === (statusOf(plan) !== null) &&
    (kind === "headers") === (headers !== null) &&
    (kind === "json") === (jsonOf(plan) !== null);
  return [
    only("status") &&
      status !== null &&
      !NO_BODY.has(status) &&
      BODY_SHAPES.includes(plan.shape) &&
      STATUS_ONLY,
    only("headers") &&
      withHeaderOverrides([], headers).length > 0 &&
      BODY_SHAPES.includes(plan.shape) &&
      HEADERS_ONLY,
    status !== null && NO_BODY.has(status) && EMPTYING_STATUS,
    refused && INVALID_HEADER,
    json !== null && JSON_SHAPES.includes(plan.shape) && JSON_ON_JSON,
    json !== null && OTHER_SHAPES.includes(plan.shape) && JSON_ON_OTHER,
    status === null && json === null && withHeaderOverrides([], headers).length === 0 && IGNORED,
    plan.shape === "cookies" && COOKIES_KEPT,
    headers?.includes("content-length") === true && LENGTH_TYPED,
    json !== null &&
      (status === null || !NO_BODY.has(status)) &&
      headers?.includes("content-type") === true &&
      TYPE_NEXT_TO_JSON,
  ];
};

/** True when a valid override replaces or empties the body of a 200 answer. */
const givesNewBody = (plan: History): boolean => {
  const status = validStatus(statusOf(plan));
  return (status !== null && NO_BODY.has(status)) || parsed(jsonOf(plan)) !== null;
};

const reachedForEditor = (plan: History): (string | false)[] =>
  plan.on && plan.error === null
    ? [
        plan.shape === "json-at-the-limit" && AT_LIMIT,
        plan.shape === "json-over-the-limit" && OVER_LIMIT,
        givesNewBody(plan) && JSON_SHAPES.includes(plan.shape) && KEPT_FROM_CLIENT,
        givesNewBody(plan) && plan.shape === "json-stream" && KEPT_STREAM,
      ]
    : [];

const reachedByReset = (plan: History): (string | false)[] => {
  const set = plan.status !== null || plan.headers !== null || plan.json !== null;
  return [
    set && RESET_OVERRIDES,
    plan.error !== null && RESET_ERROR,
    plan.delayed && RESET_DELAY,
    !plan.on && RESET_OFF,
    plan.selected === "second" && RESET_SECOND,
    !(set || plan.delayed) && plan.error === null && RESET_NOTHING,
  ];
};

const reachedWithoutReset = (plan: History): (string | false)[] => [
  ...reachedBy(plan),
  ...reachedForEditor(plan),
  plan.on && plan.writtenFor === "another" && parsed(plan.json) !== null && FOR_ANOTHER,
  plan.on &&
    plan.statusWrittenFor === "another" &&
    validStatus(plan.status) !== null &&
    STATUS_FOR_ANOTHER,
  plan.on &&
    plan.headersWrittenFor === "another" &&
    withHeaderOverrides([], plan.headers).length > 0 &&
    HEADERS_FOR_ANOTHER,
  plan.on &&
    plan.error === null &&
    plan.selected === "second" &&
    plan.writtenFor === "this" &&
    parsed(plan.json) !== null &&
    SECOND_SELECTED,
];

const reached = (plan: History): string[] =>
  (plan.reset ? reachedByReset(plan) : reachedWithoutReset(plan)).filter(
    (state) => state !== false
  );

const reachedLate = (plan: History): string[] =>
  [
    plan.on &&
      plan.error === null &&
      hasOverride(plan) &&
      SHAPES[plan.shape].responds &&
      LATE_OVERRIDE,
    plan.on && plan.error !== null && LATE_ERROR,
    !plan.on && LATE_OFF,
  ].filter((state) => state !== false);

// ---------------------------------------------------------------------------
// The driver: the referee's run, then the same requests through the devtools
// ---------------------------------------------------------------------------

const NEXT_HANDLER = http.all(
  "*",
  () => new Response("next handler", { headers: { "x-answered-by": "next-handler" } })
);

const SETTLE_MS = 25;
/** How long a client's cancel is given to reach the handler's stream. */
const CANCEL_WAIT_MS = 2000;
/** The same, once plain MSW has shown that it passes no cancel on. */
const NO_CANCEL_WAIT_MS = 50;
/** How long the devtools is given to read a kept stream up to the editor's limit. */
const KEPT_STREAM_WAIT_MS = 3000;
const EDITOR_TURNS = 10;

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, SETTLE_MS);
  });

/** Waits for the handler's stream to be cancelled, for a while. */
const cancelSettled = async (side: Side, patience: number): Promise<void> => {
  for (
    let waited = 0;
    waited < patience && side.streams.at(-1)?.cancelled === false;
    waited += SETTLE_MS
  ) {
    // biome-ignore lint/performance/noAwaitInLoops: one wait after the other
    await settle();
  }
};

/** Stands in the editor's place before a request, to tell what the request gave it. */
const NOTHING_NEW = "nothing new";

/** Id of the variant that answers now: an answer without JSON leaves what that variant gave before. */
const answeringVariantId = (): string => {
  const descriptor = mockRegistry.get(OPERATION);
  const config = useMockStore.getState().operations[OPERATION];
  return (descriptor && resolveActiveVariant(descriptor, config?.activeVariantId)?.id) ?? "";
};

/** What the editor holds for a variant of the operation. */
const heldFor = (variantId: string): string | undefined =>
  useMockStore.getState().capturedResponseData.get(OPERATION)?.get(variantId)?.json ?? undefined;

const editorHolds = (): string | undefined => heldFor(answeringVariantId());

/** Stands in the status field's place before a request: no response has it. */
const NO_STATUS = 0;

/** Stands in the place of the mock's own headers before a request: no response has it. */
const NO_HEADERS: [string, string][] = [["x-nothing-new", "1"]];

const toldToPanel = () =>
  useMockStore.getState().capturedResponseData.get(OPERATION)?.get(answeringVariantId());

/** The status the last request told the panel the handler answered with; null for none. */
const statusTold = (): number | null => {
  const status = toldToPanel()?.status;
  return status === undefined || status === NO_STATUS ? null : status;
};

/** The headers the last request told the panel the handler answered with; null for none. */
const headersTold = (): [string, string][] | null => {
  const headers = toldToPanel()?.headers;
  return headers === undefined || headers === NO_HEADERS ? null : sortHeaders(headers);
};

/** Stands in the editor's place of a variant that does not answer, to tell that no request touches it. */
const ANOTHER_GAVE = "what another variant gave";

/** The ids of the operation's variants that do not answer now. */
const otherVariantIds = (): string[] => {
  const answering = answeringVariantId();
  return (mockRegistry.get(OPERATION)?.variants ?? [])
    .map((variant) => variant.id)
    .filter((id) => id !== answering);
};

/** Turns of the event loop, for a capture that runs beside the answer. */
const turns = async (until: () => boolean): Promise<void> => {
  for (let turn = 0; turn < EDITOR_TURNS && !until(); turn += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: one turn after the other
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
  }
};

const editorAfterRequest = async (): Promise<string | null> => {
  await turns(() => editorHolds() !== NOTHING_NEW);
  const value = editorHolds();
  return value === undefined || value === NOTHING_NEW ? null : brief(value);
};

const exchange = async (shape: Shape, side: Side, patience: number): Promise<Answer> => {
  let response: Response;
  try {
    response = await fetch(shape.request());
  } catch {
    return { outcome: "network-error" };
  }
  const answer: Answer = {
    headers: sortHeaders([...response.headers].map(([key, value]) => [key.toLowerCase(), value])),
    outcome: "response",
    status: response.status,
    statusText: response.statusText,
  };
  if (shape.cancels) {
    const reader = response.body?.getReader();
    const first = await reader?.read();
    // Not awaited: plain MSW 2 never settles a cancel in Node.
    reader?.cancel().catch(() => undefined);
    await cancelSettled(side, patience);
    const cancelled = side.streams.at(-1)?.cancelled;
    return {
      ...answer,
      body: String(first?.value?.byteLength ?? 0),
      ...(cancelled === undefined ? {} : { cancelled }),
    };
  }
  try {
    const bytes = new Uint8Array(await response.arrayBuffer());
    // MSW's answer to a thrown error carries the stack, which is not judged.
    const carriesStack =
      shape.stableBody === false && new TextDecoder().decode(bytes).includes(THROWN);
    return carriesStack ? answer : { ...answer, body: hex(bytes) };
  } catch (error) {
    return { ...answer, body: `unreadable: ${String(error)}` };
  }
};

type Observe = (checkpoint: string, value: unknown) => void;

/**
 * Whether plain MSW passes a client's cancel on to the handler's stream: MSW 3
 * does, MSW 2 does not. Learnt from the first plain exchange that cancels, so
 * the runs after it do not wait for a cancel that cannot come.
 */
let plainPassesCancelOn: boolean | undefined;

const run = async (
  handler: unknown,
  plan: History,
  side: Side,
  observe: Observe,
  prefix: string
): Promise<void> => {
  const shape: Shape = SHAPES[plan.shape];
  const config = inForce(plan);
  const keptFromClient =
    prefix === "dev" && config.on && config.error === null && givesNewBody(config);
  const patience = (): number => {
    if (keptFromClient) {
      return KEPT_STREAM_WAIT_MS;
    }
    return plainPassesCancelOn === false ? NO_CANCEL_WAIT_MS : CANCEL_WAIT_MS;
  };
  const server = setupServer(handler as never, NEXT_HANDLER);
  server.listen();
  try {
    for (let index = 0; index < plan.requests; index += 1) {
      if (prefix === "dev") {
        useMockStore.getState().setCapturedResponse(OPERATION, answeringVariantId(), {
          headers: NO_HEADERS,
          json: NOTHING_NEW,
          status: NO_STATUS,
        });
      }
      // biome-ignore lint/performance/noAwaitInLoops: the requests are a sequence
      const answer = await exchange(shape, side, patience());
      if (prefix === "plain" && answer.cancelled !== undefined) {
        plainPassesCancelOn ??= answer.cancelled;
      }
      observe(`${prefix}:${index}`, answer);
      if (prefix === "dev") {
        observe(`editor:${index}`, await editorAfterRequest());
        observe(`own-status:${index}`, statusTold());
        observe(`own-headers:${index}`, headersTold());
        observe(`live:${index}`, useMockStore.getState().seenOperations.has(OPERATION));
      }
    }
  } finally {
    server.close();
  }
  observe(`${prefix}:calls`, side.calls);
};

const unregister = (): void => {
  for (const descriptor of mockRegistry.getAll()) {
    mockRegistry.unregister(descriptor.operationName);
  }
};

const newSide = (): Side => ({ calls: 0, streams: [] });

/** The variant id the store records for an override. */
const writtenForId = (
  writtenFor: History["writtenFor"],
  answering: string | undefined
): string | undefined => {
  if (writtenFor === "another") {
    return "a-variant-since-renamed";
  }
  return writtenFor === "this" ? answering : undefined;
};

/** Long enough to be a delay, short enough not to slow a run where one is left behind. */
const DELAY_MS = 20;

/**
 * Calls `save` once the first request is taken and its delayed answer waits.
 * The handler marks the request as seen, reads the configuration and starts
 * the delay in one go, so the turn after the mark is inside the wait.
 */
const whileTheAnswerWaits = (save: () => void): (() => void) => {
  const stop = useMockStore.subscribe((state) => {
    if (state.seenOperations.has(OPERATION)) {
      stop();
      queueMicrotask(save);
    }
  });
  return stop;
};

/** The labels of the marks the panel's list shows on the mock. */
const marksOf = (descriptor: MockOperationDescriptor): string[] => {
  const config = useMockStore.getState().operations[OPERATION];
  if (config === undefined) {
    return [];
  }
  const variant = resolveActiveVariant(descriptor, config.activeVariantId);
  return getOverrideMarks(config, variant).map((mark) => mark.label);
};

/** Registers the mock, configures it, and sends the requests; resolves to what it threw. */
const throughDevtools = async (
  shape: Shape,
  plan: History,
  observe: Observe
): Promise<string | null> => {
  try {
    const side = newSide();
    const unselected = newSide();
    const handler = shape.make(side);
    const variants = plan.selected === "second" ? [shape.make(unselected), handler] : [handler];
    if (shape.graphql) {
      registerGraphqlMocks({ operationName: OPERATION, variants: variants as never });
    } else {
      registerRestMocks({ operationName: OPERATION, variants: variants as never });
    }
    const store = useMockStore.getState();
    const descriptor = mockRegistry.get(OPERATION);
    const answering = descriptor?.variants.at(-1)?.id;
    if (plan.selected === "second" && answering !== undefined) {
      // Selecting a variant clears the overrides, so it comes first.
      store.setActiveVariant(OPERATION, answering);
    }
    const save = (): void => {
      store.setEnabled(OPERATION, plan.on);
      store.setStatusCode(OPERATION, plan.status, writtenForId(plan.statusWrittenFor, answering));
      store.setCustomHeaders(
        OPERATION,
        plan.headers,
        writtenForId(plan.headersWrittenFor, answering)
      );
      store.setCustomJsonOverride(OPERATION, plan.json, writtenForId(plan.writtenFor, answering));
      store.setErrorOverride(OPERATION, plan.error);
      if (plan.delayed) {
        store.setDelay(OPERATION, DELAY_MS);
      }
      if (plan.reset) {
        store.resetOverrides(OPERATION);
      }
      if (descriptor) {
        if (plan.reset) {
          observe("reset:marks", marksOf(descriptor));
        }
        // With no error forced, a status override is the first thing the list marks.
        observe("panel:status-mark", marksOf(descriptor)[0] ?? null);
      }
    };
    if (plan.late) {
      store.setEnabled(OPERATION, true);
      store.setDelay(OPERATION, DELAY_MS);
    } else {
      save();
    }
    if (descriptor) {
      // What registering itself gives the editor is not a request's doing.
      await turns(() => false);
      store.clearSeenOperations();
      for (const id of otherVariantIds()) {
        store.setCapturedResponse(OPERATION, id, { json: ANOTHER_GAVE });
      }
      const stop = plan.late ? whileTheAnswerWaits(save) : undefined;
      try {
        await run(createDynamicHandler(descriptor), plan, side, observe, "dev");
      } finally {
        stop?.();
      }
      observe(
        "editor:others",
        otherVariantIds().map((id) => heldFor(id) ?? null)
      );
    }
    observe("dev:unselected-calls", unselected.calls);
    return null;
  } catch (error) {
    return String(error);
  }
};

const driver = async (plan: History, observe: Observe): Promise<void> => {
  const shape: Shape = SHAPES[plan.shape];
  // MSW logs a thrown resolver error; that is the handler's doing.
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  unregister();
  // Every history starts from the same store: nothing saved, nothing captured.
  useMockStore.setState({ capturedResponseData: new Map(), operations: {} });
  try {
    const plainSide = newSide();
    await run(shape.make(plainSide), plan, plainSide, observe, "plain");
    observe("dev:threw", await throughDevtools(shape, plan, observe));
  } finally {
    unregister();
    error.mockRestore();
    warn.mockRestore();
  }
};

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

const UNCHANGED = "no override, no change";
const NAMED = "an override changes only what it names";
const MARKED = "a request marks its operation LIVE";

const unselectedVerdict = (law: string, trace: readonly Observation[]): Verdict | undefined =>
  differs(
    "dev:unselected-calls",
    law,
    valueAt(trace, "dev:unselected-calls"),
    0,
    "a variant that is not selected was asked for the answer"
  );

const checkMarked = (plan: History, trace: readonly Observation[]): Verdict =>
  firstVerdict(
    Array.from({ length: plan.requests }, (_, index) =>
      differs(
        `live:${index}`,
        MARKED,
        valueAt(trace, `live:${index}`),
        true,
        "MSW handed the operation's handler a request and the operation is not LIVE"
      )
    )
  );
const ERRORED = "an error override replaces the answer";
const EDITOR = "the editor is given the handler's JSON";
const OFF = "a switched-off mock leaves the request to the network";

/** Registering a mock, building its handler and sending a request never throw. */
const builtVerdict = (law: string, trace: readonly Observation[]): Verdict | undefined =>
  differs(
    "dev:threw",
    law,
    valueAt(trace, "dev:threw"),
    null,
    "registering the mock or building its handler threw"
  );

const firstVerdict = (verdicts: (Verdict | undefined)[]): Verdict =>
  verdicts.find((verdict) => verdict !== undefined) ?? pass;

const withoutLength = (headers: [string, string][] | undefined): [string, string][] | undefined =>
  headers?.filter(([key]) => key !== "content-length");

/** The observed answer, cut down to the fields the expectation judges. */
const judged = (observed: Answer, expected: Expectation): Answer => {
  const cut: Answer = { outcome: observed.outcome };
  for (const key of Object.keys(expected.answer) as (keyof Answer)[]) {
    if (key !== "outcome" && observed[key] !== undefined) {
      Object.assign(cut, { [key]: observed[key] });
    }
  }
  return expected.newBody ? { ...cut, headers: withoutLength(cut.headers) } : cut;
};

const owed = (expected: Expectation): Answer =>
  expected.newBody
    ? { ...expected.answer, headers: withoutLength(expected.answer.headers) }
    : expected.answer;

/** Once the body is new, a `content-length` that is sent must be its length. */
const lengthOf = (observed: Answer): number | null => {
  const length = observed.headers?.find(([key]) => key === "content-length")?.[1];
  return length === undefined ? null : Number(length);
};

/** The byte length of the body the driver reported, see `reportedBody`. */
const reportedLength = (plan: History, observed: Answer): number =>
  (SHAPES[plan.shape] as Shape).cancels
    ? Number(observed.body ?? 0)
    : (observed.body?.length ?? 0) / 2;

const answerVerdicts = (
  law: string,
  message: string,
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): (Verdict | undefined)[] => [
  builtVerdict(law, trace),
  ...expected.flatMap((expectation, index) => {
    if (expectation.unjudged) {
      return [];
    }
    const observed = (valueAt(trace, `dev:${index}`) ?? { outcome: "missing" }) as Answer;
    const length = lengthOf(observed);
    return [
      differs(`dev:${index}`, law, judged(observed, expectation), owed(expectation), message),
      expectation.newBody && length !== null && plan.shape !== "head"
        ? differs(
            `dev:${index}`,
            law,
            length,
            reportedLength(plan, observed),
            "the body was replaced and content-length is not the new body's length"
          )
        : undefined,
    ];
  }),
];

const checkUnchanged = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  plan.on && plan.error === null && !hasOverride(plan)
    ? firstVerdict([
        ...answerVerdicts(
          UNCHANGED,
          "nothing is set in the panel and the answer is not the one plain MSW gives",
          plan,
          trace,
          expected
        ),
        unselectedVerdict(UNCHANGED, trace),
      ])
    : pass;

/** The mark the list owes a status override: its number, and a question mark when it is not served. */
const statusMarkOwed = (plan: History): string | null => {
  const status = statusOf(inForce(plan));
  if (status === null) {
    return null;
  }
  return validStatus(status) === null ? `${status}?` : String(status);
};

const statusMarkVerdict = (plan: History, trace: readonly Observation[]): Verdict | undefined => {
  const mark = statusMarkOwed(plan);
  return mark === null
    ? undefined
    : differs(
        "panel:status-mark",
        NAMED,
        valueAt(trace, "panel:status-mark"),
        mark,
        "the list does not say whether the status override is served"
      );
};

const checkNamed = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  plan.on && plan.error === null && hasOverride(plan)
    ? firstVerdict([
        statusMarkVerdict(plan, trace),
        ...answerVerdicts(
          NAMED,
          "the answer is not plain MSW's answer with exactly the overrides applied",
          plan,
          trace,
          expected
        ),
        unselectedVerdict(NAMED, trace),
      ])
    : pass;

const checkErrored = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  plan.error === null || !plan.on
    ? pass
    : firstVerdict([
        ...answerVerdicts(
          ERRORED,
          "the error override did not replace the answer",
          plan,
          trace,
          expected
        ),
        differs(
          "dev:calls",
          ERRORED,
          valueAt(trace, "dev:calls"),
          0,
          "an error override is set and the handler's resolver was called"
        ),
      ]);

const checkOff = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  plan.on
    ? pass
    : firstVerdict([
        ...answerVerdicts(
          OFF,
          "the mock is switched off and its request did not go where plain MSW sends a passthrough",
          plan,
          trace,
          expected
        ),
        differs(
          "dev:calls",
          OFF,
          valueAt(trace, "dev:calls"),
          0,
          "the mock is switched off and the handler's resolver was called"
        ),
      ]);

const LATE = "what is saved while an answer waits applies to it";

const checkLate = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  plan.late
    ? firstVerdict([
        ...answerVerdicts(
          LATE,
          "the configuration was saved while the delayed answer waited, and the answer is not the one the mock gives with it",
          plan,
          trace,
          expected
        ),
        plan.on && plan.error === null
          ? undefined
          : differs(
              "dev:calls",
              LATE,
              valueAt(trace, "dev:calls"),
              0,
              "the mock was switched off or an error was forced while the answer waited, and the handler's resolver was called"
            ),
      ])
    : pass;

const RESET = "Reset all puts a mock back";

const checkReset = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  plan.reset
    ? firstVerdict([
        ...answerVerdicts(
          RESET,
          "Reset all was pressed and the answer is not the one the mock gives with nothing set",
          plan,
          trace,
          expected
        ),
        unselectedVerdict(RESET, trace),
        differs(
          "reset:marks",
          RESET,
          valueAt(trace, "reset:marks"),
          [],
          "Reset all was pressed and the list still marks the mock as changed"
        ),
      ])
    : pass;

const checkEditor = (
  plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  firstVerdict([
    builtVerdict(EDITOR, trace),
    ...expected.flatMap((expectation, index) => [
      expectation.unjudged
        ? undefined
        : differs(
            `editor:${index}`,
            EDITOR,
            valueAt(trace, `editor:${index}`) ?? null,
            expectation.editor,
            "the editor was not given the JSON the handler answered with, and nothing else"
          ),
      expectation.unjudged
        ? undefined
        : differs(
            `own-status:${index}`,
            EDITOR,
            valueAt(trace, `own-status:${index}`) ?? null,
            expectation.ownStatus,
            "the panel was not told the status the handler answered with, and no other"
          ),
      expectation.unjudged
        ? undefined
        : differs(
            `own-headers:${index}`,
            EDITOR,
            valueAt(trace, `own-headers:${index}`) ?? null,
            expectation.ownHeaders,
            "the panel was not told the headers the handler answered with, and no others"
          ),
      (SHAPES[plan.shape] as Shape).cancels && expectation.newBody
        ? differs(
            `dev:${index}`,
            EDITOR,
            (valueAt(trace, `dev:${index}`) as Answer | undefined)?.cancelled,
            true,
            "a stream kept from the client was read past the editor's limit"
          )
        : undefined,
    ]),
    differs(
      "editor:others",
      EDITOR,
      valueAt(trace, "editor:others"),
      plan.selected === "second" ? [ANOTHER_GAVE] : [],
      "a request changed what the editor holds for a variant that did not answer"
    ),
  ]);

// ---------------------------------------------------------------------------
// Constructed and fixed histories
// ---------------------------------------------------------------------------

const UNSET = {
  delayed: false,
  error: null,
  headers: null,
  headersWrittenFor: null,
  json: null,
  late: false,
  on: true,
  reset: false,
  selected: "only",
  status: null,
  statusWrittenFor: null,
  writtenFor: null,
} as const;

const one = (shape: ShapeName, overrides: Partial<History> = {}): History => ({
  ...UNSET,
  requests: 1,
  shape,
  ...overrides,
});

const histories = {
  arbitrary: historyArbitrary,
  constructed: [
    {
      build: (): History => one("json"),
      enters: [PLAIN_RESPONSE],
      name: "a JSON response, nothing set",
    },
    {
      build: (): History => one("json", { json: '{"a":2}', writtenFor: "another" }),
      enters: [FOR_ANOTHER],
      name: "a JSON override written for a variant that is gone",
    },
    {
      build: (): History => one("json", { status: 404, statusWrittenFor: "another" }),
      enters: [STATUS_FOR_ANOTHER],
      name: "a status override written for a variant that is gone",
    },
    {
      build: (): History => one("json", { headers: '{"x-a":"9"}', headersWrittenFor: "another" }),
      enters: [HEADERS_FOR_ANOTHER],
      name: "a header override written for a variant that is gone",
    },
    {
      build: (): History =>
        one("json", { json: '{"a":2}', selected: "second", writtenFor: "this" }),
      enters: [SECOND_SELECTED],
      name: "the second of two variants, with a JSON override written for it",
    },
    {
      build: (generated: History): History =>
        one(generated.requests > 1 ? "next-handler" : "network-error"),
      enters: [PLAIN_OTHER],
      name: "no response of its own, nothing set",
    },
    {
      build: (): History => one("json-as-written", { status: 404 }),
      enters: [STATUS_ONLY],
      name: "a status override on JSON written by hand",
    },
    {
      build: (): History => one("gzip", { headers: '{"x-a":"9"}' }),
      enters: [HEADERS_ONLY],
      name: "a header override on a gzipped body",
    },
    {
      build: (): History => one("json", { status: 204 }),
      enters: [EMPTYING_STATUS],
      name: "a 204 override on a JSON response",
    },
    {
      build: (): History => one("json", { headers: '{"bad name":"1","x-ok":"2"}' }),
      enters: [INVALID_HEADER],
      name: "a header override with a name the platform refuses",
    },
    {
      build: (): History => one("json", { json: '{"a":2}' }),
      enters: [JSON_ON_JSON],
      name: "a JSON override on a JSON response",
    },
    {
      build: (): History => one("text", { json: '{"a":2}' }),
      enters: [JSON_ON_OTHER],
      name: "a JSON override on a text response",
    },
    {
      build: (): History => one("json", { headers: "not json" }),
      enters: [IGNORED],
      name: "a header override that is not JSON",
    },
    {
      build: (): History => one("json", { status: 600 }),
      enters: [IGNORED],
      name: "a status override above 599",
    },
    {
      build: (): History => one("json", { headers: '{"content-length":"1","x-ok":"2"}' }),
      enters: [LENGTH_TYPED],
      name: "a header override that sets content-length",
    },
    {
      build: (): History =>
        one("text", { headers: '{"x-new":"1","content-type":"text/csv"}', json: '{"a":2}' }),
      enters: [TYPE_NEXT_TO_JSON],
      name: "a header override that sets content-type next to a JSON override",
    },
    {
      build: (): History => one("network-error", { status: 201 }),
      enters: [OVERRIDE_ON_ERROR],
      name: "a status override on a network error",
    },
    {
      build: (): History => one("cookies", { status: 201 }),
      enters: [COOKIES_KEPT],
      name: "a status override on two cookies",
    },
    {
      build: (): History => one("json-stream"),
      enters: [STREAM_CANCELLED],
      name: "a JSON stream the client cancels",
    },
    {
      build: (): History => one("generator", { requests: 3 }),
      enters: [GENERATOR_AGAIN],
      name: "a generator handler asked three times",
    },
    {
      build: (): History => one("json", { error: 500 }),
      enters: [ERROR_STATUS],
      name: "a 500 error override",
    },
    {
      build: (): History => one("json", { error: "networkError" }),
      enters: [ERROR_NETWORK],
      name: "the network error override",
    },
    {
      build: (): History => one("json", { on: false }),
      enters: [OFF_PLAIN],
      name: "a switched-off mock",
    },
    {
      build: (): History => one("json", { error: 500, on: false, status: 201 }),
      enters: [OFF_WITH_OVERRIDE],
      name: "a switched-off mock with overrides set",
    },
    {
      build: (): History => one("once", { requests: 2 }),
      enters: [ONCE_AGAIN],
      name: "a handler that answers once, asked twice",
    },
    {
      build: (): History => one("problem-json", { status: 204 }),
      enters: [KEPT_FROM_CLIENT],
      name: "a 204 override keeps a JSON body from the client",
    },
    {
      build: (): History => one("json-at-the-limit"),
      enters: [AT_LIMIT],
      name: "a JSON body of exactly the editor's limit",
    },
    {
      build: (): History => one("json-over-the-limit"),
      enters: [OVER_LIMIT],
      name: "a JSON body one byte over the editor's limit",
    },
    {
      build: (): History => one("json-stream", { json: '{"a":2}' }),
      enters: [KEPT_STREAM],
      name: "a JSON override on a stream longer than the limit",
    },
  ],
  // Each fixed history is one defect the probes found.
  fixed: [
    { history: one("generator", { requests: 3 }), name: "a generator resolver" },
    {
      history: one("next-handler"),
      name: "a resolver that leaves the request to the next handler",
    },
    {
      history: one("cookies", { headers: '{"x-a":"9"}' }),
      name: "two cookies under a header override",
    },
    {
      history: one("json", { headers: '{"x-line":"a\\nb","x-ok":"2"}' }),
      name: "a header override with a line break in a value",
    },
    {
      history: one("network-error", { json: '{"a":2}' }),
      name: "a JSON override on a network error",
    },
    {
      history: one("json-as-written", { headers: '{"x-a":"9"}' }),
      name: "a header override rewrites a JSON body's bytes",
    },
    {
      history: one("head", { status: 201 }),
      name: "a status override drops a HEAD content-length",
    },
    {
      history: one("stream", { json: '{"a":2}' }),
      name: "a JSON override keeps a text content type",
    },
    {
      history: one("status-text", { headers: '{"x-a":"9"}' }),
      name: "a header override drops the status text",
    },
    { history: one("json-stream"), name: "a JSON stream keeps being read after a cancel" },
    {
      history: one("passthrough", { status: 201 }),
      name: "a status override answers a passthrough itself",
    },
    {
      history: one("throws", { error: 401 }),
      name: "an error override on a handler that throws",
    },
    { history: one("problem-json", { status: 200 }), name: "the lowest status override" },
    { history: one("json", { status: 599 }), name: "the highest status override" },
    {
      history: one("json-at-the-limit", { json: '{"a":2}' }),
      name: "a body at the limit that an override keeps from the client",
    },
    {
      history: one("json-over-the-limit", { status: 204 }),
      name: "a body over the limit that an override keeps from the client",
    },
    { history: one("untyped", { json: '{"a":2}' }), name: "a JSON override on untyped bytes" },
    { history: one("graphql-once", { requests: 2 }), name: "a GraphQL handler that answers once" },
    {
      history: one("once", { on: false, requests: 2 }),
      name: "a switched-off handler that answers once",
    },
    { history: one("async-generator", { requests: 3 }), name: "an async generator resolver" },
    { history: one("empty-generator"), name: "a generator resolver that yields nothing" },
    { history: one("status-text"), name: "a JSON answer with a status text of its own" },
    { history: one("json", { error: 401 }), name: "the 401 error override" },
    { history: one("json", { error: 404 }), name: "the 404 error override" },
    { history: one("json", { error: 429 }), name: "the 429 error override" },
    {
      history: one("problem-json", { status: 200.5 }),
      name: "a status override that is not a whole number",
    },
    {
      history: one("problem-json", { json: '{"a":2}' }),
      name: "a JSON override keeps a JSON type that is not application/json",
    },
    {
      history: one("json-as-text", { status: 204 }),
      name: "a body that reads like JSON, described as text, kept from the client",
    },
    { history: one("json-malformed"), name: "a body described as JSON that does not parse" },
    {
      history: one("empty-204", { json: '{"a":2}' }),
      name: "a JSON override on an answer that cannot carry a body",
    },
    { history: one("json", { status: 205 }), name: "a 205 status override empties the body" },
    {
      history: one("json", { json: "{bad", status: 404 }),
      name: "a JSON override that does not parse, next to a status override",
    },
    {
      history: one("text", { json: '{"a":2}', status: 201, writtenFor: "another" }),
      name: "a JSON override written for a variant that is gone, next to a status override",
    },
    {
      history: one("text", { json: '{"a":2}', writtenFor: "this" }),
      name: "a JSON override written for the variant that answers",
    },
    {
      history: one("text", {
        headers: '{"x-a":"9"}',
        headersWrittenFor: "this",
        selected: "second",
        status: 404,
        statusWrittenFor: "this",
      }),
      name: "the second of two variants, with a status and a header override written for it",
    },
  ],
  fixedSeeds: [20_261_213],
  runs: 60,
  states: [
    PLAIN_RESPONSE,
    PLAIN_OTHER,
    STATUS_ONLY,
    HEADERS_ONLY,
    EMPTYING_STATUS,
    INVALID_HEADER,
    JSON_ON_JSON,
    JSON_ON_OTHER,
    IGNORED,
    OVERRIDE_ON_ERROR,
    COOKIES_KEPT,
    STREAM_CANCELLED,
    GENERATOR_AGAIN,
    ERROR_STATUS,
    ERROR_NETWORK,
    OFF_PLAIN,
    OFF_WITH_OVERRIDE,
    ONCE_AGAIN,
    KEPT_FROM_CLIENT,
    AT_LIMIT,
    OVER_LIMIT,
    KEPT_STREAM,
    FOR_ANOTHER,
    STATUS_FOR_ANOTHER,
    HEADERS_FOR_ANOTHER,
    SECOND_SELECTED,
    LENGTH_TYPED,
    TYPE_NEXT_TO_JSON,
  ],
};

const lateHistories = {
  arbitrary: lateArbitrary,
  constructed: [
    {
      build: (): History => one("json", { late: true, status: 404 }),
      enters: [LATE_OVERRIDE],
      name: "a status override saved while a delayed answer waits",
    },
    {
      build: (): History => one("json", { error: 500, late: true }),
      enters: [LATE_ERROR],
      name: "a 500 error override saved while a delayed answer waits",
    },
    {
      build: (): History => one("json", { late: true, on: false }),
      enters: [LATE_OFF],
      name: "a mock switched off while a delayed answer waits",
    },
  ],
  fixed: [
    {
      history: one("text", { headers: '{"x-a":"9"}', json: '{"a":2}', late: true, requests: 2 }),
      name: "a header and a JSON override saved while the first of two answers waits",
    },
    {
      history: one("json", { error: "networkError", late: true }),
      name: "the network error override saved while a delayed answer waits",
    },
    {
      history: one("stream", { late: true, status: 204 }),
      name: "a 204 saved while a delayed stream waits",
    },
  ],
  fixedSeeds: [20_261_213],
  runs: 60,
  states: [LATE_OVERRIDE, LATE_ERROR, LATE_OFF],
};

const resetHistories = {
  arbitrary: resetArbitrary,
  constructed: [
    {
      build: (): History =>
        one("json", { headers: '{"x-a":"9"}', json: '{"a":2}', reset: true, status: 404 }),
      enters: [RESET_OVERRIDES],
      name: "Reset all after a status, header and JSON override",
    },
    {
      build: (): History => one("json", { error: 500, reset: true }),
      enters: [RESET_ERROR],
      name: "Reset all after a 500 error override",
    },
    {
      build: (): History => one("text", { delayed: true, reset: true }),
      enters: [RESET_DELAY],
      name: "Reset all after a delay",
    },
    {
      build: (): History => one("json", { on: false, reset: true, status: 404 }),
      enters: [RESET_OFF],
      name: "Reset all on a switched-off mock",
    },
    {
      build: (): History =>
        one("json", { json: '{"a":2}', reset: true, selected: "second", writtenFor: "this" }),
      enters: [RESET_SECOND],
      name: "Reset all on the second of two variants",
    },
    {
      build: (): History => one("json", { reset: true }),
      enters: [RESET_NOTHING],
      name: "Reset all with nothing set",
    },
  ],
  fixed: [
    {
      history: one("stream", { delayed: true, error: "networkError", reset: true, status: 204 }),
      name: "Reset all after a network error override, a 204 and a delay on a stream",
    },
    {
      history: one("json", { json: '{"a":2}', reset: true, writtenFor: "another" }),
      name: "Reset all after a JSON override written for a variant that is gone",
    },
    {
      history: one("network-error", { reset: true, status: 404 }),
      name: "Reset all on a handler that gives no response of its own",
    },
    {
      history: one("json", { json: "{bad", requests: 2, reset: true }),
      name: "Reset all after a JSON override that does not parse, asked twice",
    },
  ],
  fixedSeeds: [20_261_213],
  runs: 60,
  states: [RESET_OVERRIDES, RESET_ERROR, RESET_DELAY, RESET_OFF, RESET_SECOND, RESET_NOTHING],
};

/** Rewrites one field of an observed answer, or returns undefined when it is absent. */
const rewrite = (
  trace: readonly Observation[],
  checkpoint: string,
  change: (answer: Answer) => Answer
): Observation[] | undefined =>
  trace.some((observation) => observation.checkpoint === checkpoint)
    ? trace.map((observation) =>
        observation.checkpoint === checkpoint
          ? { checkpoint, value: change(observation.value as Answer) }
          : observation
      )
    : undefined;

const replaceAt = (
  trace: readonly Observation[],
  checkpoint: string,
  value: unknown
): Observation[] | undefined =>
  trace.some((observation) => observation.checkpoint === checkpoint)
    ? trace.map((observation) =>
        observation.checkpoint === checkpoint ? { checkpoint, value } : observation
      )
    : undefined;

// ---------------------------------------------------------------------------
// The laws
// ---------------------------------------------------------------------------

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, body: "7b7d" })),
      history: { constructed: "a JSON response, nothing set" },
      law: UNCHANGED,
      name: "a body that is not the handler's",
    },
    {
      // Plain MSW 3 passes the client's cancel on to the handler; MSW 2 does not.
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({ ...answer, cancelled: !answer.cancelled })),
      history: { constructed: "a JSON stream the client cancels" },
      law: UNCHANGED,
      name: "a stream whose cancellation is not plain MSW's",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:1", () => ({ outcome: "response", status: 500 })),
      history: { constructed: "a generator handler asked three times" },
      law: UNCHANGED,
      name: "a generator handler that answers with an error",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, status: 404 })),
      history: { constructed: "a status override written for a variant that is gone" },
      law: UNCHANGED,
      name: "a status written for a variant that is gone, still served",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({
          ...answer,
          headers: sortHeaders([...(answer.headers ?? []), ["x-a", "9"]]),
        })),
      history: { constructed: "a header override written for a variant that is gone" },
      law: UNCHANGED,
      name: "headers written for a variant that is gone, still served",
    },
  ],
  check: checkUnchanged,
  driver,
  histories,
  id: "response-no-override-no-change",
  law: {
    authority:
      'README: "Register your existing MSW handlers, then toggle, customize, and inspect them from a visual panel -- no changes to your handler code required." README, Features: "Only JSON responses are read for the editor; streams and other non-JSON responses pass through untouched".',
    limits:
      "Handlers come from the fixed shapes in SHAPES. One variant, or the second of two of the same shape; which id a variant gets is the variant-id oracle's. Delays are not judged. A thrown error's body is not compared, only its status. Nothing is owed for a generator resolver that plain MSW of the installed version does not run (an async generator, or one that yields nothing, on MSW 2.0).",
    statement:
      "For every handler and every sequence of requests, a switched-on mock with no override set answers each request as plain MSW answers it with the handler of the selected variant: the same outcome, status, status text, headers and body bytes, with the handler's stream cancelled exactly when plain MSW cancels it after the client cancels its read, and no other variant is asked.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({
          ...answer,
          body: hex(text('{"1":"a","2":"b","id":12345678901234567000,"price":1.1,"b":[1,2]}')),
        })),
      history: { constructed: "a status override on JSON written by hand" },
      law: NAMED,
      name: "a status override that rewrites the body",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({
          ...answer,
          headers: answer.headers?.filter(
            ([key, value]) => !(key === "set-cookie" && value === "a=1")
          ),
        })),
      history: { constructed: "a status override on two cookies" },
      law: NAMED,
      name: "a status override that drops a cookie",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", () => ({ outcome: "response", status: 201 })),
      history: { constructed: "a status override on a network error" },
      law: NAMED,
      name: "a network error turned into a response",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", () => ({ outcome: "response", status: 500 })),
      history: { constructed: "a header override with a name the platform refuses" },
      law: NAMED,
      name: "a refused header name that turns the answer into a 500",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({
          ...answer,
          headers: sortHeaders([
            ...(answer.headers ?? []).filter(([key]) => key !== "content-type"),
            ["content-type", "text/plain"],
          ]),
        })),
      history: { constructed: "a JSON override on a text response" },
      law: NAMED,
      name: "a JSON body described as text",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({
          ...answer,
          headers: sortHeaders([
            ...(answer.headers ?? []).filter(([key]) => key !== "content-length"),
            ["content-length", "999"],
          ]),
        })),
      history: { constructed: "a header override that sets content-length" },
      law: NAMED,
      name: "a typed content-length that reaches the client",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", (answer) => ({
          ...answer,
          headers: sortHeaders([
            ...(answer.headers ?? []).filter(([key]) => key !== "content-type"),
            ["content-type", "application/json"],
          ]),
        })),
      history: { constructed: "a header override that sets content-type next to a JSON override" },
      law: NAMED,
      name: "a JSON override that takes the content type from a header override",
    },
    {
      corrupt: (trace) => replaceAt(trace, "panel:status-mark", "600"),
      history: { constructed: "a status override above 599" },
      law: NAMED,
      name: "a status that is not served, marked in the list as set",
    },
    {
      corrupt: (trace) => replaceAt(trace, "panel:status-mark", "204?"),
      history: { constructed: "a 204 override on a JSON response" },
      law: NAMED,
      name: "a status that is served, marked in the list as not served",
    },
  ],
  check: checkNamed,
  driver,
  histories,
  id: "response-override-changes-only-what-it-names",
  law: {
    authority:
      'README, Features: "Edit JSON response bodies, status codes, headers, and delays in real time. Header overrides are merged into the handler\'s own headers. Only JSON responses are read for the editor; streams and other non-JSON responses pass through untouched". Project decision, 2026-12-12: a JSON override is dropped when the variant it was written for is gone. README, Multiple variants with labels: "An override of the status, the headers or the body belongs to the variant it was written for". README, Features: "A `content-type` set there is kept next to a JSON override, and a `content-length` is ignored, so the length always matches the body". Project decision, 2026-12-14: a header override\'s content-type wins over a JSON override\'s, and a content-length in a header override is ignored. Project decision, 2026-12-16: the list marks a status override that is not served with a question mark.',
    limits:
      "Overrides come from fixed lists. One variant, or the second of two of the same shape. The status text is not judged once the status is overridden. A header cannot be removed by an override. Delays are not judged. The new body of an answer to a HEAD request is not judged: the platform drops it and MSW 2.0 delivers it.",
    statement:
      "For every handler, configuration and request, the answer of a switched-on mock is plain MSW's answer with the status replaced by a status override from 200 to 599, each header of a valid header override set to its value, except content-length, which a header override never sets, and the body replaced by a valid JSON override and described as JSON, or as the content-type a header override names; a status, header or JSON override written for another variant than the one that answers changes nothing; a replaced or emptied body loses the headers that described the old one (content-encoding, content-length, transfer-encoding); a status of 204, 205 or 304 empties the body; an override that is not valid changes nothing, and the list marks a status override with its number when it is served and with its number and a question mark when it is not; and a network error, a passthrough, a thrown error and a request left to the next handler are answered as plain MSW answers them.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, status: 200 })),
      history: { constructed: "a 500 error override" },
      law: ERRORED,
      name: "an error override that keeps the handler's status",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", () => ({ outcome: "response", status: 200 })),
      history: { constructed: "the network error override" },
      law: ERRORED,
      name: "a network error override that answers",
    },
    {
      corrupt: (trace) =>
        trace.map((observation) =>
          observation.checkpoint === "dev:calls"
            ? { checkpoint: "dev:calls", value: 1 }
            : observation
        ),
      history: { constructed: "a 500 error override" },
      law: ERRORED,
      name: "an error override that still calls the resolver",
    },
  ],
  check: checkErrored,
  driver,
  histories,
  id: "response-error-override-replaces-the-answer",
  law: {
    authority:
      'OperationMockConfig.errorOverride JSDoc: "When set, the handler resolver is NOT called — a generic error is returned instead." ErrorOverride JSDoc: "a common HTTP error status or a network failure".',
    limits:
      "Only the status and the body of the error answer are judged, not its headers, and for a HEAD request only the status. The body has the same shape for REST and GraphQL operations.",
    statement:
      "For every handler and request, with an error override of 401, 404, 429 or 500 the answer has that status and the JSON body { error, status }, with networkError the request fails as a network error, and in both cases the handler's resolver is not called.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => replaceAt(trace, "editor:0", null),
      history: { constructed: "a JSON response, nothing set" },
      law: EDITOR,
      name: "an editor that is given nothing",
    },
    {
      corrupt: (trace) => replaceAt(trace, "editor:0", null),
      history: { constructed: "a 204 override keeps a JSON body from the client" },
      law: EDITOR,
      name: "a body kept from the client that the editor never sees",
    },
    {
      corrupt: (trace) => replaceAt(trace, "editor:0", "{}"),
      history: { constructed: "a JSON body one byte over the editor's limit" },
      law: EDITOR,
      name: "an editor that is given a body over the limit",
    },
    {
      corrupt: (trace) => replaceAt(trace, "editor:0", '"plain text"'),
      history: { constructed: "a JSON override on a text response" },
      law: EDITOR,
      name: "an editor that is given a body that is not JSON",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, cancelled: false })),
      history: { constructed: "a JSON override on a stream longer than the limit" },
      law: EDITOR,
      name: "a kept stream that is read to its end",
    },
    {
      corrupt: (trace) => replaceAt(trace, "own-status:0", 204),
      history: { constructed: "a 204 override keeps a JSON body from the client" },
      law: EDITOR,
      name: "a status field that shows the override as the handler's own status",
    },
    {
      corrupt: (trace) => replaceAt(trace, "own-headers:0", [["x-a", "9"]]),
      history: { constructed: "a header override on a gzipped body" },
      law: EDITOR,
      name: "a list of the mock's own headers that shows the override alone",
    },
    {
      corrupt: (trace) => replaceAt(trace, "own-status:0", null),
      history: { constructed: "a JSON response, nothing set" },
      law: EDITOR,
      name: "a status field that is told nothing",
    },
    {
      corrupt: (trace) => replaceAt(trace, "editor:others", ['{\n  "a": 1\n}']),
      history: { constructed: "the second of two variants, with a JSON override written for it" },
      law: EDITOR,
      name: "an answer that takes the place of what another variant gave the editor",
    },
  ],
  check: checkEditor,
  driver,
  histories,
  id: "response-editor-is-given-the-handlers-json",
  law: {
    authority:
      'README, Features: "Only JSON responses are read for the editor; streams and other non-JSON responses pass through untouched". The limit of 5 MB is not in the README; the code sets it. Project decision, 2026-12-16: the editor holds what each variant answered with apart from the others, and the status field and the list of headers from the mock show what the handler answered with.',
    limits:
      "What registering a mock gives the editor is not judged, only what a request gives it. The limit is driven at exactly 5 MB and at one byte more. A HEAD request is driven with a handler that has no body. Nothing is owed for a generator resolver that plain MSW of the installed version does not run.",
    statement:
      "For every handler, configuration and request of a switched-on mock, once the client has read the answer the editor holds the JSON value of the body the handler answered with, printed with two-space indentation, when that body is described as JSON, parses as JSON and is at most 5 MB long, whether or not an override kept the body from the client; the request gives the editor nothing when the body is anything else, when the client cancelled its read, when the handler gave no response of its own, or when an error override is set; a stream that an override keeps from the client is cancelled once more than 5 MB of it has been read; the panel is told the status and the headers the handler answered with, whatever status and header overrides are set, and neither when the handler gave no response of its own, when an error override is set or when the mock is switched off; and what the editor holds for a variant that did not answer stays as it was.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, status: 404 })),
      history: { constructed: "Reset all after a status, header and JSON override" },
      law: RESET,
      name: "a status override that outlives Reset all",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", () => ({ outcome: "response", status: 500 })),
      history: { constructed: "Reset all after a 500 error override" },
      law: RESET,
      name: "an error override that outlives Reset all",
    },
    {
      corrupt: (trace) => replaceAt(trace, "reset:marks", [`${DELAY_MS} ms`]),
      history: { constructed: "Reset all after a delay" },
      law: RESET,
      name: "a delay that outlives Reset all",
    },
    {
      corrupt: (trace) => replaceAt(trace, "dev:unselected-calls", 1),
      history: { constructed: "Reset all on the second of two variants" },
      law: RESET,
      name: "a Reset all that changes which variant answers",
    },
  ],
  check: checkReset,
  driver,
  histories: resetHistories,
  id: "response-reset-all-puts-a-mock-back",
  law: {
    authority:
      'README, Features: "The list marks each mock you have changed (status, delay, body, headers, forced error), and **Reset all** puts a mock back". Project decision, 2026-12-13: Reset all is held as a law of its own.',
    limits:
      "Reset all is the store's `resetOverrides` action; the button, and the event it sends to adapters, are not driven. The delay is one fixed length, and how long an answer takes is not judged: a delay left behind is seen as its mark. Handlers and overrides come from the same fixed lists as the other laws. A handler registered with `once` takes its first request only.",
    statement:
      "For every handler, every mix of a status, header, JSON and error override and a delay, and every sequence of requests: once Reset all is pressed, a switched-on mock answers each request as plain MSW answers it with the handler of the selected variant, a switched-off mock still leaves each request to the network, no other variant is asked, and the panel's list shows no mark on the mock.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", () => ({ body: "7b7d", outcome: "response", status: 200 })),
      history: { constructed: "a switched-off mock" },
      law: OFF,
      name: "a switched-off mock that still answers",
    },
    {
      corrupt: (trace) => replaceAt(trace, "dev:calls", 1),
      history: { constructed: "a switched-off mock with overrides set" },
      law: OFF,
      name: "a switched-off mock whose resolver runs",
    },
    {
      corrupt: (trace) => replaceAt(trace, "dev:threw", "TypeError: no handler"),
      history: { constructed: "a switched-off mock" },
      law: OFF,
      name: "a handler that cannot be built",
    },
  ],
  check: checkOff,
  driver,
  histories,
  id: "response-switched-off-mock-goes-to-the-network",
  law: {
    authority:
      'Docs site, Features, Toggle Mocks: "Disabled handlers pass requests straight through to the real network, so you can test real vs. mocked responses side by side". README, Features: "Enable or disable individual mock handlers on the fly".',
    limits:
      "The network is a port nothing listens on, so a request left to it fails; what a real server would answer is not driven. A handler registered with `once` takes its first request only, and the rest are held to plain MSW's answer.",
    statement:
      "For every handler, configuration and request, a mock that is switched off leaves each request its handler takes to the network, whatever overrides are set, and its resolver is not called.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => replaceAt(trace, "live:0", false),
      history: { constructed: "a switched-off mock" },
      law: MARKED,
      name: "a switched-off operation that is not marked",
    },
    {
      corrupt: (trace) => replaceAt(trace, "live:0", false),
      history: { constructed: "a 500 error override" },
      law: MARKED,
      name: "an operation with an error override that is not marked",
    },
    {
      corrupt: (trace) => replaceAt(trace, "live:0", false),
      history: { constructed: "a status override on a network error" },
      law: MARKED,
      name: "an operation whose resolver gives no response that is not marked",
    },
  ],
  check: checkMarked,
  driver,
  histories,
  id: "response-request-marks-the-operation-live",
  law: {
    authority:
      'README, Features: "See which operations have been intercepted by MSW on the current page"; "An operation is LIVE whether its mock is on or off". Project decision, 2026-12-11: only the operation whose handler takes the request is LIVE, a switched-off operation included. This is the first law of the LIVE tracking oracle, held here over every configuration and kind of resolver, which that oracle does not vary.',
    limits:
      "One operation on one page. Which of several operations is marked, a request no handler takes, page changes and stopping are the LIVE tracking oracle's. A handler registered with `once` is handed its first request only. A document navigation is not driven.",
    statement:
      "For every handler, configuration and sequence of requests, the operation is LIVE once MSW has handed its handler a request: whether the mock is switched on or off, whatever overrides are set, and whether its resolver answers, throws, gives a network error or leaves the request to the next handler.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, status: 200 })),
      history: { constructed: "a status override saved while a delayed answer waits" },
      law: LATE,
      name: "a status saved while the answer waited that is left out of it",
    },
    {
      corrupt: (trace) => rewrite(trace, "dev:0", (answer) => ({ ...answer, status: 200 })),
      history: { constructed: "a 500 error override saved while a delayed answer waits" },
      law: LATE,
      name: "an error forced while the answer waited that does not answer",
    },
    {
      corrupt: (trace) => replaceAt(trace, "dev:calls", 1),
      history: { constructed: "a 500 error override saved while a delayed answer waits" },
      law: LATE,
      name: "an error forced while the answer waited whose resolver still runs",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "dev:0", () => ({ body: "7b7d", outcome: "response", status: 200 })),
      history: { constructed: "a mock switched off while a delayed answer waits" },
      law: LATE,
      name: "a mock switched off while the answer waited that still answers",
    },
  ],
  check: checkLate,
  driver,
  histories: lateHistories,
  id: "response-saved-while-an-answer-waits-applies-to-it",
  law: {
    authority:
      'README, Features: "A change made while a delayed answer waits applies to that answer". Project decision, 2026-12-16: a delayed answer is given with what the panel holds once the delay is over.',
    limits:
      "The delay is a fixed 20 ms and how long the answer takes is not judged. Only the first request of a history is waiting when the configuration is saved; the rest find it saved. The variant is selected before the requests. A delay that is changed while an answer waits does not change that wait.",
    statement:
      "For every handler, configuration and sequence of requests, when a mock is on with a delay and the rest of its configuration is saved while the first request's delayed answer waits, each answer is the one the mock gives with the same configuration saved before the requests: a mock switched off leaves the request to the network, an error override replaces the answer, in both cases without the handler's resolver being called, and a status, header or JSON override is applied.",
  },
  model,
  owns: ["src/msw/create-handler.ts"],
  reached: reachedLate,
});
