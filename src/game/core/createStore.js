/** @template {object} T @param {T} initial */
export function createStore(initial) {
  let snapshot = initial;
  const listeners = new Set();
  return {
    getSnapshot: () => snapshot,
    /** @param {()=>void} listener */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** @param {Partial<T>} patch */
    patch(patch) {
      if (
        Object.keys(patch).every((key) => Object.is(snapshot[key], patch[key]))
      )
        return;
      snapshot = { ...snapshot, ...patch };
      for (const listener of [...listeners]) listener();
    },
    get subscriberCount() {
      return listeners.size;
    },
  };
}
