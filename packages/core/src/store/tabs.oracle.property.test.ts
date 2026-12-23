/*
 * This oracle owns what two open tabs of one app hold after any sequence of
 * changes made in either of them: the settings each tab has, what each tab
 * answers a request with, what each tab tells its adapters, and what stays in
 * the tab that saw it. It owns `src/store/updates-between.ts`.
 *
 * ```ts
 * // Tab A and tab B have the same app open. Both registered Users and Orders.
 * a.setStatusCode("Users", 503);      // → B answers /api/users with 503 too, and B's adapters are told "Users"
 * b.setEnabled("Orders", false);      // → A stops answering /api/orders, A still has Users at 503
 * a.enableAll(); a.disableAll();      // → B's adapters are told once, for all mocks ("*")
 * a.setFilter("enabled");             // → B's list is filtered too, and B's adapters are told nothing
 * await fetch("/api/users");          // in A → Users is LIVE in A and not in B
 * b.createPanelMock("GET /api/berries"); // → A answers /api/berries with the mock, and no longer lists it as unmocked
 * a.deletePanelMock("GET /api/berries"); // → B stops answering it, and forgets its settings, answer and LIVE mark
 * ```
 *
 * Tabs share one `localStorage`. A tab that changes a setting saves all its
 * settings there, and the browser tells every other tab of the same origin
 * with a `storage` event, never the tab that saved. Each tab reads the save
 * and then holds two things: the settings, which are shared, and what the tab
 * itself saw (LIVE marks, captured answers, the list of unmocked requests),
 * which is not saved and is its own.
 *
 * Why is this hard? A tab that reads a save has a copy of its own, which may
 * be older. If it keeps any of it, its next save writes the old value over the
 * other tab's change. If reading a save makes it save again, and that save
 * differs, the two tabs write over each other without end. And the mocks of a
 * tab answer from its settings, so a tab that takes the settings without
 * telling its adapters shows a page fetched under the old ones.
 *
 * The tabs hold the same settings: after every step, once each save has been
 * read by the other tab, both tabs hold the settings the tab that made the
 * change held right after making it, storage holds them too, and the exchange
 * of saves has ended. When this breaks, a change is lost or comes back.
 *
 * The tabs answer alike: after every step, each tab answers every request the
 * way the other one does. When this breaks, the same app shows different data
 * in two tabs with the same panel settings.
 *
 * A tab tells its adapters what another tab changed: when what a tab answers
 * changes because of another tab, its adapters are told. They are told once:
 * the one mock whose settings changed, by name, or all mocks (`*`) when
 * several changed. They are told nothing when no mock's settings changed.
 * When this breaks, the page keeps showing what it fetched before, or refetches
 * for no reason.
 *
 * What a tab saw stays in that tab: a request marks its mock LIVE in the tab
 * whose page made it and in no other, and a request no mock takes is listed
 * as unmocked in that tab only. A change of settings in another tab leaves
 * both as they were. Two changes reach across: a mock made in the panel takes
 * its request off the unmocked list of every tab, and a mock deleted in the
 * panel takes its LIVE mark and its captured answer with it in every tab.
 *
 * The two tabs are two loads of the package's modules in one page, with one
 * `localStorage`. Each load's `storage` listener is kept by this file and not
 * given to `window`, so a save is delivered to the other tab only, as a
 * browser does. A worker that never opens a socket stands in for MSW's: it
 * holds the handlers the devtools install, and a request is answered by the
 * first of them that takes it. Both app mocks are switched on before the first
 * step, so that a change of settings shows in an answer. The model reads the
 * plan only.
 *
 * A tab reads storage as it is when the event reaches it. Two changes that
 * follow each other fast are two saves and two events, and the other tab finds
 * both changes in storage at the first event and nothing new at the second.
 * A step marked `held` is such a first change: its save is read together with
 * the next one.
 *
 * Limits. Two tabs, not three. The steps run one after another: two tabs that
 * save before they read each other are not driven here: the store's own tests
 * hold that both tabs' changes are then kept. A tab always reads the other tab's saves before it makes a
 * change of its own. A tab opened after the changes is a page load, which the
 * variant oracle and the store's own tests drive. What each override does to
 * an answer belongs to the response oracle; this file only asks that both
 * tabs do the same. Both tabs register the same mocks: a mock registered in
 * one tab only (another route) keeps its own settings and is not driven. The
 * change type must name something that changed on a mock that changed; which
 * of several changes it names is not judged. Mocks that were all switched the
 * same way are told as All on or All off, whatever else changed on them: a
 * mock that is off answers nothing, so its other settings do not show.
 */
import type { Observation, Verdict } from "@tanstack/oracles";
import { differs, oracleProperty, pass, violation } from "@tanstack/oracles";
import fc from "fast-check";
import { HttpResponse, http } from "msw";
import { vi } from "vitest";
import type { MockUpdateEvent } from "#/adapter/types";
import { resolveActiveVariant } from "#/registry/types";
import type { ErrorOverride } from "./types";

// ---------------------------------------------------------------------------
// The worker: holds the installed handlers and opens no socket
// ---------------------------------------------------------------------------

interface StandInWorker {
  handlers: unknown[];
}

const { workers } = vi.hoisted(() => ({ workers: [] as StandInWorker[] }));

vi.mock("msw/browser", () => ({
  setupWorker: (...handlers: unknown[]) => {
    const worker = {
      events: { on: () => undefined },
      handlers,
      listHandlers: () => worker.handlers,
      resetHandlers: (...next: unknown[]) => {
        worker.handlers = next;
      },
      start: () => Promise.resolve(),
      stop: () => undefined,
      use: (...next: unknown[]) => {
        worker.handlers = [...next, ...worker.handlers];
      },
    };
    workers.push(worker);
    return worker;
  },
}));

// ---------------------------------------------------------------------------
// The plan
// ---------------------------------------------------------------------------

const ORIGIN = "https://api.example.com";
const USERS = "Users";
const ORDERS = "Orders";
/** The name the panel gives the mock it makes for the request no app mock takes. */
const MADE = "GET /api/berries";
const NAMES = [USERS, ORDERS, MADE] as const;
const URLS = [`${ORIGIN}/api/users`, `${ORIGIN}/api/orders`, `${ORIGIN}/api/berries`] as const;
/** The request no app mock takes, as the unmocked list keys it. */
const UNMOCKED_KEY = `GET ${URLS[2]}`;
const REAL_ANSWER = '{"berry":"cheri"}';
const PANEL_GROUP = "Created in the panel";

type Tab = 0 | 1;
/** 0 and 1 are the app's mocks. 2 is the request no app mock takes, and the mock made for it. */
type Op = 0 | 1 | 2;

