import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { loadTestSoldier } from "../helpers/soldierFixture.mjs";
import { createSoldierRig } from "../../src/game/entities/soldiers/createSoldierModel.js";
import { createSoldierAnimation } from "../../src/game/entities/soldiers/createSoldierAnimation.js";
import { createPhysics } from "../../src/game/physics/physics.js";
import { createPlayerImpact } from "../../src/game/entities/playerImpact.js";
const definition = await loadTestSoldier();
const vec = (x, y, z) => new Vector3(x, y, z);
const alive = {
  alive: true,
  speed: 0,
  engaged: true,
  aimPitch: 0,
  aimYaw: 0,
  recoil: 0,
  groundY: 0,
  reloadProgress: 0,
};
function make(seed = 0, world = null) {
  const rig = createSoldierRig(definition),
    physics = world || { groundHeight: () => 0, boxes: [] };
  const animation = createSoldierAnimation(
    rig,
    definition,
    { physics, events: { emit() {} } },
    seed,
  );
  for (let n = 0; n < 30; n++) animation.update(1 / 60, alive);
  return { rig, animation };
}
function skinBounds(rig) {
  rig.group.updateMatrixWorld(true);
  rig.mesh.skeleton.update();
  const p = new Vector3();
  let min = Infinity,
    max = -Infinity;
  for (let n = 0; n < rig.mesh.geometry.attributes.position.count; n += 9) {
    rig.mesh.getVertexPosition(n, p);
    rig.mesh.localToWorld(p);
    min = Math.min(min, p.y);
    max = Math.max(max, p.y);
    assert.ok(p.toArray().every(Number.isFinite));
  }
  return { min, max };
}
function boneLengths(rig) {
  return rig.mesh.skeleton.bones
    .filter((b) => b.parent?.isBone)
    .map((b) =>
      b
        .getWorldPosition(new Vector3())
        .distanceTo(b.parent.getWorldPosition(new Vector3())),
    );
}
test("directional hit reactions differ by body region, accumulate with limits and decay back to locomotion", () => {
  const { rig, animation } = make(),
    lengths = boneLengths(rig);
  animation.hit({
    dir: [1, 0, 0],
    point: [0, 1.3, 0],
    part: "body",
    amount: 28,
  });
  animation.update(0.05, alive);
  const torso = animation.debug.reaction.chest.z;
  assert.ok(torso < -0.01);
  assert.ok(animation.debug.reaction.head.length() < 0.001);
  animation.hit({
    dir: [-1, 0, 0],
    point: [0, 1.7, 0],
    part: "head",
    amount: 35,
  });
  animation.update(0.05, alive);
  assert.ok(animation.debug.reaction.head.z > 0.01);
  for (let n = 0; n < 10; n++) {
    animation.hit({
      dir: [1, 0, 0],
      point: [0, 0.5, 0],
      part: "body",
      amount: 150,
    });
    animation.update(0.01, alive);
  }
  assert.ok(animation.debug.reaction.chest.length() <= 0.201);
  assert.ok(animation.debug.reaction.dip >= -0.0551);
  for (let n = 0; n < 120; n++) animation.update(1 / 60, alive);
  assert.ok(animation.debug.reaction.chest.length() < 1e-4);
  assert.ok(animation.debug.reaction.head.length() < 1e-4);
  boneLengths(rig).forEach((v, n) =>
    assert.ok(Math.abs(v - lengths[n]) < 1e-5),
  );
  animation.dispose();
});
test("articulated falls preserve bone lengths, contact the floor, settle and release the weapon in different directions", () => {
  const heads = [];
  for (const [seed, dir] of [
    [1, [0, 0, -1]],
    [2, [1, 0, 0]],
    [3, [0, 0, 1]],
  ]) {
    const { rig, animation } = make(seed),
      lengths = boneLengths(rig);
    animation.hit({ dir, point: [0, 1.3, 0], part: "body", amount: 90 });
    let min = Infinity;
    for (let n = 0; n < 300; n++) {
      animation.update(1 / 60, {
        ...alive,
        alive: false,
        velocity: vec(0, 0, 0),
      });
      if (n % 20 === 19) {
        min = Math.min(min, skinBounds(rig).min);
        boneLengths(rig).forEach((v, i) =>
          assert.ok(Math.abs(v - lengths[i]) < 1e-5),
        );
      }
    }
    assert.ok(min > -0.04, `skin penetration ${min}`);
    assert.ok(skinBounds(rig).max < 0.75);
    assert.equal(animation.debug.ragdoll.asleep, true);
    for (const p of animation.debug.ragdoll.nodes.values())
      assert.ok(p.pos.y >= p.radius - 0.003);
    const head = rig.bones.head.getWorldPosition(new Vector3());
    heads.push(head);
    assert.ok(head.y < 0.45);
    assert.equal(rig.weapon.parent.name, "dropped-service-weapon");
    const before = head.clone();
    animation.update(0.05, { ...alive, alive: false });
    assert.ok(
      before.distanceTo(rig.bones.head.getWorldPosition(new Vector3())) < 1e-7,
    );
    animation.reset();
    animation.update(0.025, alive);
    assert.equal(rig.weapon.parent, rig.rifle);
    assert.equal(animation.debug.ragdoll.nodes.size, 0);
    assert.ok(rig.bones.head.getWorldPosition(new Vector3()).y > 1.4);
    animation.dispose();
  }
  assert.ok(heads[0].z < -0.3 && heads[2].z > 0.3 && heads[1].x > 0.3);
});
test("fixed-substep ragdoll is stable across frame rates and against a nearby wall", () => {
  function run(dt) {
    const world = createPhysics({
      definition: {
        physics: {
          nav: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 },
          bounds: { min: [-5, 0, -5], max: [5, 10, 5] },
          coastlineX: 1000,
        },
      },
    });
    world.addBox([0.55, 0, -2], [0.7, 2, 2]);
    const { rig, animation } = make(3, world);
    animation.hit({ dir: [1, 0, 0], point: [0, 1.35, 0], amount: 90 });
    for (let n = 0; n < Math.round(3 / dt); n++)
      animation.update(dt, {
        ...alive,
        alive: false,
        velocity: vec(0.5, 0, 0),
      });
    for (const p of animation.debug.ragdoll.nodes.values()) {
      assert.ok(p.pos.x < 0.55 - p.radius + 0.003 || p.pos.y > 2);
      assert.ok(p.pos.toArray().every(Number.isFinite));
    }
    const out = rig.bones.head.getWorldPosition(new Vector3());
    animation.dispose();
    return out;
  }
  assert.ok(run(0.01).distanceTo(run(0.05)) < 0.002);
});
test("first-person hit direction changes camera impulse and death side without altering aim, and resets cleanly", () => {
  const a = createPlayerImpact(),
    b = createPlayerImpact(),
    player = { eye: vec(0, 1.68, 0), yaw: 0 };
  a.hit(player, vec(-5, 1, 0), 30);
  b.hit(player, vec(5, 1, 0), 30);
  a.update(0.05, true);
  b.update(0.05, true);
  assert.ok(a.roll * b.roll < 0);
  assert.notEqual(a.deathSide, b.deathSide);
  assert.equal(player.yaw, 0);
  a.update(0.1, false);
  assert.ok(a.deathAge > 0.09);
  for (let n = 0; n < 120; n++) a.update(1 / 60, false);
  assert.ok(Math.abs(a.roll) < 1e-5);
  a.reset();
  assert.equal(a.deathAge, 0);
  assert.equal(a.roll, 0);
});
