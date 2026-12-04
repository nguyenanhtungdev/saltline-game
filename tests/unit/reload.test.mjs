import test from "node:test";
import assert from "node:assert/strict";
import { Group, Vector3 } from "three";
import { createReloadAnimation } from "../../src/game/weapons/animation/createReloadAnimation.js";
import { buildWeaponModel } from "../../src/game/weapons/models/buildWeaponModel.js";
import { createWeaponPalette } from "../../src/game/weapons/models/createWeaponKit.js";
import { getWeaponDefinition } from "../../src/game/weapons/weaponCatalog.js";
import { WeaponMechanics } from "../../src/game/weapons/WeaponMechanics.js";
import { sampleReloadTrack } from "../../src/game/weapons/animation/reloadMotion.js";

function fixture(id) {
  const definition = getWeaponDefinition(id),
    model = buildWeaponModel(definition, createWeaponPalette());
  const root = new Group(),
    left = new Group(),
    right = new Group();
  root.add(left, right);
  left.position.fromArray(model.support);
  const hands = {
    left,
    right,
    leftRest: left.position.clone(),
    leftRestQuaternion: left.quaternion.clone(),
    leftContact: new Vector3(0, -0.015, -0.055),
  };
  const animation = createReloadAnimation(model, hands, definition);
  return { definition, model, hands, animation };
}
test("magazines remain attached to the support hand throughout extraction/insertion and reset exactly", () => {
  for (const id of ["vex45", "hmr7", "k9", "arc6"]) {
    const { model, hands, animation } = fixture(id);
    const mag = model.moving.magazine;
    const rest = mag.position.clone(),
      q = mag.quaternion.clone();
    let previous;
    for (const progress of [0.3, 0.37, 0.41, 0.55, 0.62, 0.69]) {
      animation.update({ elapsed: progress, duration: 1, initialAmmo: 3 });
      hands.left.updateMatrix();
      mag.updateMatrix();
      const relative = hands.left.matrix
        .clone()
        .invert()
        .multiply(mag.matrix)
        .toArray();
      if (previous)
        assert.ok(
          relative.every((v, i) => Math.abs(v - previous[i]) < 1e-7),
          id,
        );
      previous = relative;
    }
    animation.reset();
    assert.deepEqual(mag.position, rest);
    assert.deepEqual(mag.quaternion.toArray(), q.toArray());
    assert.deepEqual(hands.left.position, hands.leftRest);
    assert.equal(mag.visible, true);
  }
});
test("tube reload transfers one cartridge per insertion and preserves inserted rounds on holster", () => {
  const m = new WeaponMechanics(getWeaponDefinition("m12"));
  m.ammo = 5;
  const total = m.ammo + m.reserve;
  m.requestReload();
  assert.ok(Math.abs(m.reload.duration - 2.04) < 1e-9);
  m.step(0.69);
  assert.equal(m.ammo, 5);
  assert.equal(m.step(0.02).filter((x) => x === "reload-insert").length, 1);
  assert.equal(m.ammo, 6);
  m.holster();
  assert.equal(m.ammo, 6);
  assert.equal(m.ammo + m.reserve, total);
  m.requestReload();
  const events = m.step(5);
  assert.equal(events.filter((x) => x === "reload-insert").length, 2);
  assert.equal(m.ammo, 8);
  assert.equal(m.ammo + m.reserve, total);
});
test("empty reload sound milestones fire once, ammo seats before chambering, and fire is blocked until reload ends", () => {
  const m = new WeaponMechanics(getWeaponDefinition("vex45"));
  m.ammo = 0;
  m.requestReload();
  let events = [];
  for (let t = 0; t < 1.7; t += 0.01)
    events.push(...m.step(0.01, { fire: true }));
  assert.equal(events.filter((x) => x === "reload-remove").length, 1);
  assert.equal(events.filter((x) => x === "reload-insert").length, 1);
  assert.equal(events.filter((x) => x === "reload-bolt").length, 1);
  assert.ok(events.indexOf("reload-remove") < events.indexOf("reload-insert"));
  assert.ok(events.indexOf("reload-insert") < events.indexOf("reload-bolt"));
  assert.ok(!events.slice(0, events.indexOf("reload-done")).includes("fire"));
});
test("empty pistol stays locked open until the hand racks/releases its slide", () => {
  const { model, animation } = fixture("k9");
  animation.update(null, { empty: true });
  assert.ok(model.moving.bolt.position.z > 0.03);
  animation.update({ elapsed: 0.8, duration: 1, initialAmmo: 0 });
  assert.ok(model.moving.bolt.position.z > 0.03);
  animation.update({ elapsed: 0.98, duration: 1, initialAmmo: 0 });
  assert.equal(model.moving.bolt.position.z, 0);
  animation.reset();
  assert.equal(model.moving.bolt.position.z, 0);
});
test("the shotgun support hand travels with the pump after a shot", () => {
  const { model, hands, animation } = fixture("m12");
  animation.update(null, { shotAge: 0.34 });
  assert.ok(model.moving.pump.position.z > 0.07);
  assert.ok(
    Math.abs(
      hands.left.position.z - hands.leftRest.z - model.moving.pump.position.z,
    ) < 1e-8,
  );
});

