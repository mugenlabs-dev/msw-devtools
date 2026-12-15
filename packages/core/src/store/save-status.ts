/**
 * Whether the last write of the panel's settings to the browser's storage
 * failed. Kept out of the store: the store writes after every change, and a
 * change made from inside a failed write would write again.
 */
let failed = false;
const listeners = new Set<() => void>();

export const saveStatus = {
  hasFailed: (): boolean => failed,
  set: (next: boolean): void => {
    if (next === failed) {
      return;
    }
    failed = next;
    for (const listener of listeners) {
      listener();
    }
  },
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
