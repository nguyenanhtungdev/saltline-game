import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { createPhysics } from "../../src/game/physics/physics.js";
import {
  EQUIPMENT,
  createProjectile,
  stepProjectile,
  smokeBlocks,
  smokeRadius,
  blastDamage,
  createEquipmentAction,
  advanceEquipmentAction,
  requestEquipmentThrow,
  canCancelEquipment,
} from "../../shared/equipment.js";
import { ProfileStore } from "../../server/profileStore.js";
import { Matchmaker } from "../../server/matchmaker.js";
import {
  createTacticalMap,
  mapViewport,
} from "../../src/game/tactical/createTacticalMap.js";
const vec = (x, y, z) => new Vector3(x, y, z);
function physics() {
  return createPhysics({
    definition: {
      physics: {
        nav: { minX: -30, maxX: 30, minZ: -30, maxZ: 30 },
        bounds: { min: [-30, 0, -30], max: [30, 20, 30] },
        coastlineX: 1000,
      },
    },
  });
}
function match() {
  let time = 100000;
  const store = new ProfileStore(":memory:"),
    m = new Matchmaker(store, {
      clock: () => time,
      rules: { countdown: 0, protection: 0 },
    });
  for (let n = 0; n < 10; n++) {
    const { profile } = store.create({ name: `Utility ${n}`, avatar: "wolf" });
    const peer = m.connect(profile.id, () => {});
    m.joinQueue(peer);
  }
  const room = [...m.rooms.values()][0];
  for (const p of room.players) m.handle(p.peer, { type: "match:ready" });
  const advance = (seconds) => {
    for (let n = 0; n < Math.round(seconds / 0.05); n++) {
      time += 50;
      m.tick();
    }
  };
  advance(0.05);
  const owner = room.players[0],
    victim = room.players.find((p) => p.team !== owner.team),
    friend = room.players.find((p) => p !== owner && p.team === owner.team);
  owner.pos.set(-2, 0, 10);
  owner.yaw = -Math.PI / 2;
  victim.pos.set(-0.6, 0, 10);
  friend.pos.set(2, 0, 11);
  return { store, m, room, owner, victim, friend, advance };
}
test("swept grenades bounce against thin walls, settle on floor and detonate at the same fuse across tick sizes", () => {
  const world = physics();
  world.addBox([2, 0, -2], [2.05, 8, 2]);
  for (const dt of [0.05, 0.01]) {
    const p = createProjectile(1, "frag", vec(0, 1.6, 0), vec(1, 0, 0), world);
    let exploded = false;
    for (let n = 0; n < 1000 && !exploded; n++) {
      exploded = stepProjectile(p, dt, world);
      assert.ok(p.pos.x < 2.01);
      assert.ok(p.pos.y >= 0.06);
    }
    assert.ok(exploded);
    assert.ok(p.bounces > 0);
    assert.ok(Math.abs(p.age - EQUIPMENT.frag.fuse) < 0.012);
  }
});
test("throw origin cannot be placed on the far side of a nearby wall", () => {
  const world = physics();
  world.addBox([0.2, 0, -1], [0.25, 4, 1]);
  const p = createProjectile(1, "smoke", vec(0, 1.6, 0), vec(1, 0, 0), world);
  assert.equal(p.pos.x, 0);
  stepProjectile(p, 0.05, world);
  assert.ok(p.pos.x < 0.2);
});
test("blast damage has falloff and solid cover protection; visual smoke does not become bullet geometry", () => {
  const world = physics(),
    origin = vec(0, 1, 0);
  assert.ok(
    blastDamage(origin, vec(1, 1, 0), world) >
      blastDamage(origin, vec(4, 1, 0), world),
  );
  assert.equal(blastDamage(origin, vec(7, 1, 0), world), 0);
  world.addBox([2, 0, -1], [2.1, 4, 1]);
  assert.equal(blastDamage(origin, vec(3, 1, 0), world), 0);
  assert.equal(world.lineOfSight(origin, vec(1, 1, 0)), true);
});
test("smoke grows, blocks sight from inside and across its volume, clears over its ceiling, then dissipates", () => {
  const c = { id: 1, pos: vec(0, 0.075, 0), age: 2 };
  assert.equal(smokeRadius(c), 4.8);
  assert.equal(smokeBlocks(vec(-8, 1.6, 0), vec(8, 1.6, 0), [c]), true);
  assert.equal(smokeBlocks(vec(0, 1.6, 0), vec(8, 1.6, 0), [c]), true);
  assert.equal(smokeBlocks(vec(-8, 6, 0), vec(8, 6, 0), [c]), false);
  c.age = 16;
  assert.equal(smokeBlocks(vec(-8, 1.6, 0), vec(8, 1.6, 0), [c]), false);
});
test("server knife needs reach, respects walls and blocks gunfire while hands are occupied", () => {
  const f = match();
  try {
    f.m.handle(f.owner.peer, { type: "utility", seq: 1, kind: "knife" });
    const ammo = f.owner.ammo.pac9.ammo;
    f.m.handle(f.owner.peer, { type: "fire", seq: 1 });
    assert.equal(f.owner.ammo.pac9.ammo, ammo);
    assert.equal(f.victim.health, 100);
    f.advance(0.25);
    assert.equal(f.victim.health, 35);
    f.m.handle(f.owner.peer, { type: "utility", seq: 2, kind: "knife" });
    f.advance(0.6);
    assert.equal(f.victim.health, 35);
    f.m.physics.addBox([-1.5, 0, 9.5], [-1.4, 3, 10.5]);
    f.m.handle(f.owner.peer, { type: "utility", seq: 3, kind: "knife" });
    f.advance(0.25);
    assert.equal(f.victim.health, 35);
  } finally {
    f.store.close();
  }
});
test("server consumes throws once, rejects replay and empty inventory, broadcasts projectiles and refills on respawn", () => {
  const f = match();
  try {
    f.m.handle(f.owner.peer, { type: "utility", seq: 1, kind: "smoke" });
    assert.equal(f.owner.equipment.smoke, 1);
    f.advance(3);
    assert.equal(f.room.projectiles.length, 0);
    assert.equal(f.room.smokes.length, 0);
    assert.equal(f.owner.utility.phase, "holding");
    f.m.handle(f.owner.peer, {
      type: "utility",
      seq: 2,
      kind: "smoke",
      intent: "throw",
      actionSeq: 1,
    });
    f.advance(0.2);
    assert.equal(f.room.projectiles.length, 1);
    assert.equal(f.m.snapshot(f.room).projectiles[0].kind, "smoke");
    f.advance(1.1);
    f.m.handle(f.owner.peer, {
      type: "utility",
      seq: 2,
      kind: "smoke",
      intent: "throw",
      actionSeq: 1,
    });
    assert.equal(f.owner.equipment.smoke, 1);
    f.m.handle(f.owner.peer, { type: "utility", seq: 3, kind: "smoke" });
    assert.equal(f.owner.equipment.smoke, 0);
    f.m.handle(f.owner.peer, {
      type: "utility",
      seq: 4,
      kind: "smoke",
      intent: "throw",
      actionSeq: 3,
    });
    f.advance(1.1);
    f.m.handle(f.owner.peer, { type: "utility", seq: 5, kind: "smoke" });
    assert.equal(f.owner.utility, null);
    f.advance(1);
    assert.ok(f.room.smokes.length > 0);
    f.m.spawn(f.room, f.owner);
    assert.deepEqual(f.owner.equipment, { frag: 2, smoke: 2 });
    assert.equal(f.owner.utility, null);
  } finally {
    f.store.close();
  }
});
test("pin removal holds indefinitely, early manual throws wait for the pin, and release is once across tick sizes", () => {
  for (const kind of ["frag", "smoke"])
    for (const dt of [0.01, 0.05, 0.3]) {
      const action = createEquipmentAction(kind);
      for (let t = 0; t < 10; t += dt) {
        const step = advanceEquipmentAction(action, dt);
        assert.equal(step.release, false);
        assert.equal(step.done, false);
      }
      assert.equal(action.phase, "holding");
      assert.equal(canCancelEquipment(action), true);
      assert.equal(requestEquipmentThrow(action), true);
      assert.equal(requestEquipmentThrow(action), false);
      assert.equal(canCancelEquipment(action), false);
      let releases = 0,
        done = false;
      for (let t = 0; t < 1; t += dt) {
        const step = advanceEquipmentAction(action, dt);
        releases += +step.release;
        done ||= step.done;
      }
      assert.equal(releases, 1);
      assert.equal(done, true);
      const early = createEquipmentAction(kind);
      requestEquipmentThrow(early);
      assert.equal(advanceEquipmentAction(early, 0.4).release, false);
      assert.equal(advanceEquipmentAction(early, 0.1).release, false);
      assert.equal(advanceEquipmentAction(early, 0.1).release, true);
    }
});
test("server rejects unprepared/stale throws, refunds only an unthrown item once and blocks guns during a long hold", () => {
  const f = match();
  const send = (seq, intent, actionSeq) =>
    f.m.handle(f.owner.peer, {
      type: "utility",
      seq,
      kind: "frag",
      intent,
      actionSeq,
    });
  try {
    send(1, "throw");
    assert.equal(f.owner.utility, null);
    send(2, "prepare");
    f.advance(8);
    assert.equal(f.owner.equipment.frag, 1);
    assert.equal(f.room.projectiles.length, 0);
    const ammo = f.owner.ammo.pac9.ammo;
    f.m.handle(f.owner.peer, { type: "fire", seq: 1 });
    assert.equal(f.owner.ammo.pac9.ammo, ammo);
    send(3, "throw", 0);
    f.advance(0.5);
    assert.equal(f.room.projectiles.length, 0);
    send(4, "cancel", 2);
    assert.equal(f.owner.equipment.frag, 2);
    send(5, "cancel", 2);
    assert.equal(f.owner.equipment.frag, 2);
    f.advance(0.25);
    send(6, "prepare");
    send(7, "throw", 6);
    send(8, "cancel", 6);
    assert.equal(f.owner.equipment.frag, 1);
    f.advance(0.5);
    assert.equal(f.room.projectiles.length, 0);
    f.advance(0.1);
    assert.equal(f.room.projectiles.length, 1);
    assert.ok(f.room.projectiles[0].age < 0.1);
    f.m.spawn(f.room, f.owner);
    send(9, "throw", 6);
    assert.equal(f.owner.utility, null);
    assert.deepEqual(f.owner.equipment, { frag: 2, smoke: 2 });
  } finally {
    f.store.close();
  }
});
test("server explosion awards enemy kill/score, spares teammates and can damage the thrower", () => {
  const f = match();
  try {
    f.victim.pos.set(2, 0, 10);
    f.victim.health = 40;
    f.room.projectiles.push({
      id: 1,
      kind: "frag",
      owner: f.owner.id,
      pos: vec(2, 0.1, 10),
      vel: vec(0, 0, 0),
      age: 2.39,
      resting: true,
      bounces: 1,
    });
    f.advance(0.05);
    assert.equal(f.victim.alive, false);
    assert.equal(f.owner.kills, 1);
    assert.equal(f.room.score[f.owner.team], 1);
    assert.equal(f.friend.health, 100);
    assert.ok(f.owner.health < 100);
    assert.equal(f.room.projectiles.length, 0);
  } finally {
    f.store.close();
  }
});
test("minimap fits full world bounds, follows player in local view, and only reveals visible hostile contacts", () => {
  const bounds = { minX: -74, maxX: 64, minZ: -62, maxZ: 58 };
  const full = mapViewport(bounds, [60, 50], true);
  assert.ok(
    full.x <= bounds.minX &&
      full.x + full.size >= bounds.maxX &&
      full.z <= bounds.minZ &&
      full.z + full.size >= bounds.maxZ,
  );
  assert.deepEqual(mapViewport(bounds, [10, 20], false), {
    x: -12,
    z: -2,
    size: 44,
  });
  const world = physics();
  world.addBox([1, 0, -5], [3, 3, -4]);
  const G = {
    definition: { tag: "QA", name: "Test", physics: { nav: bounds } },
    physics: world,
    player: { pos: vec(0, 0, 0), eye: vec(0, 1.68, 0) },
    camera: { getWorldDirection: (out) => out.set(0, 0, -1) },
    equipment: { expanded: false, clouds: [], blocksSight: () => false },
    enemies: {
      list: [
        { id: 1, alive: true, pos: vec(0, 0, -5) },
        { id: 2, alive: true, pos: vec(2, 0, -7) },
        { id: 3, alive: true, pos: vec(0, 0, 15) },
      ],
    },
  };
  assert.deepEqual(
    createTacticalMap(G)
      .snapshot()
      .contacts.map((c) => c.id),
    ["1"],
  );
  G.equipment.blocksSight = () => true;
  assert.equal(createTacticalMap(G).snapshot().contacts.length, 0);
});
