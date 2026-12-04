import * as THREE from "three";
import { SUN, SKY, pickQuality } from "./config.js";
import { createEventBus } from "./events.js";
import { createRandom } from "./random.js";
import { FALLBACK_SYSTEMS } from "./math.js";
import { Lifetime } from "./Lifetime.js";
import { disposeScene } from "./disposeScene.js";
import { createRenderer } from "../rendering/renderer.js";
import { createMaterials } from "../materials/proceduralMaterials.js";
import { createPhysics } from "../physics/physics.js";
import { createPropFactory } from "../entities/propLibrary.js";
import { createInput } from "../input/input.js";
import { createPlayer } from "../entities/player.js";
import { createCombat } from "../systems/combat.js";
import { createEffects } from "../systems/effects.js";
import { createAudio } from "../audio/audio.js";
import { createEquipment } from "../equipment/createEquipment.js";
import { createTacticalMap } from "../tactical/createTacticalMap.js";
import { addWorldDetails } from "../world/addWorldDetails.js";
import { createArsenal } from "../weapons/createArsenal.js";
import { createEnemies } from "../entities/enemies.js";
import { createHud } from "../adapters/ui.js";
import { createNetworkActors } from "../network/createNetworkActors.js";
import { createNetworkMatch } from "../network/createNetworkMatch.js";
import { createMissionFlow } from "../missions/missionFlow.js";
import { createSupplies } from "../supplies/createSupplies.js";

function resetLighting() {
  SUN.dir.set(0.916, 0.225, 0.331).normalize();
  SUN.color.setRGB(1, 0.72, 0.42);
  SUN.intensity = 9;
  SKY.zenith.setRGB(0.055, 0.085, 0.13);
  SKY.horizon.setRGB(0.95, 0.55, 0.28);
  SKY.horizonAway.setRGB(0.16, 0.22, 0.3);
  SKY.fog.setRGB(0.42, 0.47, 0.52);
}

