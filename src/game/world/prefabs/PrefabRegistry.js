/** Reusable static construction templates. Dynamic actors belong to entities/. */
export class PrefabRegistry {
  #factories = new Map();
  register(id, factory) {
    if (!id || typeof factory !== "function")
      throw new TypeError("A prefab needs an id and factory");
    if (this.#factories.has(id))
      throw Error(`Prefab already registered: ${id}`);
    this.#factories.set(id, factory);
    return this;
  }
  create(id, context, kit, options = {}) {
    const factory = this.#factories.get(id);
    if (!factory) throw Error(`Unknown prefab: ${id}`);
    return factory(context, kit, options);
  }
  get ids() {
    return [...this.#factories.keys()];
  }
}