type Step = (
  | { by: Tab; kind: "all"; on: boolean }
  | { by: Tab; kind: "ask"; op: Op }
  | { by: Tab; kind: "delay"; op: Op; delay: number }
  | { by: Tab; kind: "delete" }
  | { by: Tab; kind: "error"; op: Op; error: ErrorOverride }
  | { by: Tab; kind: "headers"; op: Op; headers: string | null }
  | { by: Tab; kind: "json"; op: Op; json: string | null }
  | { by: Tab; kind: "make" }
  | { by: Tab; kind: "reset"; op: Op }
  | { by: Tab; kind: "status"; op: Op; status: number | null }
  | { by: Tab; kind: "switch"; op: Op; on: boolean }
  | { by: Tab; kind: "variant"; op: Op; variant: 0 | 1 }
  | { by: Tab; kind: "view"; view: "collapsed" | "filter" | "grouped" | "sort" }
) & {
  /**
   * True when the other tab reads this save together with the next one of the
   * same tab. Only a change to one mock's settings carries it.
   */
  held?: boolean;
};

interface History {
  steps: Step[];
}

const tab = fc.constantFrom<Tab>(0, 1);
const op = fc.constantFrom<Op>(0, 1, 2);
const kind = <Kind extends Step["kind"]>(value: Kind): fc.Arbitrary<Kind> => fc.constant(value);

/** Mostly not: a change is usually read before the next one is made. */
const held = fc.constantFrom(false, false, false, true);

const setting: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ by: tab, held, kind: kind("switch"), on: fc.boolean(), op }),
  fc.record({ by: tab, held, kind: kind("variant"), op, variant: fc.constantFrom<0 | 1>(0, 1) }),
  fc.record({
    by: tab,
    error: fc.constantFrom<ErrorOverride>(null, 500, "networkError"),
    held,
    kind: kind("error"),
    op,
  }),
  fc.record({ by: tab, held, kind: kind("status"), op, status: fc.constantFrom(null, 201, 503) }),
  fc.record({
    by: tab,
    headers: fc.constantFrom(null, '{"x-from":"panel"}'),
    held,
    kind: kind("headers"),
    op,
  }),
  fc.record({
    by: tab,
    held,
    json: fc.constantFrom(null, '{"edited":true}'),
    kind: kind("json"),
    op,
  }),
  fc.record({ by: tab, delay: fc.constantFrom(0, 1), held, kind: kind("delay"), op }),
  fc.record({ by: tab, held, kind: kind("reset"), op })
);

const MAX_STEPS = 8;

const historyArbitrary: fc.Arbitrary<History> = fc.record({
  steps: fc.array(
    fc.oneof(
      { arbitrary: setting, weight: 6 },
      { arbitrary: fc.record({ by: tab, kind: kind("all"), on: fc.boolean() }), weight: 1 },
      {
        arbitrary: fc.record({
          by: tab,
          kind: kind("view"),
          view: fc.constantFrom<"collapsed" | "filter" | "grouped" | "sort">(
            "collapsed",
            "filter",
            "grouped",
            "sort"
          ),
        }),
        weight: 1,
      },
      { arbitrary: fc.record({ by: tab, kind: kind("ask"), op }), weight: 3 },
      { arbitrary: fc.record({ by: tab, kind: kind("make") }), weight: 2 },
      { arbitrary: fc.record({ by: tab, kind: kind("delete") }), weight: 1 }
    ),
    { maxLength: MAX_STEPS, minLength: 1 }
  ),
});

// ---------------------------------------------------------------------------
// The model: what each tab saw, from the plan alone
// ---------------------------------------------------------------------------

const other = (one: Tab): Tab => (one === 0 ? 1 : 0);

/** What the model keeps between steps. None of it is read from the code under test. */
interface World {
  /** True once the mock was deleted at least once. */
  deleted: boolean;
  /** The tab that made the last change of settings, or null before the first. */
  lastWriter: Tab | null;
  /** Whether each tab lists the request no app mock takes as unmocked. */
  listed: [boolean, boolean];
  /** The operations LIVE in each tab. */
  live: [Set<string>, Set<string>];
  /** True while the mock made in the panel exists. */
  made: boolean;
  /** The changes the other tab has not read yet: their saves are read with the next one. */
  unread: Step[];
}

const newWorld = (): World => ({
  deleted: false,
  lastWriter: null,
  listed: [false, false],
  live: [new Set(), new Set()],
  made: false,
  unread: [],
});

const SETTING = "a tab changes the settings of a mock";
const ANSWERED_BACK = "a tab changes a setting after the other tab changed one";
const LIVE_ELSEWHERE = "a tab changes the settings of a mock that is LIVE in the other tab only";
const ALL = "All on or All off is pressed";
const VIEW = "a tab changes how its list is shown";
const MADE_WHILE_LISTED = "a tab makes a mock from a request the other tab lists as unmocked";
const MADE_SETTING = "a tab changes the settings of a mock the other tab made";
const DELETED_WHILE_LIVE = "a tab deletes a mock that is LIVE in the other tab";
const REMADE = "a mock is made again after it was deleted";
const TWO_AT_ONCE = "a tab reads two saves of the other tab at once";
const OPPOSITE = "a tab reads at once that one mock was switched on and another off";
const WITH_DELETE = "a tab reads at once a change of settings and a deleted mock";
const ALL_AND_MORE = "a tab reads at once an override on one mock and All on or All off";

/** Whether the step can be taken in this world: the panel offers nothing else. */
const isLegal = (world: World, step: Step): boolean => {
  if (step.kind === "make") {
    // "Mock this request" is offered for a listed request that has no mock yet.
    return !world.made && world.listed[step.by];
  }
  if (step.kind === "delete") {
    return world.made;
  }
  if (step.kind === "ask" || step.kind === "all" || step.kind === "view") {
    return true;
  }
  return step.op !== 2 || world.made;
};

const isSetting = (step: Step): boolean =>
  step.kind !== "ask" && step.kind !== "make" && step.kind !== "delete" && step.kind !== "view";

/** The states a legal step reaches, read before the step changes the world. */
const statesOf = (world: World, step: Step): string[] => {
  const reader = other(step.by);
  const name = "op" in step ? NAMES[step.op] : "";
  const changes = step.kind !== "ask";
  return [
    isSetting(step) && step.kind !== "all" && SETTING,
    changes && world.lastWriter === reader && ANSWERED_BACK,
    isSetting(step) &&
      world.live[reader].has(name) &&
      !world.live[step.by].has(name) &&
      LIVE_ELSEWHERE,
    step.kind === "all" && ALL,
    step.kind === "view" && VIEW,
    step.kind === "make" && world.listed[reader] && MADE_WHILE_LISTED,
    step.kind === "make" && world.deleted && REMADE,
    isSetting(step) && "op" in step && step.op === 2 && MADE_SETTING,
    step.kind === "delete" && world.live[reader].has(MADE) && DELETED_WHILE_LIVE,
  ].filter((state) => state !== false);
};

