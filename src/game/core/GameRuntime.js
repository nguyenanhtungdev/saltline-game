import { createGameSession } from "./GameSession.js";
import { getMap } from "../world/mapRegistry.js";

/** Serializes boot/disposal so StrictMode and rapid mission changes cannot overlap renderers. */
export class GameRuntime {
  /** @type {any} Three.js systems are incrementally migrated JavaScript. */
  active = null;
  pending = null;
  queue = Promise.resolve();
  errors = [];
  completed = [];
  constructor(stores, ui, params = {}, network = /** @type {any} */ (null)) {
    Object.assign(this, { stores, ui, params, network });
  }
  mount(dom, mapId) {
    this.pending?.abort();
    this.active?.stop();
    const controller = new AbortController();
    this.pending = controller;
    this.stores.shell.patch({
      phase: "loading",
      error: null,
      screen: "title",
      panel: null,
      supply: null,
      campaign: null,
      loading: { label: "Đang chuẩn bị nhiệm vụ", progress: 0 },
    });
    this.stores.hud.patch({ visible: false, campaign: null });
    this.queue = this.queue
      .catch(() => {})
      .then(async () => {
        if (this.active) {
          this.completed.push(await this.active.dispose());
          this.completed = this.completed.slice(-20);
          this.active = null;
        }
        if (controller.signal.aborted) return;
        try {
          const session = await createGameSession({
            dom,
            definition: getMap(mapId),
            params: this.params,
            ui: this.ui,
            network: this.network,
            signal: controller.signal,
            onProgress: (loading) => {
              if (!controller.signal.aborted)
                this.stores.shell.patch({ loading });
            },
          });
          if (controller.signal.aborted) {
            await session.dispose();
            return;
          }
          this.active = session;
          this.stores.shell.patch({ phase: "ready" });
          if (
            this.params.autostart &&
            !session.context.definition.multiplayerOnly
          )
            session.context.game.start({ skipIntro: true });
        } catch (error) {
          if (controller.signal.aborted) return;
          this.errors.push(String(error?.stack || error));
          this.ui.reportError(error);
        }
      });
    return () => {
      controller.abort();
      if (this.pending === controller) {
        this.active?.stop();
        this.queue = this.queue
          .catch(() => {})
          .then(async () => {
            if (this.active) {
              this.completed.push(await this.active.dispose());
              this.completed = this.completed.slice(-20);
              this.active = null;
            }
          });
      }
    };
  }
}
