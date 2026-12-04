import test from "node:test";
import assert from "node:assert/strict";
import { createUiBridge } from "../../src/ui/createUiBridge.js";
import { createStore } from "../../src/game/core/createStore.js";
import { createObstacleView } from "../../src/game/tactical/createTacticalMap.js";

test("HUD publishes one final interaction prompt per frame, without clearing a continuing supply prompt", () => {
  const store = createStore({ prompt: "", promptProgress: 0 });
  const touch = [];
  const bridge = createUiBridge({
    shell: createStore({ settings: {} }),
    hud: store,
  });
  const hud = bridge.createHud({
    events: { on() {} },
    input: { setPrompt: (value) => touch.push(value) },
  });
  let notifications = 0;
  store.subscribe(() => notifications++);
  for (let n = 0; n < 3; n++) {
    hud.setPrompt(null); // campaign relinquishes the interaction
    hud.setPrompt("Mở trạm tiếp tế 01");
    hud.update(0.001);
  }
  assert.equal(notifications, 1);
  assert.deepEqual(touch, [true]);
  assert.equal(store.getSnapshot().prompt, "Mở trạm tiếp tế 01");
  hud.setPrompt("Mở trạm tiếp tế 01", 0.5);
  hud.update(0.001);
  assert.equal(store.getSnapshot().promptProgress, 0.5);
  assert.equal(notifications, 2);
  hud.setPrompt(null);
  hud.update(0.001);
  assert.equal(store.getSnapshot().prompt, "");
  assert.equal(store.getSnapshot().promptProgress, 0);
  assert.deepEqual(touch, [true, false]);
  hud.setPrompt("Ngắt trạm A", 0.2);
  hud.update(0.001);
  hud.reset();
  assert.equal(store.getSnapshot().prompt, "");
  assert.equal(store.getSnapshot().promptProgress, 0);
  assert.deepEqual(touch, [true, false, true, false]);
});

test("small-map scenery includes crossing rectangles and negative coordinates, caches stationary views and retains the full overview", () => {
  const obstacles = [
    { id: "inside", x: -10, z: -10, w: 2, d: 2 },
    { id: "crossing", x: -60, z: 0, w: 50, d: 2 },
    { id: "edge", x: 24, z: 0, w: 3, d: 2 },
    { id: "far", x: 80, z: 80, w: 3, d: 3 },
    { id: "next-tile", x: 27, z: 0, w: 1, d: 2 },
  ];
  const view = createObstacleView(obstacles);
  const first = view({ x: -22, z: -22, size: 44 }, false);
  assert.deepEqual(
    first.map((b) => b.id),
    ["inside", "crossing", "edge"],
  );
  assert.equal(view({ x: -21.5, z: -21.5, size: 44 }, false), first);
  const moved = view({ x: -17, z: -22, size: 44 }, false);
  assert.notEqual(moved, first);
  assert.ok(moved.some((b) => b.id === "next-tile"));
  assert.equal(view({ x: -100, z: -100, size: 200 }, true), obstacles);
  assert.equal(view({ x: -17, z: -22, size: 44 }, false), moved);
  assert.deepEqual(view({ x: 500, z: 500, size: 44 }, false), []);
});