test("a partial reload leaves chamber controls closed; an empty reload cycles them, except the fictional energy charge", () => {
  for (const id of ["vex45", "hmr7", "k9", "m12", "arc6"]) {
    const { definition, model, animation } = fixture(id);
    const count = 3,
      duration =
        definition.reloadStyle === "tube"
          ? definition.reloadOpen +
            count * definition.shellTime +
            definition.reloadClose
          : definition.reload;
    for (const initialAmmo of [2, 0]) {
      const elapsed =
        definition.reloadStyle === "tube"
          ? definition.reloadOpen +
            count * definition.shellTime +
            definition.reloadClose * 0.68
          : duration * 0.87;
      animation.update({ elapsed, duration, count, initialAmmo });
      assert.equal(
        model.moving.bolt.position.z > 0,
        initialAmmo === 0 || id === "arc6",
        id,
      );
      const mechanics = new WeaponMechanics(definition);
      mechanics.ammo = initialAmmo;
      mechanics.requestReload();
      const events = mechanics.step(mechanics.reload.duration);
      assert.equal(
        events.filter((e) => e === "reload-bolt").length,
        initialAmmo === 0 || id === "arc6" ? 1 : 0,
        id,
      );
    }
  }
});

test("reload paths keep velocity through transit waypoints without overshooting contact positions", () => {
  const track = [
    [0, new Vector3()],
    [0.2, new Vector3(0.1, 0.2, 0.3)],
    [0.5, new Vector3(0.2, 0.4, 0.6)],
    [0.8, new Vector3(0.3, 0.6, 0.9)],
    [1, new Vector3(0.4, 0.8, 1.2)],
  ];
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    h = 0.00001;
  sampleReloadTrack(track, 0.5 - h, a);
  sampleReloadTrack(track, 0.5, b);
  sampleReloadTrack(track, 0.5 + h, c);
  const left = b.clone().sub(a).divideScalar(h),
    right = c.clone().sub(b).divideScalar(h);
  assert.ok(left.length() > 0.5);
  assert.ok(left.distanceTo(right) < 0.001);
  for (let t = 0; t <= 1; t += 0.001) {
    sampleReloadTrack(track, t, a);
    assert.ok(a.x >= 0 && a.x <= 0.4);
    assert.ok(a.y >= 0 && a.y <= 0.8);
    assert.ok(a.z >= 0 && a.z <= 1.2);
  }
});

