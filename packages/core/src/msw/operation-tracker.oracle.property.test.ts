// @vitest-environment-options { "url": "http://localhost:39217/" }
/*
 * This oracle owns LIVE tracking: which operations `seenOperations` holds
 * after any sequence of requests, presses, page changes, stops and starts once
 * `startWorker()` has run, and that tracking leaves MSW's own choice of
 * handler alone. It owns `src/msw/operation-tracker.ts`.
 *
 * ```ts
 * registerRestMocks({ handler: http.get("/api/users", resolver), operationName: "Users" });
 * await startWorker();
 * await fetch("/api/users/");                     // → MSW answers with Users, so Users is LIVE
 * await fetch("http://localhost:4000/api/users"); // → MSW does not intercept, so nothing becomes LIVE
 * await fetch("/api/users");                      // → answered by Users, as it is without the devtools
 * history.pushState(null, "", "/other?tab=2");    // → the pathname changed with no press before it: the list is empty
 * history.pushState(null, "", "/other?tab=3");    // → only the query changed: the list is kept
 * link.dispatchEvent(new Event("pointerdown"));   // a press: what is requested next belongs to the move it starts
 * await fetch("/api/users");                      // → Users is LIVE (a route loader runs before the URL changes)
 * history.pushState(null, "", "/users");          // → the list is ["Users"]: the new page asked for it
 * history.pushState(null, "", "/users#/orders");  // → a hash router's route changed: a new page, the list is empty
 * await stopWorker();                             // → the list is empty, history.pushState is the browser's own again
 * ```
 *
 * Which handler answers `/api/users/` when the mock is registered as
 * `/api/users`? MSW answers it, on both majors. A tracker that matches URLs
 * with rules of its own says it does not, and it says the opposite for the
 * same path on another origin. Every such rule is a second copy of MSW's
 * matching, and MSW 2 and MSW 3 do not even agree with each other (MSW 2
 * ignores case in a path, MSW 3 does not).
 *
 * Four parts decide the result. The referee is plain MSW with the handlers as
 * the app registered them: the handler it picks for a request is the only
 * operation that request may mark. The LIVE list is the set the panel reads to
 * draw badges. The page is `location.pathname`, and with it the route a hash
 * router keeps in the hash (`#/users`, `#!/users`), because such an app has
 * one pathname for every page. The list belongs to one page. A hash that names
 * a place on the page (`#pricing`) is not a route, and the root route (`#/`)
 * is the page with no hash.
 * A press is a `pointerdown` or `keydown` on the page: the user starting
 * something. It counts even when the page stops the event from bubbling.
 *
 * The badge equals interception: for every set of registered REST and GraphQL
 * operations and every request, the request adds to the LIVE list exactly the
 * operation whose handler the referee picks, and adds nothing when the referee
 * picks none. README, Features: "See which operations have been intercepted by
 * MSW on the current page." A switched-off operation is still marked: the
 * badge shows which requests are happening, not which ones are mocked. When
 * this breaks, a badge claims a mock is in play while the request went to the
 * network, or a mocked request shows no badge.
 *
 * Tracking leaves mocking untouched: for every sequence of requests, each one
 * is answered by the handler the referee picks. README: "no changes to your
 * handler code required". A regex path is one object that the app, MSW and the
 * devtools share, so reading it with `test` moves its `lastIndex`: with a `g`
 * or `y` flag the next reader starts mid-string and the mock stops answering.
 *
 * A page change keeps only what the navigation requested: for every sequence
 * of requests, presses and navigations, a navigation that changes the page
 * leaves on the LIVE list exactly the operations requested since the user's
 * last press, when the app made the move itself (pushState or replaceState)
 * and no page change has used that press already. A back, a link to another
 * hash, or a move with no press before it, leaves the list empty. A navigation
 * that keeps the page leaves the list as it was. Why keep anything? A router with loaders asks for
 * the new page's data before it changes the URL, so a list emptied at the URL
 * change drops the badges of the very requests the new page made. When this
 * breaks, a page shows badges for requests it never made, or none for the
 * ones it did.
 *
 * Tracking never throws: for every request, with any method, body and URL,
 * no step throws, rejects unhandled, or turns the answer into an error.
 *
 * Stopping empties the LIVE list: for every sequence with stops and starts,
 * once `stopWorker()` resolves the list is empty and stays empty until the
 * worker has started again and a request is answered, `history.pushState` and
 * `history.replaceState` are the functions they were before `startWorker()`,
 * and no listener the devtools added to `window` is left. After the next
 * `startWorker()` the other laws hold again, and a press from before the stop
 * keeps nothing.
 *
 * The model reads the plan and the referee's answers, which the driver
 * records from a run that loads no devtools code. It never reads the LIVE
 * list. The driver then runs the same steps through `startWorker()`, with
 * MSW's Node server standing in for the browser worker (same handlers, same
 * resolution) and a final catch-all handler standing in for the network. It
 * counts the listeners on `window` by wrapping the two listener methods for
 * the length of a run. Each check compares one step with the step before it,
 * so a broken law is reported at the step that broke it and not at every
 * later one.
 *
 * Limits. Document navigations (`request.mode === "navigate"`) cannot be made
 * with `fetch`, so their exclusion from the list is not judged here. What a
 * switched-off operation's request receives is not judged: only that it is
 * marked. Only which handler answers is compared, not the response it builds.
 * The paths, regexes and request URLs come from the fixed vocabularies below,
 * not from arbitrary strings. The tracker cannot know which press started a
 * move, so any press before it counts; a click that arrives with no pointer or
 * key event is not a press. A request counts from the moment MSW hands it to
 * the handler, the only moment the devtools sees: one the app sent before a
 * press and MSW handed over after it counts as requested since that press.
 * The steps here run one after another, so that overlap is not driven.
 */
import type { Observation, Verdict } from "@tanstack/oracles";
import { differs, oracleProperty, pass, violation, withinTurns } from "@tanstack/oracles";
import fc from "fast-check";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { vi } from "vitest";
import { mockRegistry, registerGraphqlMocks, registerRestMocks } from "#/registry/registry";
import { useMockStore } from "#/store/store";
import { graphql } from "#/test-utils/graphql";
import { startWorker, stopWorker } from "./worker-manager";

/*
 * The browser worker cannot start in Node. This stand-in gives `startWorker()`
 * MSW's Node server, which resolves handlers the same way. Its last handler
 * plays the network, so a request that no devtools
 * handler takes gets a tagged answer and no socket is opened for it.
 */
vi.mock("msw/browser", async () => {
  const msw = await import("msw");
  const { setupServer: nodeServer } = await import("msw/node");
  type Handlers = Parameters<typeof nodeServer>;
  return {
    setupWorker: (...handlers: Handlers) => {
      const network = msw.http.all(
        "*",
        () => new Response(null, { headers: { "x-answered-by": "network" } })
      );
      const server = nodeServer(...handlers, network);
      return {
        events: server.events,
        listHandlers: () => server.listHandlers().filter((handler) => handler !== network),
        resetHandlers: (...next: Handlers) => server.resetHandlers(...next, network),
        start: () => {
          server.listen();
          return Promise.resolve();
        },
        stop: () => server.close(),
        use: (...next: Handlers) => server.use(...next),
      };
    },
  };
});

// ---------------------------------------------------------------------------
// Histories: a set of registered operations, then requests and navigations
// ---------------------------------------------------------------------------

const APP = "http://localhost:39217";
const OTHER_PORT = "http://localhost:39218";
const OTHER_HOST = "http://127.0.0.1:39217";
const NETWORK = "network";
const EXCEPTION = "exception";
const TAG = "x-answered-by";

interface RestOperation {
  enabled: boolean;
  flags: "" | "g" | "i" | "y";
  kind: "rest";
  method: "all" | "get" | "post";
  once: boolean;
  path: string;
  prefix: string;
  shape: "regex" | "string";
  source: string;
}

interface GraphqlOperation {
  enabled: boolean;
  endpoint: string;
  isPattern: boolean;
  kind: "graphql";
  name: string;
  once: boolean;
  opType: "mutation" | "query";
}

