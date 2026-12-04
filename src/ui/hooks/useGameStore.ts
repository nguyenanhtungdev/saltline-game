import { useSyncExternalStore } from "react";
export function useGameStore<T>(store: {
  subscribe: (callback: () => void) => () => void;
  getSnapshot: () => T;
}): T {
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}
