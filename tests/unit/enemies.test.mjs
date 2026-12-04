import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { loadTestSoldier } from "../helpers/soldierFixture.mjs";
import { Box3 } from "three";
const sharedDefinition = await loadTestSoldier();
import { createSoldier } from "../../src/game/entities/soldiers/createSoldier.js";
import { createRandom } from "../../src/game/core/random.js";
import { createEventBus } from "../../src/game/core/events.js";
import { selectPatrolPositions } from "../../src/game/missions/encounters.js";
import { disposeScene } from "../../src/game/core/disposeScene.js";
import { Group } from "three";

function fixture() {
  const events = createEventBus(),
    killed = [];
  events.on("enemy:killed", (e) => killed.push(e));
  const G = {
    events,
    physics: { groundHeight: () => 0 },
    player: { pos: new Vector3(), eye: new Vector3(0, 1.6, 0) },
  };
  const manager = {
    G,
    rng: createRandom(15),
    releaseToken(a) {
      a.hasToken = false;
    },
    provoke() {},
    addWreck() {},
    retire(a) {
      a._deactivate();
    },
  };
  const def = sharedDefinition;
  const a = createSoldier(manager, def, 0),
    b = createSoldier(manager, def, 1);
  a._activate(new Vector3(), { passive: true });
  b._activate(new Vector3(4, 0, 0), { passive: true });
  return { a, b, def, killed };
}

test("human rigs share geometry but retain independent skeletons at metre scale", () => {
  const { a, b, def } = fixture();
  const box = new Box3().setFromObject(def.template);
  assert.ok(box.max.y > 1.75 && box.max.y < 1.95);
  assert.ok(def.tris < 15000);
  assert.ok(
    def.weightedVertices > 2000,
    "soft joint skinning replaces rigid parts",
  );
  a.rig.model.traverse((object) => {
    if (!object.geometry) return;
    for (const key of ["position", "normal", "uv", "skinWeight"])
      assert.ok(
        object.geometry.attributes[key].array.every(Number.isFinite),
        key,
      );
  });
  assert.equal(a.rig.mesh.geometry, b.rig.mesh.geometry);
  assert.notEqual(a.rig.skeleton, b.rig.skeleton);
  const original = b.rig.bones.forearmL.quaternion.clone();
  a.rig.bones.forearmL.rotation.x = 0.6;
  assert.ok(b.rig.bones.forearmL.quaternion.equals(original));
});

test("enemy skeleton textures are released alongside shared model resources", () => {
  const { a, b } = fixture(),
    scene = new Group();
  scene.add(a.rig.group, b.rig.group);
  let released = 0;
  for (const actor of [a, b]) {
    actor.rig.skeleton.computeBoneTexture();
    actor.rig.skeleton.boneTexture.addEventListener(
      "dispose",
      () => released++,
    );
  }
  disposeScene(scene);
  assert.equal(released, 2);
  assert.equal(a.rig.skeleton.boneTexture, null);
  assert.equal(b.rig.skeleton.boneTexture, null);
});

test("soldier hit volumes distinguish head/body/misses, kill once and reset for pooling", () => {
  const { a, killed } = fixture();
  const ray = (origin, dir) => {
    const hit = { dist: Infinity, point: new Vector3(), normal: new Vector3() };
    a._raycast(origin, dir, 100, hit);
    return hit;
  };
  // Grounded at origin and facing does not affect the body capsule.
  const direction = new Vector3(0, 0, -1);
  const body = ray(new Vector3(0, 1.15, 5), direction);
  assert.equal(body.part, "body");
  assert.equal(body.enemy, a);
  const headPos = a.sensor.clone();
  const head = ray(headPos.clone().add(new Vector3(0, 0, 5)), direction);
  assert.equal(head.part, "weak");
  assert.equal(head.enemy, a);
  assert.equal(ray(new Vector3(2, 1.2, 5), direction).enemy, undefined);
  assert.equal(a.damage(20, body.point, direction, "body"), false);
  assert.equal(a.damage(100, head.point, direction, "weak"), true);
  assert.equal(a.damage(100, head.point, direction, "weak"), false);
  assert.equal(killed.length, 1);
  assert.equal(a.alive, false);
  for (let n = 0; n < 30; n++) a._update(1 / 60);
  assert.equal(a.rig.group.rotation.x, 0);
  assert.equal(a.animation.debug.ragdoll.nodes.size, 22);
  assert.ok(a.rig.bones.head.getWorldPosition(new Vector3()).y < 1.1);
  a._activate(new Vector3(2, 0, 0), { passive: true });
  assert.equal(a.hp, 90);
  assert.equal(a.alive, true);
  assert.equal(a.rig.group.rotation.x, 0);
  assert.equal(a.ammo, 12);
  assert.equal(a.combatPhase, "aim");
  a._deactivate();
  assert.equal(a.rig.group.visible, false);
});

test("patrol placement rejects blocked/entry points, spreads NPCs and never duplicates anchors", () => {
  const context = {
    level: {
      playerStart: { pos: new Vector3() },
      enemySpawns: [
        { type: "ground", pos: new Vector3(2, 0, 0) },
        { type: "ground", pos: new Vector3(15, 0, 0) },
        { type: "ground", pos: new Vector3(15, 0, 0) },
        { type: "ground", pos: new Vector3(25, 0, 0) },
        { type: "ground", pos: new Vector3(0, 0, 25) },
        { type: "air", pos: new Vector3(30, 10, 30) },
      ],
    },
    physics: { nav: { isWalkable: (x, z) => x < 20 }, groundHeight: () => 0.1 },
    definition: {
      physics: { nav: { minX: -30, maxX: 30, minZ: -30, maxZ: 30 } },
    },
  };
  const points = selectPatrolPositions(context, 8);
  assert.equal(points.length, 8);
  for (const [i, p] of points.entries()) {
    assert.ok(p.distanceTo(new Vector3()) >= 14);
    assert.ok(p.x < 20);
    assert.equal(p.y, 0.1);
    for (const q of points.slice(i + 1)) assert.ok(p.distanceTo(q) >= 4);
  }
});
