import { useMockStore } from "#/store/store";

/**
 * The operations requested since the user's last press, while that press has
 * not been followed by a page change yet. Null when no press is waiting.
 */
let requestedSincePress: Set<string> | null = null;

/**
 * Marks an operation LIVE. The devtools handler calls this when MSW hands it a
 * request, so the LIVE list follows MSW's own matching on either major: the
 * operation whose handler MSW picked is the one marked, and a request that no
 * registered handler takes marks nothing.
 *
 * Document navigations and form submissions use mode "navigate". MSW 3
 * surfaces them as HTTP frames; skipping them keeps the LIVE list for
 * XHR/fetch mocks only.
 */
export const trackOperationRequest = (operationName: string, request: Request): void => {
  if (request.mode === "navigate") {
    return;
  }
  requestedSincePress?.add(operationName);
  useMockStore.getState().markOperationSeen(operationName);
};

// ---------------------------------------------------------------------------
// SPA navigation detection: a page change starts a new LIVE list
// ---------------------------------------------------------------------------

let restoreNavigation: (() => void) | null = null;

/** The route a hash router keeps in the hash, as in `#/users` or `#!/users`, without its query. */
const HASH_ROUTE = /^#!?(?<route>\/[^?]*)/u;

/**
 * The page the URL names: its pathname, and the route of a hash router, which
 * keeps the pathname for every page. A hash that names a place on the page
 * (`#pricing`) is not a route. The root route is the page with no hash:
 * a hash router that adds `#/` when it starts has not changed page.
 */
const currentPage = (): string => {
  const { hash, pathname } = window.location;
  const route = HASH_ROUTE.exec(hash)?.groups?.route ?? "/";
  return route === "/" ? pathname : `${pathname}#${route}`;
};

const setupNavigationListener = (): void => {
  if (typeof window === "undefined") {
    return;
  }

  // Routers call replaceState for scroll positions, query strings and state
  // updates. Only a change of page starts a new LIVE list.
  let lastPage = currentPage();
  const pageChanged = (): boolean => {
    const page = currentPage();
    const changed = page !== lastPage;
    lastPage = page;
    return changed;
  };

  // Back, forward and a link to another hash: the browser has changed the URL
  // before popstate fires, so nothing the new page asks for can have been
  // requested earlier.
  const onPopState = (): void => {
    if (pageChanged()) {
      requestedSincePress = null;
      useMockStore.getState().clearSeenOperations();
    }
  };

  // The app moved to another page itself. A router with loaders, or a page
  // that fetches while it renders, requests the new page's data before it
  // changes the URL. Those requests follow the press that started the move, so
  // they belong to the new page and stay LIVE. Everything else is dropped.
  const onAppNavigation = (): void => {
    if (pageChanged()) {
      const kept = requestedSincePress;
      requestedSincePress = null;
      useMockStore.setState({ seenOperations: new Set(kept) });
    }
  };

  const onPress = (): void => {
    requestedSincePress = new Set();
  };

  // Capture phase: a press counts even when the page stops it from bubbling.
  window.addEventListener("pointerdown", onPress, true);
  window.addEventListener("keydown", onPress, true);
  window.addEventListener("popstate", onPopState);

  // Monkey-patch pushState/replaceState to detect SPA navigations. The
  // originals are kept as they are, so teardown puts back the same functions.
  const { pushState: originalPushState, replaceState: originalReplaceState } = history;

  history.pushState = (...args) => {
    originalPushState.apply(history, args);
    onAppNavigation();
  };

  history.replaceState = (...args) => {
    originalReplaceState.apply(history, args);
    onAppNavigation();
  };

  restoreNavigation = () => {
    window.removeEventListener("pointerdown", onPress, true);
    window.removeEventListener("keydown", onPress, true);
    window.removeEventListener("popstate", onPopState);
    history.pushState = originalPushState;
    history.replaceState = originalReplaceState;
    requestedSincePress = null;
    restoreNavigation = null;
  };
};

/**
 * @internal — Restores the patched history methods and removes the popstate
 * and press listeners installed by the operation tracker. Called before
 * re-setup and by `stopWorker()`. Not part of the public API.
 */
export const teardownOperationTracker = (): void => {
  restoreNavigation?.();
};

// ---------------------------------------------------------------------------
// Public setup
// ---------------------------------------------------------------------------

/**
 * Listens for SPA navigation events to start a new LIVE list when the page
 * changes, and for presses, so requests a navigation makes before it changes
 * the URL stay on the new page's list. Requests are tracked by the devtools
 * handlers themselves, through {@link trackOperationRequest}.
 */
export const setupOperationTracker = (): void => {
  // Tear down any previous listeners before re-installing, so a worker
  // reset/restart doesn't leak the monkey-patch.
  teardownOperationTracker();
  setupNavigationListener();
};
