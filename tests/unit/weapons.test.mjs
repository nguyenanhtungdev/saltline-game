import test from "node:test";
import assert from "node:assert/strict";
import { WeaponMechanics } from "../../src/game/weapons/WeaponMechanics.js";
import {
  getWeaponDefinition,
  WEAPON_CATALOG,
} from "../../src/game/weapons/weaponCatalog.js";
import { createCombat } from "../../src/game/systems/combat.js";
import { Vector3 } from "three";
const step = (state, seconds, input) => {
  const result = [];
  for (let t = 0; t < seconds - 1e-8; t += 0.01)
    result.push(...state.step(0.01, input));
  return result;
};
test("six unique slots resolve to distinct weapon profiles", () => {
  assert.equal(new Set(WEAPON_CATALOG.map((w) => w.id)).size, 6);
  assert.deepEqual(
    WEAPON_CATALOG.map((w) => w.slot),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(getWeaponDefinition("m12").pellets, 8);
  assert.throws(() => getWeaponDefinition("missing"), /Unknown/);
});
test("automatic rate follows the configured cadence and consumes ammunition", () => {
  const state = new WeaponMechanics(getWeaponDefinition("vex45"));
  const fired = step(state, 0.91, { fire: true }).filter(
    (e) => e === "fire",
  ).length;
  assert.ok(fired >= 13 && fired <= 15);
  assert.equal(state.ammo, 40 - fired);
});
test("semi automatic weapons fire once per press, even across long frames", () => {
  const state = new WeaponMechanics(getWeaponDefinition("k9"));
  assert.equal(
    step(state, 1, { fire: true }).filter((e) => e === "fire").length,
    1,
  );
  state.step(0.1, { fire: false });
  assert.deepEqual(state.step(0.1, { fire: true }), ["fire"]);
  assert.equal(state.ammo, 13);
});
test("independent magazines survive weapon changes", () => {
  const first = new WeaponMechanics(getWeaponDefinition("vex45")),
    second = new WeaponMechanics(getWeaponDefinition("m12"));
  first.step(0.01, { fire: true });
  first.holster();
  second.step(0.01, { fire: true });
  assert.equal(first.ammo, 39);
  assert.equal(second.ammo, 7);
  first.step(0.01, { fire: false });
  first.step(0.1, { fire: true });
  assert.equal(first.ammo, 38);
});
test("canceling reload never transfers twice or creates ammunition", () => {
  const state = new WeaponMechanics(getWeaponDefinition("k9"));
  state.ammo = 5;
  const total = state.ammo + state.reserve;
  state.requestReload();
  step(state, 0.6, {});
  state.holster();
  assert.equal(state.ammo, 5);
  assert.equal(state.ammo + state.reserve, total);
  state.requestReload();
  step(state, 1.1, {});
  assert.equal(state.ammo, 15);
  state.holster();
  assert.equal(state.ammo + state.reserve, total);
  assert.equal(state.requestReload(), false);
});
test("blocked equip animations cannot fire or start a reload", () => {
  const state = new WeaponMechanics(getWeaponDefinition("arc6"));
  assert.deepEqual(
    step(state, 1, { fire: true, reload: true, blocked: true }),
    [],
  );
  assert.equal(state.ammo, 24);
  assert.equal(state.reload, null);
});
test("pellet raycasts can omit per-ray accuracy accounting", () => {
  const handlers = {},
    enemy = { damage: () => false };
  const combat = createCombat({
    events: {
      on: (name, fn) => {
        handlers[name] = fn;
      },
      emit: () => {},
    },
    physics: { raycast: () => null },
    enemies: {
      raycast: () => ({ enemy, part: "body", point: new Vector3(), dist: 2 }),
    },
  });
  for (let n = 0; n < 8; n++)
    combat.playerShot(new Vector3(), new Vector3(0, 0, -1), {
      recordStats: false,
    });
  assert.equal(combat.stats.shots, 0);
  assert.equal(combat.stats.hits, 0);
  combat.playerShot(new Vector3(), new Vector3(0, 0, -1));
  assert.equal(combat.stats.shots, 1);
  assert.equal(combat.stats.hits, 1);
});

test("automatic cadence stays consistent at 20 and 100 simulation steps per second", () => {
  const profile = getWeaponDefinition("vex45");
  const fireAt = (dt) => {
    const weapon = new WeaponMechanics(profile);
    for (let t = 0; t < 0.95 - 1e-8; t += dt) weapon.step(dt, { fire: true });
    return weapon.shots;
  };
  assert.ok(Math.abs(fireAt(0.05) - fireAt(0.01)) <= 1);
  assert.ok(fireAt(0.05) >= 15);
});
