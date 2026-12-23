import type { SetupWorker } from "msw/browser";

import { mockRegistry } from "#/registry/registry";
import type { MockOperationDescriptor } from "#/registry/types";
import { useMockStore } from "#/store/store";

import { installedHandlerFor } from "./create-handler";
import { setupOperationTracker, teardownOperationTracker } from "./operation-tracker";
import { restorePanelMocks, syncPanelMocks } from "./panel-mocks";
import { watchUnmockedRequests } from "./unmocked-requests";

let worker: SetupWorker | null = null;
let started = false;
/**
 * The start or the stop asked for last, while it runs. At most one is set: each
 * waits for the one asked for before it, so the last call decides.
 */
let starting: Promise<SetupWorker> | null = null;
let stopping: Promise<void> | null = null;
let unsubscribeFromRegistry: (() => void) | null = null;
let stopWatchingUnmocked: (() => void) | null = null;
/** Options of the call that started the worker, to spot later calls whose options are ignored. */
let startOptions: WorkerOptions | undefined;
/** The handlers the devtools installed, as opposed to ones the app added with `worker.use()`. */
let devtoolsHandlers = new Set<unknown>();
/** The registry's list those handlers were made from. The registry makes a new one on every change. */
let installedMocks: readonly MockOperationDescriptor[] = [];

export interface WorkerOptions {
  /** Behavior for unhandled requests. Default: 'bypass' */
  onUnhandledRequest?: "bypass" | "warn" | "error";
  /** Suppress MSW console logging. Default: true */
  quiet?: boolean;
  /** Custom path to the service worker script. Default: '/mockServiceWorker.js' */
  serviceWorkerUrl?: string;
}

const initializeWorker = async (options?: WorkerOptions): Promise<SetupWorker> => {
  const { setupWorker } = await import("msw/browser");
  const descriptors = mockRegistry.getAll();
  const handlers = descriptors.map(installedHandlerFor);
  devtoolsHandlers = new Set(handlers);
  installedMocks = descriptors;

  const instance = setupWorker(...handlers);
  stopWatchingUnmocked?.();
  stopWatchingUnmocked = watchUnmockedRequests(instance);
  const onUnhandled = options?.onUnhandledRequest ?? "bypass";

  // MSW 2 reads `onUnhandledRequest`; MSW 3 renamed it to `onUnhandledFrame`
  // and ignores the old key. Pass both so the public WorkerOptions API works
  // on either major without the caller branching.
  await instance.start({
    onUnhandledFrame: onUnhandled,
    onUnhandledRequest: onUnhandled,
    quiet: options?.quiet ?? true,
    serviceWorker: {
      url: options?.serviceWorkerUrl ?? "/mockServiceWorker.js",
    },
  } as Parameters<SetupWorker["start"]>[0]);

  return instance;
};

const syncAndTrack = (): void => {
  const descriptors = mockRegistry.getAll();
  useMockStore.getState().syncWithRegistry(descriptors.map((d) => d.operationName));
  setupOperationTracker();
};

const activateWorker = (): void => {
  started = true;
  useMockStore.getState().setWorkerStatus("active");
  syncAndTrack();
  // Mocks registered after start (route-level or code-split registrations)
  // need their handlers installed on the running worker too.
  unsubscribeFromRegistry?.();
  const unsubscribeRefresh = mockRegistry.subscribe(refreshHandlers);
  // A saved GraphQL mock made in the panel can only be built once the app has
  // registered a GraphQL mock, which may happen after the worker started.
  const unsubscribeRestore = mockRegistry.subscribe(restorePanelMocks);
  // Another tab that deletes a panel-made mock, or makes one, changes the saved set.
  const unsubscribeSync = useMockStore.subscribe((state, previous) => {
    if (state.panelMocks !== previous.panelMocks) {
      syncPanelMocks();
    }
  });
  unsubscribeFromRegistry = () => {
    unsubscribeRefresh();
    unsubscribeRestore();
    unsubscribeSync();
  };
  // Nothing followed the registry or the saved mocks while the worker was
  // starting: take in what changed since its handlers were built.
  syncPanelMocks();
  if (mockRegistry.getAll() !== installedMocks) {
    refreshHandlers();
  }
};