type Operation = GraphqlOperation | RestOperation;

type BodyKind =
  | "invalid-json"
  | "json"
  | "json-array"
  | "json-null"
  | "json-odd-names"
  | "json-with-operation-name"
  | "none"
  | "text";

interface RestRequest {
  body: BodyKind;
  kind: "rest";
  method: "GET" | "POST";
  origin: string;
  path: string;
  query: string;
}

interface GraphqlRequest {
  endpoint: string;
  kind: "graphql";
  name: string;
  opType: "mutation" | "query";
  preamble: "" | "comment" | "fragment";
  sendName: boolean;
  via: "get" | "post";
}

interface Navigation {
  /** A link is one to a hash on the page (`<a href="#/orders">`): the browser moves, not the app. */
  how: "back" | "link" | "push" | "replace";
  kind: "navigate";
  /** A URL, or for a link the hash it points to. */
  to: string;
}

/** The user starting something: a `pointerdown` or a `keydown` on the page. */
interface Press {
  how: "key" | "pointer";
  kind: "press";
  /** True when the page stops the event before it bubbles. */
  swallowed: boolean;
}

/** `stopWorker()` or `startWorker()`. */
type Lifecycle = { kind: "start" } | { kind: "stop" };

type Step = GraphqlRequest | Lifecycle | Navigation | Press | RestRequest;

interface History {
  /** The first operation's display name; the others are `op1`, `op2`, ... */
  firstName: string;
  operations: Operation[];
  steps: Step[];
}

/** Mostly `usual`, so the rarer value still appears in most campaigns. */
const mostly = (usual: boolean): fc.Arbitrary<boolean> =>
  fc.oneof(
    { arbitrary: fc.constant(usual), weight: 4 },
    { arbitrary: fc.constant(!usual), weight: 1 }
  );

/*
 * Handler paths cover the shapes MSW documents: relative, `./`-relative,
 * wildcard-origin and absolute strings, with params, an optional param, a
 * wildcard, a query string, a dot and a non-ASCII segment; and regexes with
 * and without anchors and flags.
 */
const restOperation: fc.Arbitrary<RestOperation> = fc.record({
  enabled: mostly(true),
  flags: fc.constantFrom("", "g", "i", "y"),
  kind: fc.constant("rest"),
  method: fc.constantFrom("get", "post", "all"),
  once: mostly(false),
  path: fc.constantFrom(
    "/api/users",
    "/api/users/",
    "/api/users/:id",
    "/api/users/:id?",
    "/api/*",
    "/api/users?page=1",
    "/api/v1.0/users",
    "/api/café",
    "/graphql"
  ),
  prefix: fc.constantFrom("", ".", "*", APP, OTHER_PORT, OTHER_HOST),
  shape: fc.constantFrom("string", "regex"),
  source: fc.constantFrom(
    "/api/users",
    "^/api/users$",
    "/users/\\d+$",
    "users\\?page=2",
    "^http://localhost:39217/api/users$",
    "/API/users"
  ),
});

const graphqlOperation: fc.Arbitrary<GraphqlOperation> = fc.record({
  enabled: mostly(true),
  endpoint: fc.constantFrom("*", `${APP}/graphql`, `${OTHER_PORT}/graphql`),
  isPattern: mostly(false),
  kind: fc.constant("graphql"),
  name: fc.constantFrom("GetUser", "SaveUser", "Get"),
  once: mostly(false),
  opType: fc.constantFrom("query", "mutation"),
});

/*
 * Requests sit near the handler paths: the same path with a trailing slash,
 * another case, a param, an extra segment, a query string, or another origin.
 * POST bodies include JSON that only looks like GraphQL and bodies that are
 * not JSON at all.
 */
const restRequest: fc.Arbitrary<RestRequest> = fc.record({
  body: fc.constantFrom(
    "none",
    "json",
    "json-with-operation-name",
    "json-null",
    "json-array",
    "json-odd-names",
    "invalid-json",
    "text"
  ),
  kind: fc.constant("rest"),
  method: fc.constantFrom("GET", "POST"),
  origin: fc.constantFrom(APP, OTHER_PORT, OTHER_HOST),
  path: fc.constantFrom(
    "/api/users",
    "/api/users/",
    "/API/Users",
    "/api/users/7",
    "/api/users/7/",
    "/api/users/abc",
    "/api/a/b",
    "/api/v1.0/users",
    "/api/v1x0/users",
    "/api/caf%C3%A9",
    "/x/api/users",
    "/graphql"
  ),
  query: fc.constantFrom("", "?page=1", "?page=2", "?operationName=GetUser"),
});

const graphqlRequest: fc.Arbitrary<GraphqlRequest> = fc.record({
  endpoint: fc.constantFrom(`${APP}/graphql`, `${OTHER_PORT}/graphql`),
  kind: fc.constant("graphql"),
  name: fc.constantFrom("GetUser", "SaveUser", "GetPosts", ""),
  opType: fc.constantFrom("query", "mutation"),
  preamble: fc.constantFrom("", "comment", "fragment"),
  sendName: fc.boolean(),
  via: fc.constantFrom("post", "get"),
});

const navigation: fc.Arbitrary<Navigation> = fc.oneof(
  {
    arbitrary: fc.record({
      how: fc.constantFrom<Navigation["how"]>("push", "replace", "back"),
      kind: fc.constant<"navigate">("navigate"),
      to: fc.constantFrom(
        "/",
        "/other",
        "/other?tab=2",
        "/?q=1",
        "/third",
        "/#/users",
        "/#/users?page=2",
        "/#/orders",
        "/#!/orders",
        "/#pricing",
        "/#/"
      ),
    }),
    weight: 4,
  },
  {
    arbitrary: fc.record({
      how: fc.constant<Navigation["how"]>("link"),
      kind: fc.constant<"navigate">("navigate"),
      to: fc.constantFrom("#/users", "#/orders", "#pricing", "#/users?page=2"),
    }),
    weight: 1,
  }
);

const press: fc.Arbitrary<Press> = fc.record({
  how: fc.constantFrom("pointer", "key"),
  kind: fc.constant("press"),
  swallowed: mostly(false),
});

const lifecycle: fc.Arbitrary<Lifecycle> = fc.oneof(
  fc.record({ kind: fc.constant<"stop">("stop") }),
  fc.record({ kind: fc.constant<"start">("start") })
);

const MAX_STEPS = 8;

const historyArbitrary: fc.Arbitrary<History> = fc.record({
  firstName: fc.constantFrom("op0", "GetUser", "SaveUser"),
  operations: fc.array(fc.oneof(restOperation, graphqlOperation), { maxLength: 4, minLength: 1 }),
  steps: fc.array(
    fc.oneof(
      { arbitrary: restRequest, weight: 3 },
      { arbitrary: graphqlRequest, weight: 2 },
      { arbitrary: navigation, weight: 2 },
      { arbitrary: press, weight: 2 },
      { arbitrary: lifecycle, weight: 1 }
    ),
    { maxLength: MAX_STEPS, minLength: 1 }
  ),
});

const nameOf = (history: History, index: number): string =>
  index === 0 ? history.firstName : `op${index}`;