/** One session owns one renderer, scene, input set, event bus and audio context. */
export async function createGameSession({
  dom,
  definition,
  params,
  ui,
  signal,
  onProgress,
  network = null,
}) {
  const lifecycle = new Lifetime();
  const context = {
    THREE,
    dom,
    definition,
    params: { ...params, map: definition.id },
    ui,
    network: definition.multiplayerOnly ? network : null,
    lifecycle,
    events: createEventBus(),
    rng: createRandom(+(params.seed || 4207)),
    time: { t: 0, dt: 0, frame: 0, real: 0 },
    quality: pickQuality(params.q || ui.settings.quality),
    polar: definition.theme === "polar",
  };
  let disposed = false,
    disposeResult = null;
  const session = {
    context,
    frames: 0,
    fps: 0,
    advance: null,
    stop() {
      context.renderer?.setAnimationLoop(null);
    },
    async dispose() {
      if (disposed) return disposeResult;
      disposed = true;
      session.stop();
      context.input?.setGameplay(false);
      context.input?.exitLock();
      context.events.clear();
      context.enemies?.clear();
      context.ground?.dispose?.();
      context.render?.dispose?.();
      disposeResult = disposeScene(context.scene);
      context.mats?.dispose?.();
      lifecycle.dispose();
      dom.touchRoot.replaceChildren();
      dom.root.classList.remove("polar-theme", "is-touch");
      if (context.audio?.ctx && context.audio.ctx.state !== "closed")
        await context.audio.ctx.close().catch(() => {});
      return disposeResult;
    },
    stats() {
      return {
        ...context.render?.stats(),
        fps: +session.fps.toFixed(1),
        frames: session.frames,
        state: context.game?.state,
        map: definition.id,
        listeners: lifecycle.listenerResources,
        timers: lifecycle.pendingTimers,
      };
    },
  };
  async function stage(label, progress, work, property) {
    signal.throwIfAborted();
    onProgress({ label, progress });
    await new Promise((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
    const value = await work();
    if (property) {
      context[property] = value;
      if (property === "render")
        Object.assign(context, {
          renderer: value.renderer,
          scene: value.scene,
          camera: value.camera,
          viewCamera: value.viewCamera,
        });
    }
    signal.throwIfAborted();
    return value;
  }
  try {
    // Canvas signs must use the same Vietnamese font subsets as the React UI.
    if (document.fonts?.load) {
      await Promise.allSettled(
        [
          '700 20px "Big Shoulders Display"',
          '800 20px "Big Shoulders Display"',
          '600 20px "Barlow Condensed"',
          '400 20px "IBM Plex Mono"',
        ].map((font) =>
          document.fonts.load(
            font,
            "SALTLINE ĐẶC NHIỆM Ắ Ằ Ẳ Ẵ Ặ Ế Ề Ể Ễ Ệ Ố Ồ Ổ Ỗ Ộ Ớ Ờ Ở Ỡ Ợ Ứ Ừ Ử Ữ Ự Ỳ Ỷ Ỹ Ỵ",
          ),
        ),
      );
      signal.throwIfAborted();
    }
    resetLighting();
    dom.root.dataset.theme = definition.theme;
    dom.root.dataset.mode = definition.multiplayerOnly ? "multiplayer" : "solo";
    definition.configure?.(context);
    context.render = await stage(
      "Đang khởi tạo hình ảnh",
      0.05,
      () => createRenderer(context),
      "render",
    );
    Object.assign(context, {
      renderer: context.render.renderer,
      scene: context.render.scene,
      camera: context.render.camera,
      viewCamera: context.render.viewCamera,
    });
    context.mats = await stage(
      "Đang tải bề mặt vật thể",
      0.15,
      () => createMaterials(context),
      "mats",
    );
    context.physics = createPhysics(context);
    context.props = createPropFactory(context);
    context.input = createInput(context);
    context.level = await stage(
      "Đang dựng " + definition.name,
      0.33,
      () => definition.createLevel(context),
      "level",
    );
    context.backdrop = await stage(
      "Đang dựng cảnh nền",
      0.48,
      () => definition.createBackdrop(context),
      "backdrop",
    );
    context.ground = await stage(
      definition.theme === "polar" ? "Đang tạo tuyết rơi" : "Đang tạo mưa",
      0.58,
      () => definition.createGround(context),
      "ground",
    );
    context.worldDetails = addWorldDetails(context);
    context.physics.build();
    context.fx = await stage(
      "Đang tải hiệu ứng chiến đấu",
      0.66,
      () => createEffects(context),
      "fx",
    );
    context.audio = await stage(
      "Đang tải âm thanh",
      0.7,
      () => (params.noaudio ? FALLBACK_SYSTEMS.audio() : createAudio(context)),
      "audio",
    );
    context.player = createPlayer(context);
    context.combat = createCombat(context);
    context.weapon = await stage(
      "Đang chuẩn bị vũ khí",
      0.78,
      () => createArsenal(context),
      "weapon",
    );
    context.equipment = createEquipment(context);
    context.enemies = await stage(
      "Đang bố trí lực lượng địch",
      0.85,
      () =>
        definition.multiplayerOnly
          ? createNetworkActors(context)
          : createEnemies(context),
      "enemies",
    );
    context.hud = createHud(context);
    context.game = definition.multiplayerOnly
      ? createNetworkMatch(context)
      : createMissionFlow(context);
    if (!definition.multiplayerOnly) context.supplies = createSupplies(context);
    context.tactical = createTacticalMap(context);
    await stage("Đang hoàn thiện khung cảnh", 0.94, () =>
      context.render.onLevelReady(),
    );
    context.ground.update(0);
    ui.applySettings(context);
    signal.throwIfAborted();
    let last = performance.now(),
      average = 0,
      wetness = 1;
    const update = (name, dt) => context[name]?.update?.(dt);
    const step = (dt, render = true) => {
      if (disposed || signal.aborted) return;
      Object.assign(context.time, {
        dt,
        t: context.time.t + dt,
        real: performance.now() / 1000,
        frame: context.time.frame + 1,
      });
      try {
        update("input", dt);
        const running =
          context.game.update(dt) !== false &&
          !["title", "paused"].includes(context.game.state);
        if (running) {
          update("player", dt);
          context.equipment.update(dt, true);
          update("weapon", dt);
          if (!definition.multiplayerOnly) update("enemies", dt);
        }
        if (definition.multiplayerOnly) {
          if (!running) context.equipment.update(dt, false);
          update("enemies", dt);
        }
        if (context.weapon.setWetness) {
          const point = context.camera.position;
          const inside = context.level.interiorBoxes?.some(
            (box) =>
              point.x > box.min.x &&
              point.x < box.max.x &&
              point.z > box.min.z &&
              point.z < box.max.z &&
              point.y < box.max.y,
          );
          wetness +=
            ((context.polar ? 0.02 : inside ? 0.3 : 1) - wetness) *
            Math.min(1, dt * (inside ? 0.25 : 0.6));
          context.weapon.setWetness(wetness);
        }
        if (context.game.state !== "paused")
          for (const name of ["fx", "ground", "level", "backdrop", "mats"])
            update(name, dt);
        update("audio", dt);
        update("hud", dt);
        if (render) context.render.frame(dt);
        context.input.endFrame();
        session.frames++;
      } catch (error) {
        session.stop();
        ui.reportError(error);
      }
    };
    session.advance = (ms) => {
      if (
        definition.multiplayerOnly ||
        !Number.isFinite(ms) ||
        ms < 0 ||
        ms > 10000
      )
        return;
      session.stop();
      for (let remaining = ms / 1000; remaining > 1e-8;) {
        const dt = Math.min(1 / 60, remaining);
        step(dt, false);
        remaining -= dt;
      }
      context.render.frame(1 / 60);
    };
    context.renderer.setAnimationLoop(() => {
      if (disposed || signal.aborted) return;
      const now = performance.now(),
        real = (now - last) / 1000;
      last = now;
      average = average ? average * 0.95 + real * 0.05 : real;
      session.fps = average ? 1 / average : 0;
      step(Math.min(real, 0.05));
    });
    onProgress({ label: "Sẵn sàng", progress: 1 });
    return session;
  } catch (error) {
    await session.dispose();
    throw error;
  }
}