test("cartridges stay in the hand through a rotated approach to the loading gate", () => {
  const { definition, model, hands, animation } = fixture("m12");
  let previous;
  for (const phase of [0.2, 0.4, 0.6, 0.8]) {
    animation.update({
      elapsed: definition.reloadOpen + phase * definition.shellTime,
      duration: 2.04,
      count: 3,
      initialAmmo: 5,
    });
    hands.left.updateMatrix();
    model.moving.reloadShell.updateMatrix();
    const relative = hands.left.matrix
      .clone()
      .invert()
      .multiply(model.moving.reloadShell.matrix)
      .toArray();
    if (previous)
      assert.ok(relative.every((v, i) => Math.abs(v - previous[i]) < 1e-7));
    previous = relative;
  }
});

test("the support hand is back in contact before the last reload frame", () => {
  for (const id of ["vex45", "hmr7", "k9", "arc6"]) {
    const { hands, animation } = fixture(id);
    animation.update({ elapsed: 0.999, duration: 1, initialAmmo: 0 });
    assert.ok(hands.left.position.distanceTo(hands.leftRest) < 1e-7, id);
    assert.ok(
      hands.left.quaternion.angleTo(hands.leftRestQuaternion) < 1e-7,
      id,
    );
  }
});

test("sleeve bending is sampled from its bind pose without accumulating deformation", async () => {
  const { BufferGeometry, Float32BufferAttribute, Mesh, Quaternion } =
    await import("three");
  const { createSleeveDeformer } =
    await import("../../src/game/weapons/animation/createSleeveDeformer.js");
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [0, 0, 0.022, -0.01, -0.01, 0.042, -0.16, -0.1, 0.31],
      3,
    ),
  );
  geometry.setAttribute(
    "normal",
    new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3),
  );
  const hand = new Group(),
    root = new Group(),
    mesh = new Mesh(geometry);
  hand.add(mesh);
  root.add(hand);
  root.position.set(0.1, -0.04, -0.48);
  root.rotation.z = -0.65;
  hand.rotation.x = -0.75;
  const bend = createSleeveDeformer(mesh, hand, new Quaternion());
  bend(root);
  const first = geometry.attributes.position.array.slice();
  const bind = [0, 0, 0.022, -0.01, -0.01, 0.042, -0.16, -0.1, 0.31];
  // Bending may rotate sleeve rings, but must never stretch the forearm.
  for (let i = 0; i < first.length; i += 3) {
    const original = Math.hypot(bind[i], bind[i + 1], bind[i + 2] - 0.022);
    const deformed = Math.hypot(first[i], first[i + 1], first[i + 2] - 0.022);
    assert.ok(Math.abs(original - deformed) < 1e-7);
  }
  bend(root);
  assert.deepEqual(geometry.attributes.position.array, first);
  assert.ok(first.every(Number.isFinite));
  assert.ok(Math.abs(first[2] - 0.022) < 1e-7);
  geometry.dispose();
  mesh.material.dispose();
});

test("larger gloves preserve uniform proportions and both grip contact points", async () => {
  const { MeshStandardMaterial } = await import("three");
  const { createWeaponHands } =
    await import("../../src/game/entities/weapon.js");
  const { disposeScene } = await import("../../src/game/core/disposeScene.js");
  const material = new MeshStandardMaterial();
  const support = [-0.014, -0.06, -0.32],
    grip = [0, -0.1, 0.117];
  const hands = createWeaponHands({ mats: { get: () => material } }, support, {
    scale: 1.3,
    grip,
  });
  for (const [hand, local, target] of [
    [hands.left, [0, -0.015, -0.055], support],
    [hands.right, [0.006, -0.031, -0.085], grip],
  ]) {
    hand.updateMatrix();
    assert.deepEqual(hand.scale.toArray(), [1.3, 1.3, 1.3]);
    const contact = new Vector3(...local).applyMatrix4(hand.matrix);
    assert.ok(contact.distanceTo(new Vector3(...target)) < 1e-8);
  }
  disposeScene(hands.root);
});