/** Takes the step. Project decision, 2026-12-16: what a tab saw is its own and is never synced. */
const advance = (world: World, step: Step): void => {
  if (step.kind === "ask") {
    if (step.op === 2 && !world.made) {
      // README, "Mock from the panel": a request no mock takes is listed as unmocked.
      world.listed[step.by] = true;
    } else {
      // README, Features: an operation is LIVE whether its mock is on or off.
      world.live[step.by].add(NAMES[step.op]);
    }
    return;
  }
  world.lastWriter = step.by;
  if (step.kind === "make") {
    world.made = true;
    // README: a mock made in one tab is made in the other open tabs straight away.
    world.listed = [false, false];
  }
  if (step.kind === "delete") {
    world.made = false;
    world.deleted = true;
    // README: deleting a mock deletes what was kept under its name.
    world.live[0].delete(MADE);
    world.live[1].delete(MADE);
  }
};

/** The plan drops a step the panel does not offer where it stands. */
const resolve = (history: History): History => {
  const world = newWorld();
  const steps = history.steps.filter((step) => {
    const legal = isLegal(world, step);
    if (legal) {
      advance(world, step);
    }
    return legal;
  });
  // A save waits for the next one only when the same tab makes that one: a tab
  // has read the other tab's saves before it changes anything itself.
  return {
    steps: steps.map((step, index) =>
      step.held === undefined
        ? step
        : { ...step, held: step.held && steps[index + 1]?.by === step.by }
    ),
  };
};

/** The states a step reaches by the saves the other tab reads with it. */
const readTogether = (unread: Step[], step: Step): string[] => {
  if (unread.length === 0 || step.held) {
    return [];
  }
  const switched = [...unread, step].filter((one) => one.kind === "switch");
  return [
    TWO_AT_ONCE,
    switched.some((a) => switched.some((b) => a.op !== b.op && a.on !== b.on)) && OPPOSITE,
    step.kind === "delete" && WITH_DELETE,
    step.kind === "all" && unread.some((one) => one.kind !== "switch") && ALL_AND_MORE,
  ].filter((state) => state !== false);
};

/** What a tab saw, as the store holds it. */
interface Own {
  /** Whether an answer of the mock made in the panel is held. */
  captured: boolean;
  listed: boolean;
  live: string[];
}

interface Expectation {
  own: [Own, Own];
  states: string[];
}

const model = (plan: History): Expectation[] => {
  const world = newWorld();
  return plan.steps.map((step): Expectation => {
    const states = [...statesOf(world, step), ...readTogether(world.unread, step)];
    advance(world, step);
    world.unread = step.held ? [...world.unread, step] : [];
    const ownOf = (one: Tab): Own => ({
      // An answer is captured when the mock is registered, in every tab that registers it.
      captured: world.made,
      listed: world.listed[one],
      live: [...world.live[one]].toSorted(),
    });
    return { own: [ownOf(0), ownOf(1)], states };
  });
};

const reached = (
  _plan: History,
  _trace: readonly Observation[],
  expected: Expectation[]
): string[] => [...new Set(expected.flatMap((expectation) => expectation.states))];

// ---------------------------------------------------------------------------
// The driver: two loads of the package, one storage
// ---------------------------------------------------------------------------

type Store = typeof import("./store").useMockStore;

interface OpenTab {
  close: () => Promise<void>;
  /** The tab's `storage` listeners, which a browser calls for another tab's save. */
  heard: EventListener[];
  panel: typeof import("#/msw/panel-mocks");
  registry: typeof import("#/registry/registry").mockRegistry;
  store: Store;
  /** What the tab told its adapters, in order. */
  told: MockUpdateEvent[];
  worker: StandInWorker;
}

const json = (body: Record<string, number[]>) => () => HttpResponse.json(body);

/** Loads the package as a page load does, and starts its worker. */
const openTab = async (): Promise<OpenTab> => {
  vi.resetModules();
  const told: MockUpdateEvent[] = [];
  vi.doMock("#/adapter/event-bus", () => ({
    dispatchMockUpdate: (operationName: string, changeType: MockUpdateEvent["changeType"]) => {
      told.push({ changeType, operationName });
    },
  }));
  const heard: EventListener[] = [];
  const listen = window.addEventListener;
  window.addEventListener = ((
    type: string,
    listener: EventListener,
    options?: AddEventListenerOptions | boolean
  ) => {
    if (type === "storage") {
      heard.push(listener);
    } else {
      listen.call(window, type, listener, options);
    }
  }) as typeof window.addEventListener;
  try {
    const { useMockStore: store } = await import("./store");
    const { mockRegistry: registry, registerRestMocks } = await import("#/registry/registry");
    const panel = await import("#/msw/panel-mocks");
    const { startWorker, stopWorker } = await import("#/msw/worker-manager");
    registerRestMocks(
      {
        operationName: USERS,
        variants: [
          { handler: http.get(URLS[0], json({ users: [1, 2] })), label: "Default" },
          { handler: http.get(URLS[0], json({ users: [] })), label: "Empty" },
        ],
      },
      {
        operationName: ORDERS,
        variants: [
          { handler: http.get(URLS[1], json({ orders: [7] })), label: "Default" },
          { handler: http.get(URLS[1], json({ orders: [] })), label: "Empty" },
        ],
      }
    );
    await startWorker();
    const worker = workers.at(-1);
    if (!worker) {
      throw new Error("startWorker() made no worker");
    }
    return { close: () => stopWorker(), heard, panel, registry, store, told, worker };
  } finally {
    window.addEventListener = listen;
    vi.doUnmock("#/adapter/event-bus");
  }
};

/** Lets what a step started finish: reading a save, and capturing a new mock's answer. */
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 3; turn += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: one turn of the event loop after another
    await new Promise((done) => setImmediate(done));
  }
};

const storageKey = (open: OpenTab): string => String(open.store.persist.getOptions().name);

const savedText = (open: OpenTab): string | null => window.localStorage.getItem(storageKey(open));

const MAX_EXCHANGES = 6;

/** Has the tab hear of a save of the other tab, as many times as there were saves. */
const hear = async (open: OpenTab, times = 1): Promise<void> => {
  for (let time = 0; time < times; time += 1) {
    for (const listener of open.heard) {
      listener(new StorageEvent("storage", { key: storageKey(open) }));
    }
    // biome-ignore lint/performance/noAwaitInLoops: each event is handled before the next arrives
    await settle();
  }
};

