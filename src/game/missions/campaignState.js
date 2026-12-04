import {
  CAMPAIGN_VERSION,
  CAMPAIGN_ORDER,
  getCampaignChapter,
} from "./campaignCatalog.js";
export const CAMPAIGN_SAVE_KEY = "saltline.campaign.v1";
export function createStageState(index = 0) {
  return { index, elapsed: 0, interaction: 0, started: false };
}
/** One stage consumes one frame; surplus time cannot skip the next stage. */
export function tickStage(state, stage, input, dt) {
  if (!stage || !input.alive || !(dt > 0)) return false;
  if (stage.kind === "reach") return !!input.near;
  if (stage.kind === "relays") return input.relays >= 3;
  if (stage.kind === "extract") return false;
  if (
    stage.kind === "interact" ||
    (stage.kind === "upload" && !state.started)
  ) {
    const seconds = stage.kind === "upload" ? 1.6 : stage.seconds;
    state.interaction =
      input.interacting && input.near
        ? Math.min(seconds, state.interaction + dt)
        : Math.max(0, state.interaction - dt * 1.5);
    if (state.interaction + 1e-8 < seconds) return false;
    if (stage.kind === "interact") return true;
    state.started = true;
    return false;
  }
  if (input.near) state.elapsed = Math.min(stage.seconds, state.elapsed + dt);
  if (state.elapsed + 1e-8 >= stage.seconds) {
    state.elapsed = stage.seconds;
    return true;
  }
  return false;
}
function emptySave() {
  return { version: CAMPAIGN_VERSION, completed: {}, checkpoints: {} };
}
export function validateCampaignSave(raw) {
  const save = emptySave();
  if (!raw || raw.version !== CAMPAIGN_VERSION) return save;
  for (const id of CAMPAIGN_ORDER) {
    const record = raw.completed?.[id];
    if (record && Number.isFinite(record.time) && record.time >= 0) {
      save.completed[id] = {
        time: Math.min(record.time, 86400),
        intel: !!record.intel,
        rating:
          typeof record.rating === "string"
            ? record.rating.slice(0, 40)
            : "Đạt yêu cầu",
      };
    }
    const cp = raw.checkpoints?.[id],
      chapter = getCampaignChapter(id);
    if (
      !cp ||
      !Number.isInteger(cp.index) ||
      cp.index <= 0 ||
      cp.index >= chapter.stages.length
    )
      continue;
    if (
      !Array.isArray(cp.pos) ||
      cp.pos.length !== 3 ||
      !cp.pos.every(Number.isFinite) ||
      !Number.isFinite(cp.time) ||
      cp.time < 0
    )
      continue;
    const relays = [
      ...new Set(
        (Array.isArray(cp.relays) ? cp.relays : []).filter((id) =>
          ["relay_a", "relay_b", "relay_c"].includes(id),
        ),
      ),
    ];
    if (
      cp.index > chapter.stages.findIndex((stage) => stage.kind === "relays") &&
      relays.length !== 3
    )
      continue;
    save.checkpoints[id] = {
      index: cp.index,
      pos: cp.pos.map((n) => Math.max(-1000, Math.min(1000, n))),
      yaw: Number.isFinite(cp.yaw) ? cp.yaw : 0,
      time: Math.min(cp.time, 86400),
      relays,
      intel: !!cp.intel,
    };
  }
  return save;
}
export function createCampaignSave(storage) {
  let value = emptySave(),
    available = !!storage;
  try {
    value = validateCampaignSave(
      JSON.parse(storage?.getItem(CAMPAIGN_SAVE_KEY) || "null"),
    );
  } catch {
    available = false;
  }
  const persist = () => {
    try {
      if (storage) storage.setItem(CAMPAIGN_SAVE_KEY, JSON.stringify(value));
      else available = false;
    } catch {
      available = false;
    }
  };
  return {
    get available() {
      return available;
    },
    get value() {
      return value;
    },
    checkpoint(id, checkpoint) {
      value.checkpoints[id] = checkpoint;
      value = validateCampaignSave(value);
      persist();
    },
    clearCheckpoint(id) {
      delete value.checkpoints[id];
      persist();
    },
    complete(id, result) {
      const old = value.completed[id];
      value.completed[id] = {
        time: old ? Math.min(old.time, result.time) : result.time,
        rating: old && old.time < result.time ? old.rating : result.rating,
        intel: !!(old?.intel || result.intel),
      };
      delete value.checkpoints[id];
      persist();
    },
  };
}
