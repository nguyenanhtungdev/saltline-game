import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { loadTestSoldier } from "../helpers/soldierFixture.mjs";
import {
  createSoldierVariant,
  createSoldierRig,
} from "../../src/game/entities/soldiers/createSoldierModel.js";
import { createSoldierAnimation } from "../../src/game/entities/soldiers/createSoldierAnimation.js";
import { createSoldier } from "../../src/game/entities/soldiers/createSoldier.js";
import {
  SOLDIER_ARCHETYPES,
  SOLDIER_ROLE_ORDER,
} from "../../src/game/entities/soldiers/archetypes.js";
import { createRandom } from "../../src/game/core/random.js";
import { createEventBus } from "../../src/game/core/events.js";
const base = await loadTestSoldier();
const definitions = SOLDIER_ROLE_ORDER.map((id) =>
  createSoldierVariant(base, id, true),
);

test("five roles have distinct equipment and weapons while sharing the weighted body geometry", () => {
  const equipment = [];
  for (const def of definitions) {
    const rig = createSoldierRig(def);
    assert.equal(
      rig.mesh.geometry,
      base.template.getObjectByProperty("isSkinnedMesh", true).geometry,
    );
    assert.notEqual(
      rig.mesh.material,
      base.template.getObjectByProperty("isSkinnedMesh", true).material,
    );
    const names = [];
    rig.model.traverse((o) => {
      if (o.name.startsWith("equipment-")) {
        names.push(o.name);
        assert.ok(o.parent.isBone);
      }
    });
    assert.ok(names.length > 0, def.profile.id);
    equipment.push(names.join(","));
    assert.equal(def.weapon.userData.muzzle.length, 3);
    assert.ok(def.tris < 23000, `${def.profile.id}: ${def.tris} triangles`);
  }
  assert.equal(new Set(equipment).size, 5);
  assert.equal(new Set(definitions.map((d) => d.profile.weapon)).size, 4);
});

test("every role keeps both hands on its weapon at idle, walk, run and after a reload", () => {
  for (const def of definitions) {
    const rig = createSoldierRig(def),
      animation = createSoldierAnimation(
        rig,
        def,
        { physics: { groundHeight: () => 0 } },
        0,
      );
    let maxError = 0;
    for (const speed of [0, def.profile.patrolSpeed, def.profile.runSpeed])
      for (let n = 0; n < 120; n++) {
        rig.group.position.z += speed * 0.025;
        animation.update(0.025, {
          alive: true,
          speed,
          engaged: true,
          aimPitch: 0.08,
          aimYaw: 0.12,
          recoil: n % 24 === 0 ? -0.08 : 0,
          groundY: 0,
          reloadProgress: 0,
        });
        maxError = Math.max(
          maxError,
          ...Object.values(animation.debug.contacts),
        );
      }
    assert.ok(maxError < 0.018, `${def.profile.id} grip error ${maxError}`);
    for (let n = 1; n < 100; n++)
      animation.update(0.025, {
        alive: true,
        speed: 0,
        engaged: true,
        aimPitch: 0,
        aimYaw: 0,
        recoil: 0,
        groundY: 0,
        reloadProgress: n / 100,
      });
    animation.update(0.025, {
      alive: true,
      speed: 0,
      engaged: true,
      aimPitch: 0,
      aimYaw: 0,
      recoil: 0,
      groundY: 0,
      reloadProgress: 0,
    });
    assert.equal(rig.magazine.visible, true);
    assert.equal(rig.magazine.position.y, 0);
    if (rig.shell) assert.equal(rig.shell.visible, false);
    animation.dispose();
  }
});

function combat(def) {
  const shots = [],
    events = createEventBus();
  let discharges = 0,
    reloads = 0;
  events.on("enemy:fire", () => discharges++);
  const G = {
    events,
    physics: {
      groundHeight: () => 0,
      nav: { isWalkable: () => true, findPath: () => [] },
      moveCapsule() {},
      raycast: () => null,
    },
    player: {
      alive: true,
      pos: new Vector3(0, 0, 8),
      eye: new Vector3(0, 1.6, 8),
    },
    combat: {
      enemyShot(origin, dir, p) {
        shots.push({ ...p, dir: dir.clone() });
      },
    },
    fx: { tracer() {}, muzzleFlash() {} },
  };
  const manager = {
    G,
    rng: createRandom(42),
    list: [],
    playerSpeed: 0,
    think(a) {
      a.los = true;
      a.mode = "engage";
      a.exposure = 1;
    },
    requestToken: () => true,
    releaseToken() {},
    provoke() {},
    addWreck() {},
    retire() {},
  };
  const a = createSoldier(manager, def, 0);
  manager.list.push(a);
  a._activate(new Vector3(), { yaw: 0 });
  for (let n = 0; n < 2400; n++) {
    a._update(0.025);
    if (a.combatPhase === "reload") reloads++;
  }
  return { a, shots, discharges, reloads };
}
test("role combat profiles drive actual damage, pellet count, magazines, reload and recycling", () => {
  for (const def of definitions) {
    const { a, shots, discharges, reloads } = combat(def),
      cfg = def.profile;
    assert.ok(discharges > 5, cfg.id);
    assert.ok(reloads > 0, `${cfg.id} reload`);
    assert.equal(shots.length, discharges * cfg.pellets);
    assert.ok(
      shots.every((s) => s.damage === cfg.damage && s.range === cfg.range),
    );
    assert.equal(a.archetype, cfg.id);
    assert.equal(a.hp, cfg.hp);
    a.damage(1000, a.pos, new Vector3());
    a._deactivate();
    a._activate(new Vector3(), { passive: true });
    assert.equal(a.hp, cfg.hp);
    assert.equal(a.ammo, cfg.magazine);
    assert.equal(a.combatPhase, "aim");
    a.animation.dispose();
  }
  assert.ok(
    SOLDIER_ARCHETYPES.scout.runSpeed > SOLDIER_ARCHETYPES.assault.runSpeed,
  );
  assert.ok(SOLDIER_ARCHETYPES.heavy.hp > SOLDIER_ARCHETYPES.breacher.hp);
  assert.ok(
    SOLDIER_ARCHETYPES.marksman.preferredRange >
      SOLDIER_ARCHETYPES.assault.preferredRange,
  );
  const { shots, discharges } = combat(definitions[2]);
  assert.equal(shots.length, discharges * 5);
  assert.ok(shots[0].dir.distanceTo(shots[1].dir) > 0.001);
});
