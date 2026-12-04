export function createEventBus() {
  const listeners = new Map();
  const off = (event, handler) => {
    const set = listeners.get(event);
    set?.delete(handler);
    if (!set?.size) listeners.delete(event);
  };
  return {
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(handler);
      return () => off(event, handler);
    },
    off,
    emit(event, payload) {
      for (const handler of [...(listeners.get(event) || [])]) handler(payload);
    },
    clear() {
      listeners.clear();
    },
    get listenerCount() {
      return [...listeners.values()].reduce((sum, set) => sum + set.size, 0);
    },
  };
}