/**
 * Delivers each save to the tab that did not make it, as a browser does, until
 * neither tab saves again. Gives the number of saves delivered, or "never"
 * when the tabs are still saving after {@link MAX_EXCHANGES}.
 */
const exchange = async (
  tabs: readonly [OpenTab, OpenTab],
  writer: Tab,
  before: string | null
): Promise<number | "never"> => {
  let last = before;
  let from = writer;
  for (let delivered = 0; delivered <= MAX_EXCHANGES; delivered += 1) {
    const now = savedText(tabs[0]);
    if (now === last) {
      return delivered;
    }
    last = now;
    from = other(from);
    // biome-ignore lint/performance/noAwaitInLoops: each save is read before the next is looked for
    await hear(tabs[from]);
  }
  return "never";
};

interface Runnable {
  run: (args: { request: Request; requestId: string }) => Promise<{ response?: Response } | null>;
}

const NETWORK = "the network";

/** Asks the tab's worker, and says what came back. A request no handler takes goes to the network. */
const send = async (open: OpenTab, url: string): Promise<{ answer: unknown; taken: boolean }> => {
  for (const handler of open.worker.handlers) {
    // biome-ignore lint/performance/noAwaitInLoops: MSW tries handlers one at a time, in order
    const result = await (handler as Runnable).run({
      request: new Request(url),
      requestId: "tabs",
    });
    if (result) {
      const { response } = result;
      if (!response || response.headers.get("x-msw-intention") === "passthrough") {
        return { answer: NETWORK, taken: true };
      }
      if (response.type === "error") {
        return { answer: "a network error", taken: true };
      }
      return {
        answer: {
          body: await response.text(),
          from: response.headers.get("x-from"),
          status: response.status,
        },
        taken: true,
      };
    }
  }
  return { answer: NETWORK, taken: false };
};

/** What the tab answers each of the three requests with. Leaves what the tab saw as it was. */
const answersOf = async (open: OpenTab): Promise<unknown[]> => {
  const { capturedResponseData, seenOperations } = open.store.getState();
  const answers: unknown[] = [];
  for (const url of URLS) {
    // biome-ignore lint/performance/noAwaitInLoops: one request at a time, so a delay is not shared
    answers.push((await send(open, url)).answer);
  }
  open.store.setState({ capturedResponseData, seenOperations });
  return answers;
};

/** Sorts the keys of every object in a value read from JSON, so two copies compare alike. */
const sorted = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sorted);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, sorted(item)])
    );
  }
  return value;
};

interface Settings {
  collapsedGroups: string[];
  filter: string;
  isGrouped: boolean;
  operations: Record<string, Record<string, unknown>>;
  panelMocks: Record<string, unknown>;
  sort: string;
}

/** The settings a tab holds, which are the ones it saves. */
const settingsOf = (open: OpenTab): unknown => {
  const { collapsedGroups, filter, isGrouped, operations, panelMocks, sort } =
    open.store.getState();
  return sorted(
    JSON.parse(
      JSON.stringify({
        collapsedGroups: [...collapsedGroups].toSorted(),
        filter,
        isGrouped,
        operations,
        panelMocks,
        sort,
      })
    )
  );
};

/** The settings storage holds. */
const savedSettings = (open: OpenTab): unknown => {
  const { state } = JSON.parse(savedText(open) ?? '{"state":{}}') as { state: Settings };
  return sorted({ ...state, collapsedGroups: (state.collapsedGroups ?? []).toSorted() });
};

const ownOf = (open: OpenTab): Own => {
  const state = open.store.getState();
  return {
    captured: state.capturedResponseData.has(MADE),
    listed: state.unmockedRequests.has(UNMOCKED_KEY),
    live: [...state.seenOperations].toSorted(),
  };
};

/** The id of the variant that answers for the mock in this tab, as the panel reads it. */
const answering = (open: OpenTab, name: string): string | undefined => {
  const descriptor = open.registry.get(name);
  const config = open.store.getState().operations[name];
  return descriptor && resolveActiveVariant(descriptor, config?.activeVariantId)?.id;
};

const registeredNames = (open: OpenTab): string[] =>
  open.registry.getAll().map((descriptor) => descriptor.operationName);

/** The page of the tab makes the request, and MSW lists it when no handler takes it. */
const ask = async (open: OpenTab, step: Extract<Step, { kind: "ask" }>): Promise<void> => {
  const { taken } = await send(open, URLS[step.op]);
  if (!taken) {
    const state = open.store.getState();
    state.recordUnmockedRequest({ graphql: null, key: UNMOCKED_KEY, method: "GET", url: URLS[2] });
    state.setUnmockedResponse(UNMOCKED_KEY, 200, REAL_ANSWER);
  }
};

const VIEWS: Record<Extract<Step, { kind: "view" }>["view"], (store: Store) => void> = {
  collapsed: (store) => store.getState().toggleGroupCollapsed(PANEL_GROUP),
  filter: (store) =>
    store.getState().setFilter(store.getState().filter === "all" ? "enabled" : "all"),
  grouped: (store) => store.getState().setIsGrouped(!store.getState().isGrouped),
  sort: (store) =>
    store.getState().setSort(store.getState().sort === "default" ? "a-z" : "default"),
};

/** What the panel does for each step, with the store actions and arguments it uses. */
const ACTIONS: {
  [Kind in Step["kind"]]: (open: OpenTab, step: Extract<Step, { kind: Kind }>) => unknown;
} = {
  all: (open, step) =>
    step.on
      ? open.store.getState().enableAll(registeredNames(open))
      : open.store.getState().disableAll(registeredNames(open)),
  ask,
  delay: (open, step) => open.store.getState().setDelay(NAMES[step.op], step.delay),
  delete: (open) => open.panel.deletePanelMock(MADE),
  error: (open, step) => open.store.getState().setErrorOverride(NAMES[step.op], step.error),
  headers: (open, step) =>
    open.store
      .getState()
      .setCustomHeaders(NAMES[step.op], step.headers, answering(open, NAMES[step.op])),
  json: (open, step) =>
    open.store
      .getState()
      .setCustomJsonOverride(NAMES[step.op], step.json, answering(open, NAMES[step.op])),
  make: (open) => open.panel.createPanelMock(UNMOCKED_KEY),
  reset: (open, step) => open.store.getState().resetOverrides(NAMES[step.op]),
  status: (open, step) =>
    open.store
      .getState()
      .setStatusCode(NAMES[step.op], step.status, answering(open, NAMES[step.op])),
  switch: (open, step) => open.store.getState().setEnabled(NAMES[step.op], step.on),
  variant: (open, step) => {
    const ids = open.registry.get(NAMES[step.op])?.variants.map((variant) => variant.id) ?? [];
    open.store.getState().setActiveVariant(NAMES[step.op], ids[step.variant % ids.length] ?? "");
  },
  view: (open, step) => VIEWS[step.view](open.store),
};

