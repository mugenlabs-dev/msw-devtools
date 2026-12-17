import { mockStore } from "@mugenlabs/msw-devtools";

/** How long a request may wait on the real API before its card gives up. */
export const LIVE_API_TIMEOUT_MS = 10_000;

/** The real API did not answer in time. Callers check for it to skip their retries. */
export class LiveApiTimeoutError extends Error {
  constructor() {
    super("The live API did not answer. Switch this mock on in the panel to get a mocked answer.");
  }
}

/** A mock that is on waits out its delay before it answers, so the longest one is added to the limit. */
const longestMockDelay = () =>
  Math.max(
    0,
    ...Object.values(mockStore.getState().operations)
      .filter((operation) => operation.enabled)
      .map((operation) => operation.delay)
  );

/**
 * Demo fetches opt out of the HTTP cache so a passthrough cannot replay a mock body,
 * and give up on an API that does not answer so a card does not load forever.
 */
export const playgroundFetch: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, LIVE_API_TIMEOUT_MS + longestMockDelay());
  const abortWithCaller = () => controller.abort(init?.signal?.reason);
  if (init?.signal?.aborted) {
    abortWithCaller();
  }
  init?.signal?.addEventListener("abort", abortWithCaller, { once: true });

  try {
    return await fetch(input, { ...init, cache: "no-store", signal: controller.signal });
  } catch (error) {
    throw timedOut ? new LiveApiTimeoutError() : error;
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener("abort", abortWithCaller);
  }
};
