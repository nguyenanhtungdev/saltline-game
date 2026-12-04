import test from "node:test";
import assert from "node:assert/strict";
import {
  CAMPAIGN_ORDER,
  getCampaignChapter,
  CAMPAIGN_VERSION,
} from "../../src/game/missions/campaignCatalog.js";
import {
  createStageState,
  tickStage,
  validateCampaignSave,
  createCampaignSave,
  CAMPAIGN_SAVE_KEY,
} from "../../src/game/missions/campaignState.js";
const input = { alive: true, near: true, interacting: true, relays: 0 };
const run = (state, stage, seconds, frame = 0.05, change = {}) => {
  let done = false;
  for (let t = 0; t < seconds - 1e-8; t += frame)
    if (
      tickStage(
        state,
        stage,
        { ...input, ...change },
        Math.min(frame, seconds - t),
      )
    )
      done = true;
  return done;
};
test("three connected chapters contain eighteen actual objectives and optional story evidence", () => {
  const kinds = new Set();
  CAMPAIGN_ORDER.forEach((id, index) => {
    const c = getCampaignChapter(id);
    assert.equal(c.chapter, index + 1);
    assert.equal(c.next, CAMPAIGN_ORDER[index + 1] || null);
    assert.equal(c.stages.length, 6);
    assert.equal(new Set(c.stages.map((s) => s.id)).size, 6);
    assert.equal(c.stages.at(-1).kind, "extract");
    assert.ok(c.intel.text.length > 30);
    c.stages.forEach((s) => {
      kinds.add(s.kind);
      assert.ok(s.title && s.hint);
      if (s.kind !== "relays" && s.kind !== "extract") assert.ok(s.anchor);
    });
  });
  assert.deepEqual([...kinds].sort(), [
    "defend",
    "extract",
    "interact",
    "reach",
    "relays",
    "upload",
  ]);
});
test("interactions require a living player, proximity and sustained input", () => {
  const stage = getCampaignChapter("breakwater").stages[0],
    state = createStageState();
  assert.equal(run(state, stage, 4, 0.05, { near: false }), false);
  assert.equal(state.interaction, 0);
  assert.equal(run(state, stage, 2), false);
  assert.equal(run(state, stage, 2, 0.05, { interacting: false }), false);
  assert.equal(state.interaction, 0);
  assert.equal(run(state, stage, 4, 0.05, { alive: false }), false);
  assert.equal(run(state, stage, 3), true);
  assert.equal(state.index, 0);
});
test("automatic uploads start separately, pause outside and resume without losing received data", () => {
  const stage = getCampaignChapter("breakwater").stages[3],
    state = createStageState();
  run(state, stage, 3, 0.05, { interacting: false });
  assert.equal(state.started, false);
  assert.equal(state.elapsed, 0);
  run(state, stage, 1.6);
  assert.equal(state.started, true);
  assert.equal(state.elapsed, 0);
  assert.equal(run(state, stage, 8, 0.05, { interacting: false }), false);
  const elapsed = state.elapsed;
  run(state, stage, 40, 0.05, { near: false, interacting: false });
  assert.equal(state.elapsed, elapsed);
  run(state, stage, 40, 0.05, { alive: false });
  assert.equal(state.elapsed, elapsed);
  assert.equal(run(state, stage, 10, 0.05, { interacting: false }), true);
  assert.equal(state.elapsed, 18);
});
test("holdout time is deterministic across frame rates and cannot advance while outside", () => {
  const stage = getCampaignChapter("polar").stages[4];
  for (const frame of [1 / 60, 0.02, 0.05]) {
    const state = createStageState();
    assert.equal(run(state, stage, 50, frame, { near: false }), false);
    assert.equal(run(state, stage, 31, frame), false);
    assert.equal(run(state, stage, 1, frame), true);
    assert.equal(state.elapsed, 32);
  }
});
test("relay and extraction gates cannot be bypassed by holding interaction", () => {
  const relays = getCampaignChapter("berth4").stages[2],
    extract = getCampaignChapter("berth4").stages[5],
    state = createStageState();
  assert.equal(tickStage(state, relays, { ...input, relays: 2 }, 0.05), false);
  assert.equal(tickStage(state, relays, { ...input, relays: 3 }, 0.05), true);
  assert.equal(run(state, extract, 20), false);
});
test("save validation rejects corrupt checkpoints, invalid coordinates and inconsistent relay progress", () => {
  const checkpoint = {
    index: 4,
    pos: [1, 0, 2],
    yaw: 0,
    time: 20,
    relays: ["relay_a", "relay_b", "relay_c"],
    intel: true,
  };
  assert.deepEqual(validateCampaignSave(null).checkpoints, {});
  const validate = (cp) =>
    validateCampaignSave({
      version: CAMPAIGN_VERSION,
      checkpoints: { berth4: cp },
    }).checkpoints;
  for (const bad of [
    { ...checkpoint, index: 99 },
    { ...checkpoint, index: 0 },
    { ...checkpoint, pos: [NaN, 0, 1] },
    { ...checkpoint, relays: ["relay_a"] },
  ])
    assert.deepEqual(validate(bad), {});
  assert.deepEqual(validate(checkpoint).berth4.relays, checkpoint.relays);
});
test("checkpoints survive storage reload; finishing records best time, evidence and clears the checkpoint", () => {
  const data = new Map(),
    storage = {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
    };
  const save = createCampaignSave(storage);
  save.checkpoint("berth4", {
    index: 1,
    pos: [1, 0, 2],
    time: 12,
    relays: [],
    intel: false,
  });
  assert.equal(createCampaignSave(storage).value.checkpoints.berth4.index, 1);
  save.complete("berth4", { time: 120, rating: "Tốt", intel: true });
  save.complete("berth4", { time: 200, rating: "Đạt yêu cầu", intel: false });
  const loaded = createCampaignSave(storage);
  assert.equal(loaded.value.checkpoints.berth4, undefined);
  assert.equal(loaded.value.completed.berth4.time, 120);
  assert.equal(loaded.value.completed.berth4.intel, true);
  assert.ok(data.has(CAMPAIGN_SAVE_KEY));
});
test("blocked storage preserves session progress without crashing gameplay", () => {
  const save = createCampaignSave({
    getItem() {
      throw Error("blocked");
    },
    setItem() {
      throw Error("quota");
    },
  });
  assert.equal(save.available, false);
  assert.doesNotThrow(() =>
    save.checkpoint("berth4", {
      index: 1,
      pos: [1, 0, 2],
      time: 12,
      relays: [],
      intel: true,
    }),
  );
  assert.equal(save.value.checkpoints.berth4.index, 1);
  assert.doesNotThrow(() =>
    save.complete("berth4", { time: 99, rating: "Khá", intel: true }),
  );
  assert.equal(save.value.completed.berth4.intel, true);
});