const act = (open: OpenTab, step: Step): unknown =>
  (ACTIONS[step.kind] as (open: OpenTab, step: Step) => unknown)(open, step);

type Observe = (checkpoint: string, value: unknown) => void;

/** What is observed in place of the exchange for a save the other tab has not read yet. */
const HELD = "not read yet";

const TABS: readonly Tab[] = [0, 1];

/** Observes what both tabs hold once a step and the saves it caused are done. */
const observeTabs = async (
  tabs: readonly [OpenTab, OpenTab],
  at: number | "start",
  observe: Observe
): Promise<void> => {
  observe(`saved:${at}`, savedSettings(tabs[0]));
  for (const one of TABS) {
    observe(`settings:${at}:${one}`, settingsOf(tabs[one]));
    observe(`own:${at}:${one}`, ownOf(tabs[one]));
    // biome-ignore lint/performance/noAwaitInLoops: one tab at a time, so a delay is not shared
    observe(`answers:${at}:${one}`, await answersOf(tabs[one]));
  }
};

const driver = async (plan: History, observe: Observe): Promise<void> => {
  window.localStorage.clear();
  workers.length = 0;
  const first = await openTab();
  const afterFirst = savedText(first);
  const tabs = [first, await openTab()] as const;
  try {
    await settle();
    await exchange(tabs, 1, afterFirst);
    // A mock that is off leaves every request to the network, whatever else is set.
    const beforeOn = savedText(first);
    first.store.getState().enableAll(registeredNames(first));
    await exchange(tabs, 0, beforeOn);
    await observeTabs(tabs, "start", observe);
    /** The save both tabs have read. */
    let read = savedText(first);
    /** The saves made since, which the other tab has not heard of yet. */
    let unread = 0;
    for (const [index, step] of plan.steps.entries()) {
      const toldBefore = [tabs[0].told.length, tabs[1].told.length] as const;
      // biome-ignore lint/performance/noAwaitInLoops: the steps of a history run in order
      await act(tabs[step.by], step);
      observe(`made:${index}`, settingsOf(tabs[step.by]));
      await settle();
      if (step.held) {
        unread += 1;
        observe(`exchanges:${index}`, HELD);
      } else {
        observe(`exchanges:${index}`, await exchange(tabs, step.by, read));
        // The browser sent one event for each save: the later ones find nothing new.
        await hear(tabs[other(step.by)], unread);
        unread = 0;
        read = savedText(first);
      }
      for (const one of TABS) {
        observe(`told:${index}:${one}`, tabs[one].told.slice(toldBefore[one]));
      }
      await observeTabs(tabs, index, observe);
    }
  } finally {
    // The second tab patched history last, so it puts it back first.
    await tabs[1].close();
    await tabs[0].close();
    window.localStorage.clear();
  }
};

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

const SETTINGS = "the tabs hold the same settings";
const ANSWERS = "the tabs answer alike";
const TOLD = "a tab tells its adapters what another tab changed";
const OWN = "what a tab saw stays in that tab";

const valueAt = (trace: readonly Observation[], checkpoint: string): unknown =>
  trace.find((observation) => observation.checkpoint === checkpoint)?.value;

const firstVerdict = (verdicts: (Verdict | undefined)[]): Verdict =>
  verdicts.find((verdict) => verdict !== undefined) ?? pass;

/** The step before, or the start when there is none. */
const stepBefore = (index: number): number | "start" => (index === 0 ? "start" : index - 1);

const checkSettings = (plan: History, trace: readonly Observation[]): Verdict =>
  firstVerdict(
    plan.steps.flatMap((step, index) => {
      const made = valueAt(trace, `made:${index}`);
      if (valueAt(trace, `exchanges:${index}`) === HELD) {
        return [];
      }
      return [
        valueAt(trace, `exchanges:${index}`) === "never"
          ? violation(
              `exchanges:${index}`,
              "the tabs are still saving over each other after the change",
              SETTINGS
            )
          : undefined,
        differs(
          `settings:${index}:${step.by}`,
          SETTINGS,
          valueAt(trace, `settings:${index}:${step.by}`),
          made,
          "the tab that made the change no longer holds what it held right after making it"
        ),
        differs(
          `settings:${index}:${other(step.by)}`,
          SETTINGS,
          valueAt(trace, `settings:${index}:${other(step.by)}`),
          made,
          "the other tab does not hold the settings of the tab that made the change"
        ),
        differs(
          `saved:${index}`,
          SETTINGS,
          valueAt(trace, `saved:${index}`),
          made,
          "storage does not hold the settings of the tab that made the change"
        ),
      ];
    })
  );

const checkAnswers = (plan: History, trace: readonly Observation[]): Verdict =>
  firstVerdict(
    plan.steps.map((step, index) =>
      valueAt(trace, `exchanges:${index}`) === HELD
        ? undefined
        : differs(
            `answers:${index}:${other(step.by)}`,
            ANSWERS,
            valueAt(trace, `answers:${index}:${other(step.by)}`),
            valueAt(trace, `answers:${index}:${step.by}`),
            "the other tab does not answer as the tab that made the change does"
          )
    )
  );

/**
 * The change each saved field of a mock is announced as. README, "Adapter
 * events": the `MockChangeType` values, one per thing the panel changes.
 */
const TYPE_OF_FIELD: Record<string, string> = {
  activeVariantId: "variant",
  customHeaders: "headers-override",
  customHeadersVariantId: "headers-override",
  customJsonOverride: "json-override",
  customJsonOverrideVariantId: "json-override",
  delay: "delay-override",
  enabled: "toggle",
  errorOverride: "error-override",
  statusCode: "status-override",
  statusCodeVariantId: "status-override",
};

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const operationsOf = (settings: unknown): Settings["operations"] =>
  (settings as Settings | undefined)?.operations ?? {};

/** The mocks whose settings differ between two copies, with the fields that differ. */
const changedMocks = (was: unknown, is: unknown): { fields: string[]; name: string }[] => {
  const [old, now] = [operationsOf(was), operationsOf(is)];
  return [...new Set([...Object.keys(old), ...Object.keys(now)])]
    .map((name) => ({
      fields: Object.keys(TYPE_OF_FIELD).filter(
        (field) => !same(old[name]?.[field], now[name]?.[field])
      ),
      name,
    }))
    .filter((mock) => mock.fields.length > 0);
};

