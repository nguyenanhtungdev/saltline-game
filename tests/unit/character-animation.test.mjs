import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { loadTestSoldier } from "../helpers/soldierFixture.mjs";
import { createSoldierRig } from "../../src/game/entities/soldiers/createSoldierModel.js";
import { createSoldierAnimation } from "../../src/game/entities/soldiers/createSoldierAnimation.js";
const definition = await loadTestSoldier();
const make = () => {
  const rig = createSoldierRig(definition);
  return {
    rig,
    animation: createSoldierAnimation(
      rig,
      definition,
      { physics: { groundHeight: () => 0 } },
      0,
    ),
  };
};

function lengths(b) {
  const pos = (bone) => bone.getWorldPosition(new Vector3());
  return [
    [b.armL, b.forearmL],
    [b.forearmL, b.handL],
    [b.armR, b.forearmR],
    [b.forearmR, b.handR],
    [b.thighL, b.shinL],
    [b.shinL, b.footL],
  ].map(([a, z]) => pos(a).distanceTo(pos(z)));
}

test("mocap locomotion stays in place and uses normalized soft skin weights", () => {
  for (const clip of definition.clips) {
    assert.ok(clip.validate());
    const hips = clip.tracks.find((t) => /Hips\.position$/.test(t.name));
    for (let i = 3; i < hips.values.length; i += 3) {
      assert.equal(hips.values[i], hips.values[0]);
      assert.equal(hips.values[i + 1], hips.values[1]);
    }
  }
  let blended = 0;
  definition.template.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const w = o.geometry.attributes.skinWeight;
    for (let i = 0; i < w.count; i++) {
      const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
      assert.ok(Math.abs(sum - 1) < 1e-4);
      if (w.getY(i) > 0.001) blended++;
    }
  });
  assert.ok(blended > 2000);
});

test("walk/run blending keeps both hands on the weapon without stretching limbs", () => {
  const { rig, animation } = make();
  const baseline = lengths(rig.bones);
  let maxContact = 0;
  for (const speed of [0, 1.15, 3.15]) {
    for (let n = 0; n < 160; n++) {
      rig.group.position.z += speed * 0.025;
      animation.update(0.025, {
        alive: true,
        speed,
        engaged: true,
        aimPitch: 0.08,
        aimYaw: 0.12,
        recoil: 0,
        groundY: 0,
        reloadProgress: 0,
      });
      maxContact = Math.max(
        maxContact,
        ...Object.values(animation.debug.contacts),
      );
      for (const [i, length] of lengths(rig.bones).entries())
        assert.ok(Math.abs(length - baseline[i]) < 1e-5);
    }
    const w = animation.debug.weights;
    assert.ok(Math.abs(w.idle + w.walk + w.run - 1) < 1e-9);
    assert.ok(
      speed === 0 ? w.idle > 0.99 : speed < 2 ? w.walk > 0.99 : w.run > 0.99,
    );
  }
  assert.ok(maxContact < 0.015, `hand contact error ${maxContact}`);
  animation.dispose();
});

test("foot plant holds a stance foot in world space and releases for swing", () => {
  const { rig, animation } = make();
  const previous = new Map();
  let contacts = 0,
    releases = 0,
    maxSlide = 0,
    minAnkle = Infinity;
  for (let n = 0; n < 300; n++) {
    rig.group.position.z += 1.15 * 0.025;
    animation.update(0.025, {
      alive: true,
      speed: 1.15,
      engaged: true,
      aimPitch: 0,
      aimYaw: 0,
      recoil: 0,
      groundY: 0,
      reloadProgress: 0,
    });
    for (const foot of animation.debug.feet) {
      const p = foot.bone.getWorldPosition(new Vector3()),
        before = previous.get(foot);
      minAnkle = Math.min(minAnkle, p.y);
      if (
        foot.active &&
        foot.weight > 0.98 &&
        before?.active &&
        before.weight > 0.98 &&
        before.lock.distanceTo(foot.locked) < 1e-6
      ) {
        maxSlide = Math.max(
          maxSlide,
          Math.hypot(p.x - before.p.x, p.z - before.p.z),
        );
        contacts++;
      }
      if (before?.active && !foot.active) releases++;
      previous.set(foot, {
        active: foot.active,
        weight: foot.weight,
        p,
        lock: foot.locked.clone(),
      });
    }
  }
  assert.ok(contacts > 20);
  assert.ok(releases > 4);
  assert.ok(maxSlide < 0.025, `stance sliding ${maxSlide}`);
  assert.ok(minAnkle > 0.095, `ankle below ground ${minAnkle}`);
  animation.reset();
  assert.ok(animation.debug.feet.every((f) => !f.active));
  animation.dispose();
});

test("animation cadence follows travelled distance at different frame rates", () => {
  const run = (dt) => {
    const { rig, animation } = make();
    for (let t = 0; t < 4 - dt / 2; t += dt) {
      rig.group.position.z += 1.15 * dt;
      animation.update(dt, {
        alive: true,
        speed: 1.15,
        engaged: false,
        aimPitch: 0,
        aimYaw: 0,
        recoil: 0,
        groundY: 0,
        reloadProgress: 0,
      });
    }
    const result = animation.debug.phase;
    animation.dispose();
    return result;
  };
  assert.ok(Math.abs(run(0.01) - run(0.05)) < 1e-6);
});

test("network crouch lowers the head to the crouch capsule while preserving limb lengths and hand contacts", () => {
  const { rig, animation } = make(),
    baseline = lengths(rig.bones);
  const state = {
    alive: true,
    speed: 0,
    engaged: true,
    aimPitch: 0,
    aimYaw: 0,
    recoil: 0,
    groundY: 0,
    reloadProgress: 0,
    crouch: 0,
  };
  for (let i = 0; i < 80; i++) animation.update(0.025, state);
  const head = rig.bones.head.getWorldPosition(new Vector3()).y;
  for (let i = 0; i < 80; i++) animation.update(0.025, { ...state, crouch: 1 });
  const lowered = rig.bones.head.getWorldPosition(new Vector3()).y;
  assert.ok(head - lowered > 0.55 && head - lowered < 0.7);
  for (const [i, n] of lengths(rig.bones).entries())
    assert.ok(Math.abs(n - baseline[i]) < 1e-5);
  assert.ok(Math.max(...Object.values(animation.debug.contacts)) < 0.02);
  for (const foot of animation.debug.feet)
    assert.ok(foot.bone.getWorldPosition(new Vector3()).y > 0.09);
  animation.dispose();
});