const pathnameOf = (url: string): string => url.split(/[?#]/u)[0] ?? url;

/** What follows the `#` of a URL, or nothing. */
const hashOf = (url: string): string => (url.includes("#") ? url.slice(url.indexOf("#") + 1) : "");

/**
 * The route a hash router keeps in the hash: `/users` for `#/users`,
 * `#!/users` and `#/users?page=2`. Nothing for a hash that names a place on
 * the page, and nothing for the root route, which is the page with no hash.
 */
const routeOf = (url: string): string => {
  const hash = hashOf(url);
  const [path = ""] = (hash.startsWith("!") ? hash.slice(1) : hash).split("?");
  return path.startsWith("/") && path !== "/" ? path : "";
};

/** The page a URL names: its pathname and the route in its hash. */
const pageOf = (url: string): string => `${pathnameOf(url)} ${routeOf(url)}`;

interface Session {
  cursor: number;
  entries: string[];
}

const urlOf = (session: Session): string => session.entries[session.cursor] ?? "/";

/**
 * The session history as the HTML standard keeps it: a stack and a cursor. A
 * link to the hash the URL already has is no navigation, and gives the session
 * back as it was.
 */
const navigate = (session: Session, step: Navigation): Session => {
  if (step.how === "back") {
    return { cursor: session.cursor - 1, entries: session.entries };
  }
  if (step.how === "replace") {
    return {
      cursor: session.cursor,
      entries: session.entries.map((entry, index) => (index === session.cursor ? step.to : entry)),
    };
  }
  const to = step.how === "link" ? `${urlOf(session).split("#")[0]}${step.to}` : step.to;
  if (step.how === "link" && to === urlOf(session)) {
    return session;
  }
  return {
    cursor: session.cursor + 1,
    entries: [...session.entries.slice(0, session.cursor + 1), to],
  };
};

/*
 * Three kinds of step are not legal everywhere, and the plan drops them where
 * they are not. `history.back()` with nothing behind it would leave this
 * history's own entries and land on a page an earlier history left: a back is
 * kept only after a push or a link that is still on the stack. A link to the
 * hash the URL already has moves nothing and fires nothing. A stop is kept
 * only while the worker runs and a start only while it is stopped: the other
 * two do nothing.
 */
const resolve = (history: History): History => {
  let session: Session = { cursor: 0, entries: ["/"] };
  let running = true;
  const steps = history.steps.filter((step) => {
    if (step.kind === "stop" || step.kind === "start") {
      const legal = (step.kind === "stop") === running;
      running = legal ? !running : running;
      return legal;
    }
    if (step.kind !== "navigate") {
      return true;
    }
    if (step.how === "back" && session.cursor === 0) {
      return false;
    }
    const next = navigate(session, step);
    const moved = next !== session;
    session = next;
    return moved;
  });
  return { ...history, steps };
};

// ---------------------------------------------------------------------------
// The model: what each step owes, from the plan and the referee's answers
// ---------------------------------------------------------------------------

interface Expectation {
  /** Who answers a request, or null where the law makes no claim (a switched-off operation). */
  answeredBy: string | null;
  kind: "navigate" | "press" | "request" | "start" | "stop";
  /** The operation a request marks LIVE, or null when the referee picked none. */
  marks: string | null;
  /** The list a step other than a request owes, or null when it owes the list as it was. */
  owes: string[] | null;
  /** The states the laws depend on that this step reaches. */
  states: string[];
  /** True when the worker is stopped once the step is done. */
  stopped: boolean;
}

const ANSWERED = "an operation answers";
const UNANSWERED = "no operation answers";
const SWITCHED_OFF = "a switched-off operation is picked";
const ANSWERED_TWICE = "one operation answers twice";
const PAGE_CHANGE = "the page changes while an operation is LIVE";
const SAME_PAGE = "a navigation keeps the page while an operation is LIVE";
const BACK_PAGE_CHANGE = "a back changes the page while an operation is LIVE";
const KEPT = "a page change keeps an operation requested since the press";
const PRESS_THEN_BACK = "a back changes the page after a press and a request";
const PRESS_USED_UP = "the page changes again after one press, with an operation LIVE";
const SWALLOWED_KEPT =
  "a page change keeps an operation requested since a press the page swallowed";
const BACK_SAME_PAGE = "a back keeps the page while an operation is LIVE";
const STOP_WHILE_LIVE = "the worker stops while an operation is LIVE";
const NAV_WHILE_STOPPED = "the page changes while the worker is stopped";
const ANSWERED_AFTER_RESTART = "an operation answers after a restart";
const STALE_PRESS = "the page changes after a restart, with a press from before the stop";
const SECOND_PRESS = "the page changes after a second press, with a request only before it";
const ONCE_AFTER_RESTART =
  "no operation answers after a restart, with a handler that answers once used up before it";
const KEPT_PAST_SAME_PAGE =
  "a page change keeps an operation requested before a navigation that kept the page";
const KEPT_PAST_BACK =
  "a page change keeps an operation requested before a back that kept the page";
const ROUTE_CHANGE = "only the route in the hash changes while an operation is LIVE";
const ROUTE_KEPT =
  "a change of only the route in the hash keeps an operation requested since the press";
const LINK_PAGE_CHANGE = "a link to another route is followed while an operation is LIVE";
const PRESS_THEN_LINK = "a link to another route is followed after a press and a request";
const PLACE_ON_PAGE = "the hash names another place on the page while an operation is LIVE";
const ROUTE_QUERY = "only the query of the route in the hash changes while an operation is LIVE";
const ROOT_ROUTE = "the root route is added to the URL while an operation is LIVE";

const valueAt = (trace: readonly Observation[], checkpoint: string): unknown =>
  trace.find((observation) => observation.checkpoint === checkpoint)?.value;

/** What the model keeps between steps. None of it is read from the code under test. */
interface World {
  answers: Map<string, number>;
  /** What was requested between the press before the last one and the last one. */
  beforeLastPress: Set<string>;
  enabled: Map<string, boolean>;
  /** The LIVE list the laws owe, kept only to name the states a step reaches. */
  live: Set<string>;
  /** Which operations answer once only. */
  once: Map<string, boolean>;
  /** The operations requested since the last press, or null when no press is waiting for its page change. */
  pending: Set<string> | null;
  /** True when the page stopped the last press from bubbling. */
  pressSwallowed: boolean;
  /** True once a page change has used the last press. */
  pressUsed: boolean;
  restarted: boolean;
  running: boolean;
  session: Session;
  /** True when a press was waiting at the last stop and none has come since. */
  stalePress: boolean;
  /** How the app moved without leaving the page since the last press with a request waiting. */
  stayed: Set<Navigation["how"]>;
  /** True once a handler that answers once has answered. */
  usedOnce: boolean;
}

const quiet = (
  kind: Expectation["kind"],
  stopped: boolean,
  states: string[] = []
): Expectation => ({ answeredBy: null, kind, marks: null, owes: null, states, stopped });

const reachedOf = (states: (string | false)[]): string[] =>
  states.filter((state) => state !== false);

/** The states a navigation that keeps the page reaches by what it does to the hash. */
const hashStatesOnOnePage = (before: string, after: string): (string | false)[] => {
  const hash = hashOf(after);
  const moved = hash !== hashOf(before);
  return [
    moved && routeOf(after) !== "" && ROUTE_QUERY,
    moved && (hash === "/" || hash === "!/") && ROOT_ROUTE,
    moved && hash !== "" && !hash.startsWith("/") && !hash.startsWith("!/") && PLACE_ON_PAGE,
  ];
};

const modelNavigation = (world: World, step: Navigation): Expectation => {
  const before = urlOf(world.session);
  world.session = navigate(world.session, step);
  const after = urlOf(world.session);
  const changed = pageOf(after) !== pageOf(before);
  if (!world.running) {
    return quiet("navigate", true, reachedOf([changed && NAV_WHILE_STOPPED]));
  }
  if (!changed) {
    if (world.pending !== null && world.pending.size > 0) {
      world.stayed.add(step.how);
    }
    // README, Features: the list resets "not on query-string or history-state
    // updates or on a hash that names a place on the page".
    return quiet(
      "navigate",
      false,
      reachedOf([
        world.live.size > 0 && SAME_PAGE,
        world.live.size > 0 && step.how === "back" && BACK_SAME_PAGE,
        ...(world.live.size > 0 ? hashStatesOnOnePage(before, after) : []),
      ])
    );
  }
  const isBack = step.how === "back";
  const isLink = step.how === "link";
  // The browser made the move, not the app: the URL changed before the new
  // page could ask for anything.
  const byBrowser = isBack || isLink;
  const onlyRoute = pathnameOf(after) === pathnameOf(before);
  const waiting = world.pending ?? new Set<string>();
  // Project decision, 2026-12-12: a badge goes when its request "is
  // not in the new page". What the app requested since the press is the new
  // page's; a back has the URL changed before anything can be requested.
  const kept = byBrowser ? [] : [...waiting].toSorted();
  const hadLive = world.live.size > 0;
  const states = reachedOf([
    hadLive && PAGE_CHANGE,
    hadLive && isBack && BACK_PAGE_CHANGE,
    hadLive && onlyRoute && ROUTE_CHANGE,
    hadLive && isLink && LINK_PAGE_CHANGE,
    kept.length > 0 && KEPT,
    kept.length > 0 && onlyRoute && ROUTE_KEPT,
    kept.length > 0 && world.pressSwallowed && SWALLOWED_KEPT,
    isBack && waiting.size > 0 && PRESS_THEN_BACK,
    isLink && waiting.size > 0 && PRESS_THEN_LINK,
    !byBrowser && world.pending === null && world.pressUsed && hadLive && PRESS_USED_UP,
    !byBrowser && world.pending === null && world.stalePress && STALE_PRESS,
    !byBrowser && [...world.beforeLastPress].some((name) => !waiting.has(name)) && SECOND_PRESS,
    kept.length > 0 &&
      (world.stayed.has("push") || world.stayed.has("replace")) &&
      KEPT_PAST_SAME_PAGE,
    kept.length > 0 && world.stayed.has("back") && KEPT_PAST_BACK,
  ]);
  world.pressUsed = world.pressUsed || world.pending !== null;
  world.pending = null;
  world.beforeLastPress = new Set();
  world.stayed = new Set();
  world.live = new Set(kept);
  return { ...quiet("navigate", false, states), owes: kept };
};

const modelRequest = (world: World, referee: string): Expectation => {
  // The referee's answer is MSW's own, from a run without any devtools code.
  const marks = referee === NETWORK ? null : referee;
  if (marks === null) {
    const states = reachedOf([
      UNANSWERED,
      world.running && world.restarted && world.usedOnce && ONCE_AFTER_RESTART,
    ]);
    return { ...quiet("request", !world.running, states), answeredBy: referee };
  }
  world.usedOnce = world.usedOnce || world.once.get(marks) === true;
  world.live.add(marks);
  world.pending?.add(marks);
  const count = (world.answers.get(marks) ?? 0) + 1;
  world.answers.set(marks, count);
  const switchedOn = world.enabled.get(marks) === true;
  // README, Features: "Enable or disable individual mock handlers". What a
  // disabled handler's request receives is a limit, so no answer is owed.
  return {
    answeredBy: switchedOn ? referee : null,
    kind: "request",
    marks,
    owes: null,
    states: reachedOf([
      switchedOn ? ANSWERED : SWITCHED_OFF,
      count > 1 && ANSWERED_TWICE,
      world.restarted && ANSWERED_AFTER_RESTART,
    ]),
    stopped: false,
  };
};

const model = (plan: History, trace: readonly Observation[]): Expectation[] => {
  const world: World = {
    answers: new Map(),
    beforeLastPress: new Set(),
    enabled: new Map(
      plan.operations.map((operation, index) => [nameOf(plan, index), operation.enabled])
    ),
    live: new Set(),
    once: new Map(plan.operations.map((operation, index) => [nameOf(plan, index), operation.once])),
    pending: null,
    pressSwallowed: false,
    pressUsed: false,
    restarted: false,
    running: true,
    session: { cursor: 0, entries: ["/"] },
    stalePress: false,
    stayed: new Set(),
    usedOnce: false,
  };
  return plan.steps.map((step, index): Expectation => {
    if (step.kind === "press") {
      if (world.running) {
        world.beforeLastPress = world.pending ?? new Set();
        world.stayed = new Set();
        world.pending = new Set();
        world.pressSwallowed = step.swallowed;
        world.pressUsed = false;
        world.stalePress = false;
      }
      return quiet("press", !world.running);
    }
    if (step.kind === "stop") {
      const states = reachedOf([world.live.size > 0 && STOP_WHILE_LIVE]);
      world.stalePress = world.pending !== null;
      world.running = false;
      world.pending = null;
      world.beforeLastPress = new Set();
      world.stayed = new Set();
      world.live = new Set();
      // Project decision, 2026-12-12: a stopped worker leaves the list empty.
      return { ...quiet("stop", true, states), owes: [] };
    }
    if (step.kind === "start") {
      world.running = true;
      world.restarted = true;
      world.pressUsed = false;
      return { ...quiet("start", false), owes: [] };
    }
    if (step.kind === "navigate") {
      return modelNavigation(world, step);
    }
    return modelRequest(world, String(valueAt(trace, `referee:${index}`)));
  });
};

// ---------------------------------------------------------------------------
// Reach: the states the laws depend on, named by the model step by step
// ---------------------------------------------------------------------------

const reached = (
  _plan: History,
  _trace: readonly Observation[],
  expected: Expectation[]
): string[] => [...new Set(expected.flatMap((expectation) => expectation.states))];

// ---------------------------------------------------------------------------
// The driver: the referee's run, then the same steps through startWorker()
// ---------------------------------------------------------------------------

const answerAs = (name: string) => () =>
  HttpResponse.json({ data: { ok: true } }, { headers: { [TAG]: name } });

/** A fresh handler each time: `once` and a regex's `lastIndex` are per instance. */
const buildHandler = (operation: Operation, name: string) => {
  const options = operation.once ? { once: true } : undefined;
  if (operation.kind === "rest") {
    const path =
      operation.shape === "regex"
        ? new RegExp(operation.source, operation.flags)
        : `${operation.prefix}${operation.path}`;
    return http[operation.method](path, answerAs(name), options);
  }
  const operationName = operation.isPattern
    ? new RegExp(`^${operation.name}`, "u")
    : operation.name;
  return graphql.link(operation.endpoint)[operation.opType](operationName, answerAs(name), options);
};

const BODIES: Record<BodyKind, { contentType: string; text: string | undefined }> = {
  "invalid-json": { contentType: "application/json", text: "{not json" },
  json: { contentType: "application/json", text: '{"name":"Ada"}' },
  "json-array": { contentType: "application/json", text: "[1,2]" },
  "json-null": { contentType: "application/json", text: "null" },
  "json-odd-names": { contentType: "application/json", text: '{"operationName":5,"query":7}' },
  "json-with-operation-name": {
    contentType: "application/json",
    text: '{"operationName":"GetUser","payload":1}',
  },
  none: { contentType: "text/plain", text: undefined },
  text: { contentType: "text/plain", text: "plain text" },
};

const PREAMBLES: Record<GraphqlRequest["preamble"], string> = {
  "": "",
  comment: "# user card\n",
  fragment: "fragment F on User { id }\n",
};

const graphqlDocument = (step: GraphqlRequest): string => {
  const head = step.name === "" && step.opType === "query" ? "" : `${step.opType} ${step.name} `;
  return `${PREAMBLES[step.preamble]}${head}{ user { id } }`;
};

const buildRequest = (step: GraphqlRequest | RestRequest): Request => {
  if (step.kind === "rest") {
    const url = `${step.origin}${step.path}${step.query}`;
    if (step.method === "GET") {
      return new Request(url);
    }
    const body = BODIES[step.body];
    return new Request(url, {
      body: body.text,
      headers: { "content-type": body.contentType },
      method: "POST",
    });
  }
  const named = step.sendName && step.name !== "";
  const query = graphqlDocument(step);
  if (step.via === "get") {
    const name = named ? `&operationName=${step.name}` : "";
    return new Request(`${step.endpoint}?query=${encodeURIComponent(query)}${name}`);
  }
  return new Request(step.endpoint, {
    body: JSON.stringify(named ? { operationName: step.name, query } : { query }),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
};

/**
 * Who answered: the tag a handler's resolver put on its response, or the
 * network. A switched-off operation passes its request to the real network,
 * where nothing listens, so a failed fetch is the network too.
 */
const answerOf = async (request: Request): Promise<string> => {
  try {
    const response = await fetch(request);
    const tag = response.headers.get(TAG);
    if (tag !== null) {
      return tag;
    }
    return response.status === 500 ? EXCEPTION : NETWORK;
  } catch {
    return NETWORK;
  }
};

const turn = (): Promise<void> =>
  new Promise((resolveTurn) => {
    setImmediate(resolveTurn);
  });

type Observe = (checkpoint: string, value: unknown) => void;

/** Runs `visit` on each step in order, each one after the last has settled. */
const inOrder = (steps: Step[], visit: (step: Step, index: number) => Promise<void>) =>
  steps.reduce(
    (previous, step, index) => previous.then(() => visit(step, index)),
    Promise.resolve()
  );

/**
 * The referee: plain MSW, the handlers as the app wrote them, no devtools
 * code. It stops and starts where the plan does, so a handler's own state
 * (`once`, a regex's `lastIndex`) moves as it would in the app. A start makes
 * a new server from the same handlers, as `startWorker()` makes a new worker:
 * MSW 2.0 does not intercept again once a server it closed listens again.
 */
const runReferee = async (plan: History, observe: Observe): Promise<void> => {
  const handlers = plan.operations.map((operation, index) =>
    buildHandler(operation, nameOf(plan, index))
  );
  const network = http.all("*", () => new Response(null, { headers: { [TAG]: NETWORK } }));
  let server = setupServer(...handlers, network);
  let listening = true;
  server.listen();
  try {
    await inOrder(plan.steps, async (step, index) => {
      if (step.kind === "rest" || step.kind === "graphql") {
        observe(`referee:${index}`, await answerOf(buildRequest(step)));
      } else if (step.kind === "stop" && listening) {
        server.close();
        listening = false;
      } else if (step.kind === "start" && !listening) {
        server = setupServer(...handlers, network);
        server.listen();
        listening = true;
      }
    });
  } finally {
    if (listening) {
      server.close();
    }
  }
};

const POPSTATE_TURNS = 5000;

const go = async (step: Navigation): Promise<void> => {
  if (step.how === "push") {
    window.history.pushState(null, "", step.to);
    return;
  }
  if (step.how === "replace") {
    window.history.replaceState(null, "", step.to);
    return;
  }
  const arrived = new Promise<void>((resolveArrival) => {
    window.addEventListener("popstate", () => resolveArrival(), { once: true });
  });
  if (step.how === "link") {
    // What following `<a href="#/orders">` does: the browser changes the hash itself.
    window.location.hash = step.to;
  } else {
    window.history.back();
  }
  if (!(await withinTurns(arrived, POPSTATE_TURNS))) {
    throw new Error(`a ${step.how} fired no popstate`);
  }
};

const liveList = (): string[] => [...useMockStore.getState().seenOperations].map(String).toSorted();

const register = (plan: History): void => {
  for (const [index, operation] of plan.operations.entries()) {
    const name = nameOf(plan, index);
    if (operation.kind === "rest") {
      registerRestMocks({ handler: buildHandler(operation, name), operationName: name });
    } else {
      registerGraphqlMocks({ handler: buildHandler(operation, name), operationName: name });
    }
  }
};

/** The browser's own history methods, read before any worker has started. */
const PRISTINE = {
  pushState: window.history.pushState,
  replaceState: window.history.replaceState,
};

type ListenerCall = [type: string, listener: unknown, options?: unknown];

const captures = (options: unknown): boolean =>
  typeof options === "boolean"
    ? options
    : (options as { capture?: boolean } | undefined)?.capture === true;

const isOnce = (options: unknown): boolean =>
  typeof options === "object" && options !== null && (options as { once?: boolean }).once === true;

/**
 * Counts the listeners on `window` for the length of a run by wrapping the two
 * listener methods. A `once` listener is this file's own wait for popstate.
 */
const watchListeners = (): { count: () => number; restore: () => void } => {
  const attached: ListenerCall[] = [];
  const { addEventListener, removeEventListener } = window;
  window.addEventListener = ((...call: ListenerCall) => {
    if (!isOnce(call[2])) {
      attached.push(call);
    }
    Reflect.apply(addEventListener, window, call);
  }) as typeof window.addEventListener;
  window.removeEventListener = ((...call: ListenerCall) => {
    const at = attached.findIndex(
      ([type, listener, options]) =>
        type === call[0] && listener === call[1] && captures(options) === captures(call[2])
    );
    if (at !== -1) {
      attached.splice(at, 1);
    }
    Reflect.apply(removeEventListener, window, call);
  }) as typeof window.removeEventListener;
  return {
    count: () => attached.length,
    restore: () => {
      window.addEventListener = addEventListener;
      window.removeEventListener = removeEventListener;
    },
  };
};

/** What the devtools still has on the page: a history patch, and listeners on `window`. */
const attachedNow = (listeners: number): { historyPatched: boolean; listeners: number } => ({
  historyPatched:
    window.history.pushState !== PRISTINE.pushState ||
    window.history.replaceState !== PRISTINE.replaceState,
  listeners,
});

/** A press on a button of the page, which may stop the event before it bubbles. */
const pressOn = (step: Press): void => {
  const type = step.how === "key" ? "keydown" : "pointerdown";
  const target = document.createElement("button");
  if (step.swallowed) {
    target.addEventListener(type, (event) => event.stopPropagation());
  }
  document.body.append(target);
  target.dispatchEvent(new Event(type, { bubbles: true }));
  target.remove();
};

const perform = async (
  step: Step,
  index: number,
  observe: Observe,
  listeners: () => number
): Promise<void> => {
  if (step.kind === "navigate") {
    await go(step);
  } else if (step.kind === "press") {
    pressOn(step);
  } else if (step.kind === "stop") {
    await stopWorker();
    observe(`attached:${index}`, attachedNow(listeners()));
  } else if (step.kind === "start") {
    await startWorker();
  } else {
    observe(`answered:${index}`, await answerOf(buildRequest(step)));
    // A tracker that reads the request body does so after the response.
    await turn();
    await turn();
    await turn();
  }
};

const runDevtools = async (plan: History, observe: Observe): Promise<void> => {
  window.history.replaceState(null, "", "/");
  const watch = watchListeners();
  register(plan);
  try {
    await startWorker();
  } catch (error) {
    // A worker that cannot be built or started is an observation, not a crash.
    observe("threw:start", String(error));
  }
  const store = useMockStore.getState();
  store.clearSeenOperations();
  for (const [index, operation] of plan.operations.entries()) {
    store.setEnabled(nameOf(plan, index), operation.enabled);
  }
  try {
    await inOrder(plan.steps, async (step, index) => {
      try {
        await perform(step, index, observe, watch.count);
      } catch (error) {
        observe(`threw:${index}`, String(error));
      }
      observe(`live:${index}`, liveList());
    });
  } finally {
    await stopWorker();
    watch.restore();
    for (const descriptor of mockRegistry.getAll()) {
      mockRegistry.unregister(descriptor.operationName);
    }
  }
};

const driver = async (plan: History, observe: Observe): Promise<void> => {
  const onRejection = (reason: unknown): void => {
    observe("rejected", String(reason));
  };
  // MSW warns about a query string in a handler path; that is the app's choice.
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  process.on("unhandledRejection", onRejection);
  try {
    await runReferee(plan, observe);
    await runDevtools(plan, observe);
  } finally {
    process.off("unhandledRejection", onRejection);
    warn.mockRestore();
  }
};

// ---------------------------------------------------------------------------
// The checks: each compares one step with the step before it
// ---------------------------------------------------------------------------

const BADGE = "the badge equals interception";
const UNTOUCHED = "tracking leaves mocking untouched";
const KEEPS = "a page change keeps only what the navigation requested";
const STOPPED = "stopping empties the LIVE list";
const NEVER_THROWS = "tracking never throws";

const liveAfter = (trace: readonly Observation[], index: number): unknown =>
  index < 0 ? [] : valueAt(trace, `live:${index}`);

const firstVerdict = (verdicts: (Verdict | undefined)[]): Verdict =>
  verdicts.find((verdict) => verdict !== undefined) ?? pass;

/** The list a request owes: the list before it, plus the operation MSW picked. */
const owedAfterRequest = (
  trace: readonly Observation[],
  index: number,
  marks: string | null
): string[] => {
  const before = liveAfter(trace, index - 1);
  const owed = new Set(Array.isArray(before) ? before.map(String) : []);
  if (marks !== null) {
    owed.add(marks);
  }
  return [...owed].toSorted();
};

const checkBadge = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  firstVerdict(
    expected.map((expectation, index) =>
      expectation.kind === "request"
        ? differs(
            `live:${index}`,
            BADGE,
            liveAfter(trace, index),
            owedAfterRequest(trace, index, expectation.marks),
            "the LIVE list after the request is not the list before it plus the operation MSW picked"
          )
        : undefined
    )
  );

const checkUntouched = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  firstVerdict(
    expected.map((expectation, index) =>
      expectation.kind === "request" && expectation.answeredBy !== null
        ? differs(
            `answered:${index}`,
            UNTOUCHED,
            valueAt(trace, `answered:${index}`),
            expectation.answeredBy,
            "with the devtools installed, the request is not answered by the handler plain MSW picks"
          )
        : undefined
    )
  );

const checkPageChange = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  firstVerdict(
    expected.map((expectation, index) =>
      (expectation.kind === "navigate" || expectation.kind === "press") && !expectation.stopped
        ? differs(
            `live:${index}`,
            KEEPS,
            liveAfter(trace, index),
            expectation.owes ?? liveAfter(trace, index - 1),
            expectation.owes === null
              ? "the page did not change and the LIVE list changed"
              : "after the page change the LIVE list is not exactly what was requested since the last press"
          )
        : undefined
    )
  );

const DETACHED = { historyPatched: false, listeners: 0 };

const checkStopped = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  firstVerdict(
    expected.flatMap((expectation, index) =>
      expectation.stopped || expectation.kind === "start"
        ? [
            differs(
              `live:${index}`,
              STOPPED,
              liveAfter(trace, index),
              [],
              "the worker is stopped, or has only just started, and the LIVE list is not empty"
            ),
            expectation.kind === "stop"
              ? differs(
                  `attached:${index}`,
                  STOPPED,
                  valueAt(trace, `attached:${index}`),
                  DETACHED,
                  "after stopWorker() a history patch or a window listener of the devtools is still in place"
                )
              : undefined,
          ]
        : []
    )
  );

const checkNeverThrows = (_plan: History, trace: readonly Observation[]): Verdict => {
  const failure = trace.find(
    (observation) =>
      observation.checkpoint.startsWith("threw:") ||
      observation.checkpoint === "rejected" ||
      (observation.checkpoint.startsWith("answered:") && observation.value === EXCEPTION)
  );
  return failure === undefined
    ? pass
    : violation(
        failure.checkpoint,
        `a step threw, rejected, or was answered by an error: ${String(failure.value)}`,
        NEVER_THROWS
      );
};

// ---------------------------------------------------------------------------
// Constructed and fixed histories: the edges, reached on purpose
// ---------------------------------------------------------------------------

const USERS: RestOperation = {
  enabled: true,
  flags: "",
  kind: "rest",
  method: "get",
  once: false,
  path: "/api/users",
  prefix: "",
  shape: "string",
  source: "/api/users",
};

const GET_USER: GraphqlOperation = {
  enabled: true,
  endpoint: `${APP}/graphql`,
  isPattern: false,
  kind: "graphql",
  name: "GetUser",
  once: false,
  opType: "query",
};

const getUsers = (path: string, origin = APP, query = ""): RestRequest => ({
  body: "none",
  kind: "rest",
  method: "GET",
  origin,
  path,
  query,
});

const askGetUser = (overrides: Partial<GraphqlRequest> = {}): GraphqlRequest => ({
  endpoint: `${APP}/graphql`,
  kind: "graphql",
  name: "GetUser",
  opType: "query",
  preamble: "",
  sendName: true,
  via: "post",
  ...overrides,
});

const push = (to: string): Navigation => ({ how: "push", kind: "navigate", to });
const replace = (to: string): Navigation => ({ how: "replace", kind: "navigate", to });
const link = (to: string): Navigation => ({ how: "link", kind: "navigate", to });
const BACK: Navigation = { how: "back", kind: "navigate", to: "/" };
const PRESS: Press = { how: "pointer", kind: "press", swallowed: false };
const KEY: Press = { how: "key", kind: "press", swallowed: false };
const SWALLOWED_PRESS: Press = { how: "pointer", kind: "press", swallowed: true };
const SWALLOWED_KEY: Press = { how: "key", kind: "press", swallowed: true };
const STOP: Lifecycle = { kind: "stop" };
const START: Lifecycle = { kind: "start" };

/**
 * The known operation goes first, so the referee picks it whatever the
 * generated operations are, and the known steps run before the generated ones.
 */
const lead = (first: Operation, steps: Step[], generated: History): History => ({
  firstName: "op0",
  operations: [first, ...generated.operations.slice(0, 3)],
  steps: [...steps, ...generated.steps.slice(0, MAX_STEPS - steps.length)],
});

const single = (first: Operation, steps: Step[]): History => ({
  firstName: "op0",
  operations: [first],
  steps,
});

const histories = {
  arbitrary: historyArbitrary,
  constructed: [
    {
      build: (generated: History): History => lead(USERS, [getUsers("/api/users")], generated),
      enters: [ANSWERED],
      name: "a request for a registered path",
    },
    {
      build: (generated: History): History => ({
        ...generated,
        operations: [USERS],
        steps: [getUsers("/x/api/users"), ...generated.steps.slice(0, MAX_STEPS - 1)],
      }),
      enters: [UNANSWERED],
      name: "a request no handler takes",
    },
    {
      build: (generated: History): History =>
        lead({ ...USERS, enabled: false }, [getUsers("/api/users")], generated),
      enters: [SWITCHED_OFF],
      name: "a request for a switched-off operation",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [getUsers("/api/users"), getUsers("/api/users")], generated),
      enters: [ANSWERED_TWICE],
      name: "the same request twice",
    },
    {
      build: (): History =>
        single({ ...USERS, once: true }, [
          getUsers("/api/users"),
          STOP,
          START,
          getUsers("/api/users"),
        ]),
      enters: [ONCE_AFTER_RESTART],
      name: "a handler that answers once is asked again after a restart",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [PRESS, getUsers("/api/users"), PRESS, push("/other")], generated),
      enters: [SECOND_PRESS],
      name: "a request, a second press, then a page change",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [PRESS, getUsers("/api/users"), push("/?q=1"), push("/other")], generated),
      enters: [KEPT_PAST_SAME_PAGE],
      name: "a query-only navigation between a loader's request and the page change",
    },
    {
      build: (generated: History): History =>
        lead(
          USERS,
          [push("/?q=1"), PRESS, getUsers("/api/users"), BACK, push("/other")],
          generated
        ),
      enters: [KEPT_PAST_BACK],
      name: "a back within the page between a loader's request and the page change",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [getUsers("/api/users"), push("/other")], generated),
      enters: [PAGE_CHANGE],
      name: "a page change after an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [getUsers("/api/users"), push("/?q=1")], generated),
      enters: [SAME_PAGE],
      name: "a query-only navigation after an answer",
    },
    {
      // The back is the only step here that reaches the tracker through popstate.
      build: (generated: History): History =>
        lead(
          USERS,
          [getUsers("/api/users"), push("/other"), getUsers("/api/users"), BACK],
          generated
        ),
      enters: [BACK_PAGE_CHANGE],
      name: "a back to another page after an answer",
    },
    {
      // A route loader: the request comes after the press and before the URL changes.
      build: (generated: History): History =>
        lead(USERS, [PRESS, getUsers("/api/users"), push("/other")], generated),
      enters: [KEPT],
      name: "a request after a press, then a page change",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [KEY, getUsers("/api/users"), push("/other")], generated),
      enters: [KEPT],
      name: "a request after a key press, then a page change",
    },
    {
      // Many UI libraries stop a press from bubbling; it still starts a move.
      build: (generated: History): History =>
        lead(USERS, [SWALLOWED_PRESS, getUsers("/api/users"), push("/other")], generated),
      enters: [SWALLOWED_KEPT],
      name: "a request after a press the page swallowed, then a page change",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [SWALLOWED_KEY, getUsers("/api/users"), push("/other")], generated),
      enters: [SWALLOWED_KEPT],
      name: "a request after a key press the page swallowed, then a page change",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [push("/?q=1"), getUsers("/api/users"), BACK], generated),
      enters: [BACK_SAME_PAGE],
      name: "a back within the page after an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [push("/other"), PRESS, getUsers("/api/users"), BACK], generated),
      enters: [PRESS_THEN_BACK],
      name: "a press and a request, then a back",
    },
    {
      build: (generated: History): History =>
        lead(
          USERS,
          [PRESS, getUsers("/api/users"), push("/other"), getUsers("/api/users"), push("/third")],
          generated
        ),
      enters: [PRESS_USED_UP],
      name: "two page changes after one press",
    },
    {
      // A hash router: the pathname stays and the page is in the hash.
      build: (generated: History): History =>
        lead(USERS, [push("/#/users"), getUsers("/api/users"), push("/#/orders")], generated),
      enters: [ROUTE_CHANGE],
      name: "a change of the route in the hash after an answer",
    },
    {
      build: (generated: History): History =>
        lead(
          USERS,
          [push("/#/users"), PRESS, getUsers("/api/users"), push("/#/orders")],
          generated
        ),
      enters: [ROUTE_KEPT],
      name: "a request after a press, then a change of the route in the hash",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [push("/#/users"), getUsers("/api/users"), link("#/orders")], generated),
      enters: [LINK_PAGE_CHANGE],
      name: "a link to another route after an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [push("/#/users"), PRESS, getUsers("/api/users"), link("#/orders")], generated),
      enters: [PRESS_THEN_LINK],
      name: "a press and a request, then a link to another route",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [getUsers("/api/users"), link("#pricing")], generated),
      enters: [PLACE_ON_PAGE],
      name: "a link to a place on the page after an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [push("/#/users"), getUsers("/api/users"), push("/#/users?page=2")], generated),
      enters: [ROUTE_QUERY],
      name: "a change of the query of the route in the hash after an answer",
    },
    {
      // A hash router that starts on a URL with no hash writes its root route into it.
      build: (generated: History): History =>
        lead(USERS, [getUsers("/api/users"), replace("/#/")], generated),
      enters: [ROOT_ROUTE],
      name: "the root route added to the URL after an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [getUsers("/api/users"), STOP], generated),
      enters: [STOP_WHILE_LIVE],
      name: "a stop after an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [STOP, push("/other"), START, getUsers("/api/users")], generated),
      enters: [NAV_WHILE_STOPPED, ANSWERED_AFTER_RESTART],
      name: "a page change while stopped, then a restart and an answer",
    },
    {
      build: (generated: History): History =>
        lead(USERS, [PRESS, getUsers("/api/users"), STOP, START, push("/other")], generated),
      enters: [STALE_PRESS],
      name: "a press before a stop, a page change after the start",
    },
  ],
  // Each fixed history is one class of defect the probes found. None names a
  // state: whether MSW answers some of them depends on the MSW version (2.0
  // leaves an omitted optional param to the network, 2.15 and 3 answer it),
  // and the referee decides that, not this file.
  fixed: [
    {
      history: single({ ...USERS, flags: "g", shape: "regex" }, [
        getUsers("/api/users"),
        getUsers("/api/users"),
      ]),
      name: "a global regex path, requested twice",
    },
    {
      history: single(USERS, [getUsers("/api/users/")]),
      name: "a trailing slash",
    },
    {
      history: single(USERS, [getUsers("/api/users", OTHER_PORT)]),
      name: "the same path on another origin",
    },
    {
      history: single({ ...USERS, path: "/api/users/:id?" }, [getUsers("/api/users")]),
      name: "an optional param left out",
    },
    {
      history: single({ ...USERS, shape: "regex", source: "^/api/users$" }, [
        getUsers("/api/users"),
      ]),
      name: "a regex anchored to the pathname",
    },
    {
      history: single(GET_USER, [askGetUser({ endpoint: `${OTHER_PORT}/graphql` })]),
      name: "a GraphQL operation sent to another endpoint",
    },
    {
      history: single({ ...GET_USER, opType: "mutation" }, [askGetUser()]),
      name: "a query named like a registered mutation",
    },
    {
      history: single(GET_USER, [askGetUser({ preamble: "comment", sendName: false })]),
      name: "a GraphQL query that starts with a comment",
    },
    {
      history: single(USERS, [getUsers("/api/users", APP, "?operationName=GetUser")]),
      name: "a REST request with an operationName param",
    },
    {
      history: {
        firstName: "GetUser",
        operations: [{ ...USERS, path: "/api/v1.0/users" }],
        steps: [askGetUser()],
      },
      name: "a REST operation named like an unmocked GraphQL operation",
    },
    {
      history: {
        firstName: "op0",
        operations: [{ ...USERS, path: "/api/*" }, USERS],
        steps: [getUsers("/api/users")],
      },
      name: "two handlers match and the first answers",
    },
    {
      history: single(USERS, [PRESS, getUsers("/api/users"), push("/other")]),
      name: "a loader's request before the URL changes",
    },
    {
      history: single(USERS, [getUsers("/api/users"), STOP]),
      name: "a stop while an operation is LIVE",
    },
  ],
  fixedSeeds: [20_261_211],
  runs: 40,
  states: [
    ANSWERED,
    UNANSWERED,
    SWITCHED_OFF,
    ANSWERED_TWICE,
    PAGE_CHANGE,
    SAME_PAGE,
    BACK_PAGE_CHANGE,
    KEPT,
    SWALLOWED_KEPT,
    BACK_SAME_PAGE,
    PRESS_THEN_BACK,
    PRESS_USED_UP,
    STOP_WHILE_LIVE,
    NAV_WHILE_STOPPED,
    ANSWERED_AFTER_RESTART,
    STALE_PRESS,
    SECOND_PRESS,
    KEPT_PAST_SAME_PAGE,
    KEPT_PAST_BACK,
    ONCE_AFTER_RESTART,
    ROUTE_CHANGE,
    ROUTE_KEPT,
    LINK_PAGE_CHANGE,
    PRESS_THEN_LINK,
    PLACE_ON_PAGE,
    ROUTE_QUERY,
    ROOT_ROUTE,
  ],
};