/** What the adapters are owed for the mocks that changed, or what is wrong with what they were told. */
const wrongTelling = (
  changed: { fields: string[]; name: string }[],
  now: unknown,
  told: MockUpdateEvent[]
): string | undefined => {
  if (changed.length === 0) {
    return told.length === 0 ? undefined : "no mock's settings changed and the adapters were told";
  }
  const [event] = told;
  if (told.length !== 1 || !event) {
    return `the adapters were told ${told.length} times for one save`;
  }
  const [only] = changed;
  if (changed.length === 1 && only) {
    if (event.operationName !== only.name) {
      return "one mock changed and the adapters were not told its name";
    }
    return only.fields.some((field) => TYPE_OF_FIELD[field] === event.changeType)
      ? undefined
      : "the change the adapters were told is not one that was made on the mock";
  }
  if (event.operationName !== "*") {
    return "several mocks changed and the adapters were not told all of them at once";
  }
  const switches = new Set(changed.map((mock) => operationsOf(now)[mock.name]?.enabled));
  // Whatever else changed on them: All off after an override is still All off.
  const allSwitched = changed.every((mock) => mock.fields.includes("enabled"));
  if (allSwitched && switches.size === 1) {
    const owed = switches.has(true) ? "enable-all" : "disable-all";
    return event.changeType === owed
      ? undefined
      : "all changed mocks were switched the same way and the adapters were not told so";
  }
  return changed.some((mock) =>
    mock.fields.some((field) => TYPE_OF_FIELD[field] === event.changeType)
  )
    ? undefined
    : "the change the adapters were told for all mocks was made on none of them";
};

const checkTold = (plan: History, trace: readonly Observation[]): Verdict =>
  firstVerdict(
    plan.steps.flatMap((step, index) => {
      const reader = other(step.by);
      const told = (valueAt(trace, `told:${index}:${reader}`) ?? []) as MockUpdateEvent[];
      const now = valueAt(trace, `settings:${index}:${reader}`);
      const changed = changedMocks(valueAt(trace, `settings:${stepBefore(index)}:${reader}`), now);
      const answersChanged = !same(
        valueAt(trace, `answers:${stepBefore(index)}:${reader}`),
        valueAt(trace, `answers:${index}:${reader}`)
      );
      const wrong = wrongTelling(changed, now, told);
      return [
        answersChanged && told.length === 0
          ? violation(
              `told:${index}:${reader}`,
              "what the tab answers changed because of the other tab, and its adapters were not told",
              TOLD
            )
          : undefined,
        wrong === undefined ? undefined : violation(`told:${index}:${reader}`, wrong, TOLD),
      ];
    })
  );

const checkOwn = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation[]
): Verdict =>
  firstVerdict(
    expected.flatMap((expectation, index) =>
      TABS.map((one) =>
        differs(
          `own:${index}:${one}`,
          OWN,
          valueAt(trace, `own:${index}:${one}`),
          expectation.own[one],
          "the tab does not hold exactly what its own page saw"
        )
      )
    )
  );

// ---------------------------------------------------------------------------
// The histories
// ---------------------------------------------------------------------------

const A: Tab = 0;
const B: Tab = 1;

const status = (by: Tab, opIndex: Op, value: number | null): Step => ({
  by,
  held: false,
  kind: "status",
  op: opIndex,
  status: value,
});
const turn = (by: Tab, opIndex: Op, on: boolean): Step => ({
  by,
  held: false,
  kind: "switch",
  on,
  op: opIndex,
});
const asks = (by: Tab, opIndex: Op): Step => ({ by, kind: "ask", op: opIndex });
const makes = (by: Tab): Step => ({ by, kind: "make" });
const deletes = (by: Tab): Step => ({ by, kind: "delete" });
/** The same change, with a save the other tab reads together with the next one. */
const fast = (step: Step): Step => ({ ...step, held: true });

/** The known steps first, then generated ones up to the limit. */
const lead = (steps: Step[], generated: History): History => ({
  steps: [...steps, ...generated.steps.slice(0, MAX_STEPS - steps.length)],
});