const warnIfOptionsIgnored = (options: WorkerOptions | undefined): void => {
  if (options && JSON.stringify(options) !== JSON.stringify(startOptions)) {
    console.warn(
      "msw-devtools: startWorker() was called with options after the worker had already started, so they were ignored. Call startWorker(options) before the devtools plugin mounts."
    );
  }
};

const launchWorker = async (
  options: WorkerOptions | undefined,
  earlierStop: Promise<void> | null
): Promise<SetupWorker> => {
  if (earlierStop) {
    await earlierStop.catch(() => undefined);
  }
  try {
    useMockStore.getState().setWorkerStatus("starting");
    restorePanelMocks();
    const instance = await initializeWorker(options);
    worker = instance;
    activateWorker();
    return instance;
  } catch (caughtError: unknown) {
    useMockStore
      .getState()
      .setWorkerStatus(
        "error",
        caughtError instanceof Error ? caughtError.message : String(caughtError)
      );
    throw caughtError;
  }
};

/**
 * Starts the MSW service worker with a handler for every registered mock, and
 * resolves with it. `createMswDevToolsPlugin` calls it when the panel mounts,
 * so call it yourself only to pass options or to start before the panel does.
 * A later call resolves with the same worker, and its options are ignored with
 * a warning. A call made while `stopWorker()` is finishing starts a new worker
 * once it has.
 */
export const startWorker = (options?: WorkerOptions): Promise<SetupWorker> => {
  // Reuse the in-flight start so concurrent callers don't each create a worker.
  if (starting) {
    warnIfOptionsIgnored(options);
    return starting;
  }
  if (started && worker && !stopping) {
    warnIfOptionsIgnored(options);
    return Promise.resolve(worker);
  }

  startOptions = options;
  const run = launchWorker(options, stopping);
  const settle = (): void => {
    if (starting === run) {
      starting = null;
    }
  };
  run.then(settle, settle);
  starting = run;
  stopping = null;
  return run;
};

/** Returns the current MSW worker instance, or `null` before `startWorker()` resolves. */
export const getWorker = (): SetupWorker | null => worker;

const shutWorkerDown = async (earlierStart: Promise<SetupWorker> | null): Promise<void> => {
  if (earlierStart) {
    // Let an in-flight start settle so we never leave a half-initialised worker.
    await earlierStart.catch(() => undefined);
  }
  unsubscribeFromRegistry?.();
  unsubscribeFromRegistry = null;
  teardownOperationTracker();
  stopWatchingUnmocked?.();
  stopWatchingUnmocked = null;
  // MSW 3's stop() returns a Promise; MSW 2 returns void. Always await.
  await worker?.stop();
  worker = null;
  started = false;
  // Nothing is intercepted from here on, so no operation is LIVE and no
  // request is seen going unmocked.
  useMockStore.getState().clearSeenOperations();
  useMockStore.getState().clearUnmockedRequests();
  useMockStore.getState().setWorkerStatus("idle");
};

/**
 * Stops the MSW service worker started by {@link startWorker} and tears down
 * everything the devtools attached to it: the registry subscription, the
 * request tracker and the SPA navigation patch. The LIVE list and the list of
 * unmocked requests are emptied, since nothing is intercepted while the worker
 * is stopped. Registered mocks and persisted configuration are kept, so a
 * later `startWorker()` picks up where it left off.
 */
export const stopWorker = (): Promise<void> => {
  if (stopping) {
    return stopping;
  }
  const run = shutWorkerDown(starting);
  const settle = (): void => {
    if (stopping === run) {
      stopping = null;
    }
  };
  run.then(settle, settle);
  stopping = run;
  starting = null;
  return run;
};

/**
 * @internal — Refresh handlers when registry changes.
 * Called automatically when descriptors are registered or unregistered after
 * initial startup. Not part of the public API.
 */
export const refreshHandlers = (): void => {
  if (!worker) {
    return;
  }
  // resetHandlers() also drops handlers the app added with worker.use(), so
  // put those back in front of the devtools handlers, in the same order.
  const appHandlers = worker.listHandlers().filter((handler) => !devtoolsHandlers.has(handler));
  const descriptors = mockRegistry.getAll();
  const handlers = descriptors.map(installedHandlerFor);
  devtoolsHandlers = new Set(handlers);
  installedMocks = descriptors;
  worker.resetHandlers(...handlers);
  if (appHandlers.length > 0) {
    worker.use(...appHandlers);
  }
  useMockStore.getState().syncWithRegistry(descriptors.map((d) => d.operationName));
};
