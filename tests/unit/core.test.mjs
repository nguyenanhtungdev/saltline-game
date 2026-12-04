import test from "node:test";
import assert from "node:assert/strict";
import { Lifetime } from "../../src/game/core/Lifetime.js";
import { createEventBus } from "../../src/game/core/events.js";
import { createStore } from "../../src/game/core/createStore.js";
import { createRandom } from "../../src/game/core/random.js";
import {
  validateSettings,
  loadSettings,
} from "../../src/game/adapters/settings.js";
import { PrefabRegistry } from "../../src/game/world/prefabs/PrefabRegistry.js";
import { MAPS, getMap } from "../../src/game/world/mapRegistry.js";
import { disposeScene } from "../../src/game/core/disposeScene.js";
import { parseParams } from "../../src/game/core/parseParams.js";
import { BoxGeometry, Mesh, MeshStandardMaterial, Scene, Texture } from "three";

test("a disposed session removes input handlers and cancels delayed work", async () => {
  const lifetime = new Lifetime(),
    target = new EventTarget();
  let called = 0,
    cleaned = 0;
  lifetime.listen(target, "fire", () => called++);
  lifetime.timeout(() => called++, 10);
  lifetime.defer(() => cleaned++);
  target.dispatchEvent(new Event("fire"));
  assert.equal(called, 1);
  lifetime.dispose();
  lifetime.dispose();
  target.dispatchEvent(new Event("fire"));
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(called, 1);
  assert.equal(cleaned, 1);
  assert.equal(lifetime.pendingTimers, 0);
  assert.equal(lifetime.listenerResources, 0);
  lifetime.defer(() => cleaned++);
  assert.equal(cleaned, 2);
});
test("external store keeps snapshots stable and releases subscriptions", () => {
  const store = createStore({ health: 100, ammo: 30 });
  let renders = 0;
  const off = store.subscribe(() => renders++),
    before = store.getSnapshot();
  store.patch({ health: 100 });
  assert.equal(store.getSnapshot(), before);
  assert.equal(renders, 0);
  store.patch({ health: 80 });
  assert.notEqual(store.getSnapshot(), before);
  assert.equal(before.health, 100);
  assert.equal(renders, 1);
  off();
  store.patch({ ammo: 29 });
  assert.equal(renders, 1);
  assert.equal(store.subscriberCount, 0);
});
test("event bus supports removal during dispatch and complete teardown", () => {
  const events = createEventBus();
  let hits = 0;
  const off = events.on("hit", () => {
    hits++;
    off();
  });
  events.emit("hit", {});
  events.emit("hit", {});
  assert.equal(hits, 1);
  events.on("another", () => {});
  events.clear();
  assert.equal(events.listenerCount, 0);
});
test("seeded map generation can be reproduced", () => {
  const a = createRandom(4207),
    b = createRandom(4207),
    c = createRandom(12);
  const sequence = Array.from({ length: 20 }, () => a());
  assert.deepEqual(
    sequence,
    Array.from({ length: 20 }, () => b()),
  );
  assert.notDeepEqual(
    sequence,
    Array.from({ length: 20 }, () => c()),
  );
  assert.ok(sequence.every((x) => x >= 0 && x < 1));
});
test("prefab registry rejects mistakes and creates independent instances", () => {
  const registry = new PrefabRegistry().register(
    "crate",
    (context, kit, options) => ({ context, kit, ...options }),
  );
  const first = registry.create("crate", {}, {}, { x: 3 }),
    second = registry.create("crate", {}, {}, { x: 8 });
  assert.notEqual(first, second);
  assert.equal(first.x, 3);
  assert.equal(second.x, 8);
  assert.throws(() => registry.register("crate", () => {}), /already/);
  assert.throws(() => registry.create("missing"), /Unknown/);
});
test("persisted settings and URL flags tolerate invalid input", () => {
  const s = validateSettings({
    sens: 100,
    fov: NaN,
    quality: "cinema",
    volume: -2,
    snow: Infinity,
  });
  assert.equal(s.sens, 3);
  assert.equal(s.fov, 74);
  assert.equal(s.quality, "auto");
  assert.equal(s.volume, 0);
  assert.equal(s.snow, 0.92);
  assert.equal(loadSettings().sens, 1);
  assert.equal(parseParams("?noaudio=0&autostart=0").noaudio, false);
  assert.equal(parseParams("?noaudio=1").noaudio, true);
});
test("registered maps provide engine-independent construction contracts", () => {
  assert.deepEqual(
    MAPS.map((m) => m.id),
    ["berth4", "breakwater", "polar"],
  );
  for (const map of MAPS) {
    assert.equal(getMap(map.id), map);
    for (const key of ["createLevel", "createBackdrop", "createGround"])
      assert.equal(typeof map[key], "function");
    assert.ok(map.physics.pathBudget > 0);
    assert.equal(map.shadow.length, 4);
  }
  assert.throws(() => getMap("missing"), /Unknown/);
});
test("shared GPU resources are disposed once across multiple meshes", () => {
  const scene = new Scene(),
    geometry = new BoxGeometry(),
    texture = new Texture(),
    material = new MeshStandardMaterial({ map: texture });
  let geos = 0,
    mats = 0,
    textures = 0;
  geometry.addEventListener("dispose", () => geos++);
  material.addEventListener("dispose", () => mats++);
  texture.addEventListener("dispose", () => textures++);
  scene.add(new Mesh(geometry, material), new Mesh(geometry, material));
  const result = disposeScene(scene);
  assert.deepEqual(result, { geometries: 1, materials: 1, textures: 1 });
  assert.deepEqual([geos, mats, textures], [1, 1, 1]);
  assert.equal(scene.children.length, 0);
});
