import { Vector3 } from "three";
import { getCampaignChapter, CAMPAIGN_ORDER } from "./campaignCatalog.js";
import {
  createStageState,
  tickStage,
  createCampaignSave,
} from "./campaignState.js";
import { createCampaignWorld } from "./campaignWorld.js";

export function createCampaign(G, { run, reinforce }) {
  const chapter = getCampaignChapter(G.definition.id);
  let storage;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const save = createCampaignSave(storage),
    world = createCampaignWorld(G, chapter);
  let state = createStageState(),
    intel = false,
    intelProgress = 0,
    complete = false,
    protectedFor = 0;
  let elapsedPublish = 0,
    lastShell = "",
    begun = false,
    waves = new Set();
  const target = new Vector3();
  const stage = () => chapter.stages[state.index];
  const distance = (point) =>
    Math.hypot(point.x - G.player.pos.x, point.z - G.player.pos.z);
  const point = () =>
    stage().kind === "extract"
      ? G.level.extraction.pos
      : world.anchors[stage().id];
  function canInteract(pos) {
    if (!pos || distance(pos) > 2.2 || Math.abs(pos.y - G.player.pos.y) > 2.5)
      return false;
    const d = distance(pos),
      dx = pos.x - G.player.pos.x,
      dz = pos.z - G.player.pos.z;
    if (
      d > 0.9 &&
      (dx * G.player.forward.x + dz * G.player.forward.z) /
        (d *
          Math.max(0.2, Math.hypot(G.player.forward.x, G.player.forward.z))) <
        0.4
    )
      return false;
    target.copy(pos).y += 0.85;
    return G.physics.lineOfSight(G.player.eye, target);
  }
  function snapshot() {
    const step = stage(),
      cp = save.value.checkpoints[chapter.id];
    const progress =
      step.kind === "relays"
        ? run().cut / 3
        : step.kind === "upload" || step.kind === "defend"
          ? state.elapsed / step.seconds
          : step.kind === "interact"
            ? state.interaction / step.seconds
            : 0;
    const here = point();
    return {
      chapterId: chapter.id,
      chapter: chapter.chapter,
      title: chapter.title,
      totalChapters: CAMPAIGN_ORDER.length,
      stageIndex: state.index,
      totalStages: chapter.stages.length,
      stageTitle: step.title,
      kind: step.kind,
      hint: step.hint,
      progress: Math.min(1, progress),
      remaining:
        step.seconds && ["upload", "defend"].includes(step.kind)
          ? Math.ceil(Math.max(0, step.seconds - state.elapsed))
          : null,
      inZone: here ? distance(here) <= (step.radius || 3) : true,
      started: state.started,
      checkpointAvailable: !!cp,
      checkpointStage: cp ? chapter.stages[cp.index].title : "",
      completed: complete,
      completedMaps: Object.keys(save.value.completed),
      intelFound: intel,
      intelTotal: CAMPAIGN_ORDER.filter((id) => save.value.completed[id]?.intel)
        .length,
      saveAvailable: save.available,
    };
  }
  function publish(force = false) {
    const view = snapshot();
    G.hud.setCampaign(view);
    const signature = JSON.stringify([
      view.stageIndex,
      view.checkpointAvailable,
      view.checkpointStage,
      view.completed,
      view.completedMaps,
      view.intelFound,
      view.saveAvailable,
    ]);
    if (force || signature !== lastShell) {
      G.ui.setCampaign(view);
      lastShell = signature;
    }
  }
  function checkpoint() {
    if (state.index <= 0 || complete) return;
    save.checkpoint(chapter.id, {
      index: state.index,
      pos: G.player.pos.toArray(),
      yaw: G.player.yaw,
      time: run().time,
      relays: run()
        .relays.filter((r) => r.cut)
        .map((r) => r.id),
      intel,
    });
  }
  function announce() {
    const step = stage();
    G.hud.clearRadio();
    G.hud.radio(step.radio, 6);
    G.hud.setObjective(step.title);
    G.events.emit("mission:stage", {
      chapter: chapter.id,
      stage: step.id,
      index: state.index,
    });
    world.sync(state.index, intel);
    waves.clear();
    publish(true);
  }
  const api = {
    chapter,
    world,
    save,
    get state() {
      return state;
    },
    get current() {
      return stage();
    },
    get canExtract() {
      return stage().kind === "extract";
    },
    get checkpoint() {
      return save.value.checkpoints[chapter.id] || null;
    },
    markers(relays) {
      const step = stage(),
        markers = [];
      if (step.kind === "relays")
        for (const relay of relays.filter((r) => !r.cut))
          markers.push({
            id: relay.id,
            short: relay.short,
            pos: relay.o.pos,
            label: relay.o.label,
            kind: "relay",
          });
      else
        markers.push({
          id: step.id,
          short:
            step.kind === "extract"
              ? "RÚT"
              : step.kind === "defend"
                ? "GIỮ"
                : step.kind === "upload"
                  ? "PHÁT"
                  : "NV",
          label: step.title,
          pos: point(),
          kind: step.kind,
        });
      if (!intel && distance(world.anchors.intel) < 18)
        markers.push({
          id: "intel",
          short: "HS",
          label: chapter.intel.title,
          pos: world.anchors.intel,
          kind: "intel",
        });
      return markers;
    },
    begin() {
      if (!begun) {
        begun = true;
        announce();
      }
    },
    reset(resume = false) {
      const cp = resume ? api.checkpoint : null;
      if (!resume) save.clearCheckpoint(chapter.id);
      state = createStageState(cp?.index || 0);
      intel = !!cp?.intel;
      intelProgress = 0;
      complete = false;
      protectedFor = cp ? 3 : 0;
      begun = false;
      waves.clear();
      world.sync(state.index, intel);
      publish(true);
      return cp;
    },
    update(dt) {
      world.update(G.time.t);
      if (protectedFor > 0) {
        protectedFor = Math.max(0, protectedFor - dt);
        G.player.invulnerable = protectedFor > 0;
      }
      const step = stage(),
        pos = point();
      let ownsPrompt = step.kind !== "relays";
      const optional =
        !intel &&
        canInteract(world.anchors.intel) &&
        (!canInteract(pos) || distance(world.anchors.intel) < distance(pos));
      if (ownsPrompt) G.hud.setPrompt(null);
      if (optional) {
        ownsPrompt = true;
        intelProgress = G.input.down("interact")
          ? Math.min(1, intelProgress + dt / 1.5)
          : Math.max(0, intelProgress - dt);
        G.hud.setPrompt("Thu thập hồ sơ phụ", intelProgress);
        if (intelProgress >= 1) {
          intel = true;
          world.sync(state.index, true);
          G.player.heal(35);
          G.weapon.addAmmo(60);
          checkpoint();
          G.hud.clearRadio();
          G.hud.radio(chapter.intel.text, 9);
          G.hud.message("ĐÃ TÌM THẤY HỒ SƠ · +35 MÁU · +60 ĐẠN DỰ TRỮ", 4);
          G.hud.setPrompt(null);
          publish(true);
        }
      } else intelProgress = Math.max(0, intelProgress - dt);
      const near = pos
        ? distance(pos) <= (step.radius || 3) &&
          Math.abs(pos.y - G.player.pos.y) < 3.5
        : false;
      const usable =
        !optional &&
        canInteract(pos) &&
        (step.kind === "interact" ||
          (step.kind === "upload" && !state.started));
      if (usable) {
        ownsPrompt = true;
        G.hud.setPrompt(
          step.action,
          state.interaction / (step.kind === "upload" ? 1.6 : step.seconds),
        );
      }
      if (step.kind === "defend" && near) {
        const wave = state.elapsed >= step.seconds * 0.5 ? 1 : 0;
        if (!waves.has(wave)) {
          waves.add(wave);
          reinforce();
        }
      }
      if (
        tickStage(
          state,
          step,
          {
            alive: G.player.alive,
            near,
            interacting: usable && G.input.down("interact"),
            relays: run().cut,
          },
          dt,
        )
      ) {
        const old = step.id;
        state = createStageState(state.index + 1);
        checkpoint();
        G.player.heal(15);
        G.hud.setPrompt(null);
        announce();
        G.hud.message(
          `CHỐT LƯU · CHẶNG ${state.index + 1}/${chapter.stages.length}`,
          3,
        );
        G.events.emit("mission:stageCompleted", { id: old });
      }
      elapsedPublish += dt;
      if (elapsedPublish >= 0.1) {
        elapsedPublish = 0;
        publish();
      }
      return ownsPrompt;
    },
    restorePosition(cp) {
      const pos = new Vector3().fromArray(cp.pos);
      if (!G.physics.nav.isWalkable(pos.x, pos.z))
        pos.copy(G.level.playerStart.pos);
      G.player.reset({ pos, yaw: cp.yaw });
      G.player.invulnerable = true;
    },
    finish(result) {
      complete = true;
      save.complete(chapter.id, { ...result, intel });
      world.sync(chapter.stages.length, intel);
      publish(true);
    },
  };
  world.sync(0, false);
  publish(true);
  return api;
}
