/** Own listeners, timers and other resources for exactly one game session. */
export class Lifetime {
  #cleanups = [];
  #timers = new Set();
  disposed = false;
  defer(cleanup) {
    if (this.disposed) cleanup();
    else this.#cleanups.push(cleanup);
    return cleanup;
  }
  listen(target, event, handler, options) {
    if (this.disposed) return () => {};
    target.addEventListener(event, handler, options);
    const remove = () => target.removeEventListener(event, handler, options);
    this.defer(remove);
    return remove;
  }
  timeout(callback, delay = 0) {
    if (this.disposed) return 0;
    const id = setTimeout(() => {
      this.#timers.delete(id);
      if (!this.disposed) callback();
    }, delay);
    this.#timers.add(id);
    return id;
  }
  get listenerResources() {
    return this.#cleanups.length;
  }
  get pendingTimers() {
    return this.#timers.size;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    for (const cleanup of this.#cleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch (error) {
        console.error("Session cleanup failed", error);
      }
    }
  }
}