const histories = {
  arbitrary: historyArbitrary,
  constructed: [
    {
      build: (generated: History): History => lead([status(A, 0, 503)], generated),
      enters: [SETTING],
      name: "a status override written in one tab",
    },
    {
      // The second tab saves from a copy it read from the first: the first change must still be there.
      build: (generated: History): History =>
        lead([status(A, 0, 503), turn(B, 1, false)], generated),
      enters: [ANSWERED_BACK],
      name: "a change in one tab, then one in the other",
    },
    {
      build: (generated: History): History =>
        lead([asks(B, 0), turn(A, 0, false), status(A, 0, 503)], generated),
      enters: [LIVE_ELSEWHERE],
      name: "a change to a mock that is LIVE in the other tab",
    },
    {
      build: (generated: History): History =>
        lead(
          [
            { by: A, kind: "all", on: false },
            { by: B, kind: "all", on: true },
          ],
          generated
        ),
      enters: [ALL],
      name: "All off in one tab, All on in the other",
    },
    {
      build: (generated: History): History =>
        lead([{ by: A, kind: "view", view: "filter" }], generated),
      enters: [VIEW],
      name: "a filter chosen in one tab",
    },
    {
      build: (generated: History): History => lead([asks(A, 2), asks(B, 2), makes(A)], generated),
      enters: [MADE_WHILE_LISTED],
      name: "a mock made in one tab while both list its request",
    },
    {
      build: (generated: History): History =>
        lead([asks(A, 2), makes(A), status(B, 2, 503)], generated),
      enters: [MADE_SETTING],
      name: "a status override on a mock the other tab made",
    },
    {
      build: (generated: History): History =>
        lead([asks(A, 2), makes(A), asks(B, 2), deletes(A)], generated),
      enters: [DELETED_WHILE_LIVE],
      name: "a mock deleted in one tab while it is LIVE in the other",
    },
    {
      // The second mock must not start from what was saved for the first.
      build: (generated: History): History =>
        lead(
          [asks(A, 2), makes(A), status(B, 2, 503), deletes(B), asks(B, 2), makes(B)],
          generated
        ),
      enters: [REMADE],
      name: "a mock made again in the other tab after it was deleted",
    },
    {
      build: (generated: History): History =>
        lead([fast(status(A, 0, 503)), status(A, 1, 201)], generated),
      enters: [TWO_AT_ONCE],
      name: "two overrides on two mocks, read at once",
    },
    {
      build: (generated: History): History =>
        lead([turn(A, 1, false), fast(turn(A, 0, false)), turn(A, 1, true)], generated),
      enters: [OPPOSITE],
      name: "one mock switched off and another on, read at once",
    },
    {
      // The save the other tab reads has no settings for the deleted mock at all.
      build: (generated: History): History =>
        lead([asks(A, 2), makes(A), fast(turn(A, 0, false)), deletes(A)], generated),
      enters: [WITH_DELETE],
      name: "a mock switched off and another deleted, read at once",
    },
    {
      // One mock changed in two ways and the other in one: both were switched off.
      build: (generated: History): History =>
        lead(
          [
            fast({ by: A, error: 500, held: false, kind: "error", op: 0 }),
            { by: A, kind: "all", on: false },
          ],
          generated
        ),
      enters: [ALL_AND_MORE],
      name: "an error forced on one mock and All off, read at once",
    },
  ],
  fixed: [
    {
      history: {
        steps: [turn(A, 0, false), turn(A, 1, false), { by: B, kind: "all", on: true }, asks(A, 0)],
      } satisfies History,
      name: "two mocks switched off one by one, then All on in the other tab",
    },
    {
      history: {
        steps: [
          { by: A, held: false, kind: "variant", op: 0, variant: 1 },
          status(A, 0, 201),
          { by: B, held: false, kind: "variant", op: 0, variant: 0 },
          { by: A, held: false, kind: "reset", op: 0 },
        ],
      } satisfies History,
      name: "an override written for a variant the other tab then leaves",
    },
    {
      history: {
        steps: [asks(B, 2), makes(B), { by: A, kind: "all", on: false }, deletes(A)],
      } satisfies History,
      name: "a mock the other tab made, All off, then deleted",
    },
    {
      history: {
        steps: [asks(A, 2), makes(A), { by: A, kind: "all", on: false }, deletes(A)],
      } satisfies History,
      name: "a mock made, All off, then deleted in the same tab",
    },
    {
      history: {
        steps: [
          asks(A, 2),
          makes(A),
          { by: A, kind: "all", on: false },
          deletes(A),
          { by: A, held: false, kind: "variant", op: 0, variant: 0 },
        ],
      } satisfies History,
      name: "a variant written after a mock was deleted while off",
    },
  ],
  fixedSeeds: [20_261_216],
  runs: 40,
  states: [
    SETTING,
    ANSWERED_BACK,
    LIVE_ELSEWHERE,
    ALL,
    VIEW,
    MADE_WHILE_LISTED,
    MADE_SETTING,
    DELETED_WHILE_LIVE,
    REMADE,
    TWO_AT_ONCE,
    OPPOSITE,
    WITH_DELETE,
    ALL_AND_MORE,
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

/** A copy of the settings with one mock's field set. */
const withField =
  (name: string, field: string, value: unknown) =>
  (current: unknown): unknown => {
    const settings = current as Settings;
    return {
      ...settings,
      operations: {
        ...settings.operations,
        [name]: { ...settings.operations[name], [field]: value },
      },
    };
  };

const SYNC_AUTHORITY =
  'README, Features, Persisted State: "All settings (enabled mocks, variants, overrides, filters) and the mocks created in the panel persist across page refreshes, including for mocks registered later by lazily loaded routes, and stay in sync across open tabs: a mock changed in one tab answers with the change in the others, and their adapters refetch."';

// ---------------------------------------------------------------------------
// The laws
// ---------------------------------------------------------------------------

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "settings:0:1", withField(USERS, "statusCode", null)),
      history: { constructed: "a status override written in one tab" },
      law: SETTINGS,
      name: "a tab that does not take the other tab's change",
    },
    {
      corrupt: (trace) => rewrite(trace, "settings:1:1", withField(USERS, "statusCode", null)),
      history: { constructed: "a change in one tab, then one in the other" },
      law: SETTINGS,
      name: "a tab that saves its older copy over the other tab's change",
    },
    {
      corrupt: (trace) => rewrite(trace, "saved:0", withField(USERS, "statusCode", null)),
      history: { constructed: "a status override written in one tab" },
      law: SETTINGS,
      name: "a change that storage does not hold",
    },
    {
      corrupt: (trace) => rewrite(trace, "exchanges:0", () => "never"),
      history: { constructed: "a status override written in one tab" },
      law: SETTINGS,
      name: "two tabs that keep saving over each other",
    },
    {
      corrupt: (trace) => rewrite(trace, "settings:3:1", withField(MADE, "enabled", true)),
      history: { constructed: "a mock deleted in one tab while it is LIVE in the other" },
      law: SETTINGS,
      name: "a tab that keeps the settings of a mock the other tab deleted",
    },
  ],
  check: checkSettings,
  driver,
  histories,
  id: "tabs-hold-the-same-settings",
  law: {
    authority: `${SYNC_AUTHORITY} Project decision, 2026-12-16: the settings are shared between tabs through the saved state, and a tab that reads a save does everything a change made in that tab would do.`,
    limits:
      "Two tabs, with steps that run one after another: two saves at the same instant are not driven. A save may wait for the next save of the same tab and be read with it; nothing is judged while it waits, and a tab never changes a setting before it has read the other tab's saves. Both tabs register the same mocks. A tab opened after the changes is a page load, which this oracle does not drive.",
    statement:
      "For every sequence of changes made in either of two open tabs, after each change and once every save has been read by the other tab: the exchange of saves has ended, and both tabs and storage hold the settings the tab that made the change held right after making it.",
  },
  model,
  owns: ["src/store/updates-between.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "answers:0:1", () => [NETWORK, NETWORK, NETWORK]),
      history: { constructed: "a status override written in one tab" },
      law: ANSWERS,
      name: "a tab that goes on answering as before the other tab's change",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "answers:3:1", (current) => [
          ...(current as unknown[]).slice(0, 2),
          { body: REAL_ANSWER, from: null, status: 200 },
        ]),
      history: { constructed: "a mock deleted in one tab while it is LIVE in the other" },
      law: ANSWERS,
      name: "a tab that goes on answering with a mock the other tab deleted",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "answers:2:1", (current) => [
          ...(current as unknown[]).slice(0, 2),
          NETWORK,
        ]),
      history: { constructed: "a mock made in one tab while both list its request" },
      law: ANSWERS,
      name: "a tab that does not answer with a mock the other tab made",
    },
  ],
  check: checkAnswers,
  driver,
  histories,
  id: "tabs-answer-alike",
  law: {
    authority: SYNC_AUTHORITY,
    limits:
      "Three requests are asked of each tab after every step: one for each of the two app mocks and one for the request the panel-made mock takes. Only that both tabs answer alike is judged; what an override does to an answer belongs to the response oracle. An answer is compared by its status, its body and one header.",
    statement:
      "For every sequence of changes made in either of two open tabs, after each change and once every save has been read by the other tab, each tab answers every request with the same status, body and headers as the other tab, or leaves it to the network as the other tab does.",
  },
  model,
  owns: ["src/store/updates-between.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "told:0:1", () => []),
      history: { constructed: "a status override written in one tab" },
      law: TOLD,
      name: "a tab that takes a change and tells its adapters nothing",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:0:1", () => [
          { changeType: "status-override", operationName: ORDERS },
        ]),
      history: { constructed: "a status override written in one tab" },
      law: TOLD,
      name: "a tab that names another mock than the one that changed",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:0:1", () => [{ changeType: "toggle", operationName: USERS }]),
      history: { constructed: "a status override written in one tab" },
      law: TOLD,
      name: "a tab that tells a change that was not made",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:0:1", (current) => [
          ...(current as MockUpdateEvent[]),
          ...(current as MockUpdateEvent[]),
        ]),
      history: { constructed: "a status override written in one tab" },
      law: TOLD,
      name: "a tab that tells its adapters twice for one save",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:0:1", () => [{ changeType: "toggle", operationName: USERS }]),
      history: { constructed: "All off in one tab, All on in the other" },
      law: TOLD,
      name: "a tab that names one mock when several changed",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:1:0", () => [{ changeType: "disable-all", operationName: "*" }]),
      history: { constructed: "All off in one tab, All on in the other" },
      law: TOLD,
      name: "a tab that tells All off when the other tab pressed All on",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:0:1", () => [{ changeType: "toggle", operationName: USERS }]),
      history: { constructed: "a filter chosen in one tab" },
      law: TOLD,
      name: "a tab that tells its adapters when only the view changed",
    },
    {
      corrupt: (trace) => rewrite(trace, "told:3:1", () => []),
      history: { constructed: "a mock deleted in one tab while it is LIVE in the other" },
      law: TOLD,
      name: "a tab that stops answering with a deleted mock and tells its adapters nothing",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:1:1", () => [{ changeType: "toggle", operationName: "*" }]),
      history: { constructed: "two overrides on two mocks, read at once" },
      law: TOLD,
      name: "a tab that tells a switch when two status overrides were written",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:1:1", (current) => [
          ...(current as MockUpdateEvent[]),
          { changeType: "status-override", operationName: ORDERS },
        ]),
      history: { constructed: "two overrides on two mocks, read at once" },
      law: TOLD,
      name: "a tab that tells its adapters again at the second event of two saves",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:2:1", () => [{ changeType: "enable-all", operationName: "*" }]),
      history: { constructed: "one mock switched off and another on, read at once" },
      law: TOLD,
      name: "a tab that tells All on when one mock was switched on and another off",
    },
    {
      corrupt: (trace) => rewrite(trace, "told:3:1", () => []),
      history: { constructed: "a mock switched off and another deleted, read at once" },
      law: TOLD,
      name: "a tab that tells nothing when a switch and a deleted mock are read at once",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "told:1:1", () => [{ changeType: "error-override", operationName: "*" }]),
      history: { constructed: "an error forced on one mock and All off, read at once" },
      law: TOLD,
      name: "a tab that tells a forced error when all mocks were switched off",
    },
  ],
  check: checkTold,
  driver,
  histories,
  id: "tabs-tell-their-adapters-what-another-tab-changed",
  law: {
    authority: `${SYNC_AUTHORITY} README, API reference: ALL_OPERATIONS is the name "carried by bulk enable-all / disable-all events, and by the one event sent when another tab changed several mocks". onMockUpdate JSDoc: called when a mock changes "in this tab or in another one".`,
    limits:
      "What the tab that made the change tells its own adapters is not judged: the panel's own controls do that. When a mock changed in several ways, or several mocks changed in different ways, any change that was made passes.",
    statement:
      "For every sequence of changes made in either of two open tabs, each time the other tab reads what was saved, whether one save or several at once, its adapters are told nothing when no mock's settings changed there, and exactly once when some did: the changed mock by name with a change that was made on it, or all mocks (*) when several changed, as enable-all or disable-all when all of them were switched on or all of them switched off, whatever else changed on them, and otherwise with a change that was made on one of them. Whenever what the other tab answers changed, its adapters were told.",
  },
  model,
  owns: ["src/store/updates-between.ts"],
  reached,
  resolve,
});