/** Rewrites one observation of a trace, or returns undefined when it is absent. */
const rewrite = (
  trace: readonly Observation[],
  checkpoint: string,
  value: (current: unknown) => unknown
): Observation[] | undefined =>
  trace.some((observation) => observation.checkpoint === checkpoint)
    ? trace.map((observation) =>
        observation.checkpoint === checkpoint
          ? { checkpoint, value: value(observation.value) }
          : observation
      )
    : undefined;

// ---------------------------------------------------------------------------
// The laws
// ---------------------------------------------------------------------------

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) =>
        rewrite(trace, "live:0", (list) => [...(Array.isArray(list) ? list : []), "op9"]),
      history: { constructed: "a request no handler takes" },
      law: BADGE,
      name: "a badge for an operation MSW did not pick",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:0", () => []),
      history: { constructed: "a request for a registered path" },
      law: BADGE,
      name: "no badge for the operation MSW picked",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:0", () => []),
      history: { constructed: "a request for a switched-off operation" },
      law: BADGE,
      name: "no badge for a switched-off operation MSW picked",
    },
  ],
  check: checkBadge,
  driver,
  histories,
  id: "live-badge-equals-interception",
  law: {
    authority:
      'README, Features: "See which operations have been intercepted by MSW on the current page." Project decision, 2026-12-11: only the operation whose handler takes the request is LIVE, a switched-off operation included, and nothing is recorded for a request no registered handler takes.',
    limits:
      "Document navigations are not driven. Handler paths, regexes and request URLs come from fixed vocabularies. One handler per operation: variants are not varied.",
    statement:
      "For every set of registered REST and GraphQL operations and every request, the request adds to the LIVE list exactly the operation whose handler plain MSW picks to answer it, and adds nothing when MSW picks none.",
  },
  model,
  owns: ["src/msw/operation-tracker.ts", "src/msw/create-handler.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "answered:0", () => NETWORK),
      history: { constructed: "a request for a registered path" },
      law: UNTOUCHED,
      name: "a mocked request that reaches the network",
    },
    {
      corrupt: (trace) => rewrite(trace, "answered:1", () => NETWORK),
      history: { constructed: "the same request twice" },
      law: UNTOUCHED,
      name: "a mock that answers only the first time",
    },
  ],
  check: checkUntouched,
  driver,
  histories,
  id: "live-tracking-leaves-mocking-untouched",
  law: {
    authority:
      'README: "Register your existing MSW handlers, then toggle, customize, and inspect them from a visual panel -- no changes to your handler code required." Project decision, 2026-12-11: a handler that plain MSW answers with must still answer once the devtools tracks it.',
    limits:
      "Only which handler answers is compared, not the response it builds. No answer is owed for a request that a switched-off operation takes.",
    statement:
      "For every set of handlers and every sequence of requests, each request that plain MSW answers with a switched-on operation's handler is answered by that handler with the devtools installed, and each request that plain MSW leaves to the network still reaches it.",
  },
  model,
  owns: ["src/msw/operation-tracker.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "live:1", () => ["op0"]),
      history: { constructed: "a page change after an answer" },
      law: KEEPS,
      name: "a list that survives a page change",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:1", () => []),
      history: { constructed: "a query-only navigation after an answer" },
      law: KEEPS,
      name: "a list that a query-only navigation empties",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:3", () => ["op0"]),
      history: { constructed: "a back to another page after an answer" },
      law: KEEPS,
      name: "a list that survives a back to another page",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:2", () => []),
      history: { constructed: "a request after a press, then a page change" },
      law: KEEPS,
      name: "a list that drops what the navigation requested",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:2", () => []),
      history: { constructed: "a request after a press the page swallowed, then a page change" },
      law: KEEPS,
      name: "a list that ignores a press the page swallowed",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:2", () => []),
      history: { constructed: "a back within the page after an answer" },
      law: KEEPS,
      name: "a list that a back within the page empties",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:3", () => ["op0"]),
      history: { constructed: "a press and a request, then a back" },
      law: KEEPS,
      name: "a list that survives a back after a press",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:4", () => ["op0"]),
      history: { constructed: "two page changes after one press" },
      law: KEEPS,
      name: "a list that keeps a request made after the press was used",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:2", () => ["op0"]),
      history: { constructed: "a change of the route in the hash after an answer" },
      law: KEEPS,
      name: "a list that survives a change of the route in the hash",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:3", () => []),
      history: { constructed: "a request after a press, then a change of the route in the hash" },
      law: KEEPS,
      name: "a list that drops what a change of the route in the hash requested",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:2", () => ["op0"]),
      history: { constructed: "a link to another route after an answer" },
      law: KEEPS,
      name: "a list that survives a link to another route",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:3", () => ["op0"]),
      history: { constructed: "a press and a request, then a link to another route" },
      law: KEEPS,
      name: "a list that survives a link to another route after a press",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:1", () => []),
      history: { constructed: "a link to a place on the page after an answer" },
      law: KEEPS,
      name: "a list that a link to a place on the page empties",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:2", () => []),
      history: { constructed: "a change of the query of the route in the hash after an answer" },
      law: KEEPS,
      name: "a list that the query of the route in the hash empties",
    },
    {
      corrupt: (trace) => rewrite(trace, "live:1", () => []),
      history: { constructed: "the root route added to the URL after an answer" },
      law: KEEPS,
      name: "a list that the root route empties",
    },
  ],
  check: checkPageChange,
  driver,
  histories,
  id: "live-page-change-keeps-navigation-requests",
  law: {
    authority:
      'README, Features: "The list resets when the page changes, which is its pathname or the route a hash router keeps in the hash (#/users), not on query-string or history-state updates or on a hash that names a place on the page". Project decision, 2026-12-16: a change of the route in the hash counts as a page change ("go for it"). Project decision, 2026-12-12: "if navigating out of the current page, the LIVE badge should disappear if said request is not in the new page", and requests the new page makes before the URL changes must keep their badge ("Fix it"). The rule for which requests those are (everything requested since the last press, for a pushState or replaceState) was decided on 2026-12-12, with its edge cases: one press covers one page change, a back or forward move empties the list, and so does a page change with no press.',
    limits:
      "Navigations are pushState, replaceState, back and a link to a hash; forward and full page loads are not driven. The page is the pathname and the route in the hash; a route is a hash that starts with #/ or #!/, read up to its query. An app that sets location.hash itself after it has asked for the new route's data is taken for a link, so that data loses its badge. A press is a pointerdown or a keydown; the tracker cannot know which press started a move.",
    statement:
      "For every sequence of requests, presses and navigations: a pushState or replaceState that changes the page (location.pathname, or the route in location.hash) leaves on the LIVE list exactly the operations requested since the last press, when no page change has used that press already, and leaves it empty otherwise; a back or a link that changes the page leaves it empty; a navigation that keeps the page, and a press, leave it as it was.",
  },
  model,
  owns: ["src/msw/operation-tracker.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "live:1", () => ["op0"]),
      history: { constructed: "a stop after an answer" },
      law: STOPPED,
      name: "a list that survives a stop",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "attached:1", () => ({ historyPatched: true, listeners: 0 })),
      history: { constructed: "a stop after an answer" },
      law: STOPPED,
      name: "a history patch left in place after a stop",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "attached:1", () => ({ historyPatched: false, listeners: 1 })),
      history: { constructed: "a stop after an answer" },
      law: STOPPED,
      name: "a window listener left in place after a stop",
    },
  ],
  check: checkStopped,
  driver,
  histories,
  id: "live-stopping-empties-the-list",
  law: {
    authority:
      'stopWorker JSDoc: it "tears down everything the devtools attached to it: the registry subscription, the request tracker and the SPA navigation patch". Project decision, 2026-12-12: when the worker is stopped the LIVE list is emptied ("Empty").',
    limits:
      "Only listeners added to window are counted, by wrapping addEventListener and removeEventListener for the length of a run. The registry subscription is not observed. A stop while startWorker() is still pending is not driven.",
    statement:
      "For every sequence of requests, presses, navigations, stops and starts: once stopWorker() resolves the LIVE list is empty, history.pushState and history.replaceState are the functions they were before startWorker(), and no listener added to window since startWorker() is left; the list stays empty until the worker has started again and a request is answered.",
  },
  model,
  owns: ["src/msw/operation-tracker.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => [...trace, { checkpoint: "threw:0", value: "TypeError: boom" }],
      history: { constructed: "a request for a registered path" },
      law: NEVER_THROWS,
      name: "a step that throws",
    },
    {
      corrupt: (trace) => rewrite(trace, "answered:0", () => EXCEPTION),
      history: { constructed: "a request for a registered path" },
      law: NEVER_THROWS,
      name: "a request answered by an unhandled exception",
    },
  ],
  check: checkNeverThrows,
  driver,
  histories,
  id: "live-tracking-never-throws",
  law: {
    authority:
      "Project decision, 2026-12-11: tracking must not throw for any request. The tracker's own code catches a URL it cannot parse and a body that is not JSON.",
    limits:
      "Bodies are the eight kinds in BODIES: no streams, form data or binary. Errors that MSW swallows without changing the answer are not seen.",
    statement:
      "For every request, with any method, body and URL, and every navigation, press, stop and start, no step throws, no promise rejects unhandled, and no request is answered by an unhandled exception.",
  },
  model,
  owns: ["src/msw/operation-tracker.ts"],
  reached,
  resolve,
});