oracleProperty<History, Expectation[]>({
  calibrations: [
    {
      corrupt: (trace) =>
        rewrite(trace, "own:2:0", (current) => ({ ...(current as Own), live: [USERS] })),
      history: { constructed: "a change to a mock that is LIVE in the other tab" },
      law: OWN,
      name: "a LIVE mark that shows up in a tab whose page did not ask",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "own:2:1", (current) => ({ ...(current as Own), live: [] })),
      history: { constructed: "a change to a mock that is LIVE in the other tab" },
      law: OWN,
      name: "a LIVE mark that a change in the other tab removes",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "own:2:1", (current) => ({ ...(current as Own), listed: true })),
      history: { constructed: "a mock made in one tab while both list its request" },
      law: OWN,
      name: "a request still listed as unmocked after the other tab mocked it",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "own:3:1", (current) => ({ ...(current as Own), live: [MADE] })),
      history: { constructed: "a mock deleted in one tab while it is LIVE in the other" },
      law: OWN,
      name: "a LIVE mark left for a mock the other tab deleted",
    },
    {
      corrupt: (trace) =>
        rewrite(trace, "own:3:1", (current) => ({ ...(current as Own), captured: true })),
      history: { constructed: "a mock deleted in one tab while it is LIVE in the other" },
      law: OWN,
      name: "a captured answer left for a mock the other tab deleted",
    },
  ],
  check: checkOwn,
  driver,
  histories,
  id: "tabs-keep-what-they-saw",
  law: {
    authority:
      'README, Features, Persisted State: "What a tab saw is its own: its LIVE badges, the answers it captured and its list of unmocked requests are not shared with other tabs." README, Mock from the panel: "A mock made or deleted in one tab is made or deleted in the app\'s other open tabs straight away", and "Deleting a mock deletes its settings with it". Project decision, 2026-12-16: LIVE marks, captured answers and the unmocked list are per tab and never synced; a deleted mock is forgotten in every tab.',
    limits:
      "Of the captured answers only whether one is held for the panel-made mock is observed. The unmocked list is one request. A request is asked of the stand-in worker, and listed by this file when no handler takes it, as MSW's own events would have it listed.",
    statement:
      "For every sequence of requests and changes in either of two open tabs, after each step a tab holds a LIVE mark for exactly the mocks its own page asked for, lists the request no mock takes exactly when its own page asked it and no tab has mocked it since, and holds a captured answer of the panel-made mock exactly while that mock exists; a mock deleted in either tab has no LIVE mark and no captured answer in any tab.",
  },
  model,
  owns: ["src/store/updates-between.ts"],
  reached,
  resolve,
});
