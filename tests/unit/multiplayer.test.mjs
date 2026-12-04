import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Vector3 } from "three";
import WebSocket from "ws";
import { ProfileStore } from "../../server/profileStore.js";
import { Matchmaker } from "../../server/matchmaker.js";
import { createMultiplayerServer } from "../../server/index.js";
import { TEAM_SPAWNS, MATCH_RULES } from "../../shared/arena.js";

function fixture(rules = {}) {
  const store = new ProfileStore(":memory:");
  let time = 100000;
  const m = new Matchmaker(store, { clock: () => time, rules });
  const records = [];
  const add = (i) => {
    const { profile } = store.create({
        name: `Player ${i}`,
        avatar: "compass",
      }),
      messages = [];
    const peer = m.connect(profile.id, (msg) =>
      messages.push(structuredClone(msg)),
    );
    const rec = { peer, messages, id: profile.id };
    records.push(rec);
    return rec;
  };
  const advance = (seconds, step = 0.05) => {
    for (let elapsed = 0; elapsed < seconds - 1e-7; elapsed += step) {
      time += step * 1000;
      m.tick();
    }
  };
  const start = () => {
    for (let i = 0; i < 10; i++) {
      const p = add(i);
      m.handle(p.peer, { type: "queue:join" });
    }
    const room = [...m.rooms.values()][0];
    for (const p of records) m.handle(p.peer, { type: "match:ready" });
    advance(MATCH_RULES.countdown + 0.05);
    return room;
  };
  return { store, m, records, add, start, advance, now: () => time };
}
test("profile identity and history persist without exposing credentials", () => {
  const dir = mkdtempSync(join(tmpdir(), "saltline-profiles-")),
    file = join(dir, "profiles.sqlite");
  let store = new ProfileStore(file);
  try {
    const { token, profile } = store.create({
      name: "Người chơi",
      avatar: "wolf",
    });
    assert.equal(store.authenticate(token), profile.id);
    assert.equal(store.authenticate("x".repeat(43)), null);
    assert.ok(!("token_hash" in profile));
    assert.throws(() => store.create({ name: "<script>", avatar: "wolf" }));
    assert.throws(() =>
      store.update(profile.id, { name: "A", avatar: "wolf" }),
    );
    store.update(profile.id, { name: "Operator Blue", avatar: "falcon" });
    store.close();
    store = new ProfileStore(file);
    assert.equal(store.authenticate(token), profile.id);
    assert.equal(store.get(profile.id).name, "Operator Blue");
    assert.equal(store.get(profile.id).avatar, "falcon");
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("matchmaking requires ten unique people, forms five-versus-five, handles cancel and separates overflow", () => {
  const f = fixture();
  try {
    for (let i = 0; i < 9; i++) {
      const { peer } = f.add(i);
      f.m.joinQueue(peer);
      f.m.joinQueue(peer);
    }
    assert.equal(f.m.queue.length, 9);
    assert.equal(f.m.rooms.size, 0);
    assert.equal(
      f.m.connect(f.records[0].id, () => {}),
      null,
    );
    f.m.cancelQueue(f.records[0].peer);
    assert.equal(f.m.queue.length, 8);
    f.m.joinQueue(f.records[0].peer);
    f.m.joinQueue(f.add(9).peer);
    const room = [...f.m.rooms.values()][0];
    assert.equal(room.players.length, 10);
    assert.equal(room.phase, "loading");
    assert.equal(room.players.filter((p) => p.team === "blue").length, 5);
    assert.equal(room.players.filter((p) => p.team === "orange").length, 5);
    assert.equal(new Set(room.players.map((p) => p.id)).size, 10);
    f.m.joinQueue(f.add(10).peer);
    assert.equal(f.m.queue.length, 1);
    assert.equal(f.m.rooms.size, 1);
    for (const p of f.records.slice(0, 9))
      f.m.handle(p.peer, { type: "match:ready" });
    f.advance(6);
    assert.equal(room.phase, "loading");
    const beforeReady = f.records[0].messages.length;
    f.m.handle(f.records[0].peer, { type: "match:ready" });
    assert.equal(
      f.records[0].messages.length,
      beforeReady,
      "duplicate ready must not trigger a broadcast loop",
    );
    f.m.handle(f.records[9].peer, { type: "match:ready" });
    assert.equal(room.phase, "countdown");
    f.advance(5.1);
    assert.equal(room.phase, "playing");
    for (const list of Object.values(TEAM_SPAWNS))
      for (const s of list)
        assert.equal(f.m.physics.nav.isWalkable(s.pos[0], s.pos[2]), true);
  } finally {
    f.store.close();
  }
});
test("server simulates input and collision; arbitrary position, NaN and repeated sequences cannot teleport a player", () => {
  const f = fixture();
  try {
    const room = f.start(),
      p = room.players[0],
      start = p.pos.clone();
    f.m.handle(p.peer, {
      type: "input",
      seq: 1,
      x: 0,
      y: 1,
      yaw: 0,
      pitch: 0,
      pos: [900, 900, 900],
      sprint: true,
      weaponId: "pac9",
    });
    f.advance(0.3);
    assert.ok(p.pos.distanceTo(start) > 0);
    assert.ok(p.pos.distanceTo(start) < 2);
    const before = p.pos.clone();
    f.m.handle(p.peer, { type: "input", seq: 1, x: 1, y: 0, yaw: 0, pitch: 0 });
    assert.equal(p.input.x, 0);
    f.m.handle(p.peer, {
      type: "input",
      seq: 2,
      x: Infinity,
      y: 1,
      yaw: 0,
      pitch: 0,
    });
    assert.equal(p.seq, 1);
    for (let i = 2; i < 300; i++) {
      f.m.handle(p.peer, {
        type: "input",
        seq: i,
        x: 0,
        y: 1,
        yaw: 0,
        pitch: 0,
        sprint: true,
      });
      f.advance(0.05);
    }
    assert.ok(p.pos.z >= -23.5);
    assert.ok(p.pos.toArray().every(Number.isFinite));
  } finally {
    f.store.close();
  }
});
test("server owns fire cadence, ammo, cover, friendly fire, kills and respawns", () => {
  const f = fixture({ protection: 0 });
  try {
    const room = f.start(),
      shooter = room.players.find((p) => p.team === "blue"),
      victim = room.players.find((p) => p.team === "orange");
    for (const p of room.players)
      if (p !== shooter && p !== victim) p.pos.set(25, 0, 20);
    shooter.pos.set(-2, 0, 10);
    victim.pos.set(2, 0, 10);
    shooter.yaw = -Math.PI / 2;
    shooter.pitch = 0;
    const fire = () =>
      f.m.handle(shooter.peer, { type: "fire", seq: shooter.shotSeq + 1 });
    fire();
    assert.ok(victim.health < 100);
    const ammo = shooter.ammo.pac9.ammo;
    for (let i = 0; i < 20; i++) fire();
    assert.equal(shooter.ammo.pac9.ammo, ammo);
    for (let i = 0; i < 8 && victim.alive; i++) {
      f.advance(0.09);
      fire();
    }
    assert.equal(victim.alive, false);
    assert.equal(victim.deaths, 1);
    assert.equal(shooter.kills, 1);
    assert.equal(room.score.blue, 1);
    f.advance(5.1);
    assert.equal(victim.alive, true);
    assert.equal(victim.health, 100);
    assert.equal(victim.ammo.pac9.ammo, 30);
    shooter.pos.set(-8, 0, 0);
    victim.pos.set(8, 0, 0);
    shooter.pitch = 0;
    shooter.yaw = -Math.PI / 2;
    f.advance(0.1);
    fire();
    assert.equal(victim.health, 100, "central cover blocks the shot");
    const friend = room.players.find(
      (p) => p.team === shooter.team && p !== shooter,
    );
    shooter.pos.set(-2, 0, 10);
    friend.pos.set(2, 0, 10);
    victim.pos.set(25, 0, 20);
    f.advance(0.1);
    fire();
    assert.equal(friend.health, 100);
    const a = shooter.ammo.pac9,
      initial = a.ammo;
    f.m.handle(shooter.peer, { type: "reload" });
    f.advance(1);
    assert.equal(a.ammo, initial);
    f.advance(1.2);
    assert.equal(a.ammo, 30);
    assert.ok(a.reserve < 150);
  } finally {
    f.store.close();
  }
});
test("disconnect cancels a loading room; in-game reconnect reserves the same slot and enforces grace", () => {
  const f = fixture();
  try {
    for (let i = 0; i < 10; i++) f.m.joinQueue(f.add(i).peer);
    const room = [...f.m.rooms.values()][0];
    f.m.disconnect(f.records[0].peer);
    assert.equal(f.m.rooms.size, 0);
    assert.ok(f.records[1].messages.some((x) => x.type === "cancelled"));
    for (const p of f.records.slice(1)) f.m.joinQueue(p.peer);
    const replacement = f.add(10);
    f.m.joinQueue(replacement.peer);
    const active = [...f.m.rooms.values()][0];
    for (const p of active.players) f.m.handle(p.peer, { type: "match:ready" });
    f.advance(5.1);
    const player = active.players[0],
      id = player.id,
      old = player.peer;
    f.m.disconnect(old);
    assert.equal(player.peer, null);
    f.advance(3);
    const reconnected = f.m.connect(id, () => {});
    assert.equal(reconnected.room, active);
    assert.equal(player.peer, reconnected);
    assert.equal(active.players.length, 10);
    f.m.disconnect(reconnected);
    f.advance(26);
    assert.equal(player.left, true);
  } finally {
    f.store.close();
  }
});
test("score/time endings persist every result once and reset matchmaking eligibility", () => {
  const f = fixture({ seconds: 1 });
  try {
    const room = f.start();
    room.score.blue = 4;
    room.score.orange = 1;
    f.advance(1.1);
    assert.equal(room.phase, "finished");
    assert.equal(room.winner, "blue");
    const p = room.players[0],
      profile = f.store.get(p.id);
    assert.equal(profile.matches, 1);
    assert.equal(profile.history.length, 1);
    assert.ok(profile.xp >= 100);
    f.m.finish(room, "orange", "time");
    assert.equal(f.store.get(p.id).xp, profile.xp);
    assert.equal(f.store.get(p.id).matches, 1);
    const peer = p.peer;
    f.m.leave(peer);
    f.m.joinQueue(peer);
    assert.equal(f.m.queue.length, 1);
    assert.equal(peer.room, null);
  } finally {
    f.store.close();
  }
});
test("real HTTP + WebSocket authenticates ten independent clients and rejects duplicate identities", async () => {
  const app = createMultiplayerServer({ database: ":memory:" });
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${app.server.address().port}`,
    clients = [];
  try {
    assert.equal((await fetch(base + "/api/profile")).status, 401);
    for (let i = 0; i < 10; i++) {
      const res = await fetch(base + "/api/profiles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: `Network ${i}`, avatar: "anchor" }),
      });
      assert.equal(res.status, 201);
      const data = await res.json();
      const ws = new WebSocket(base.replace("http", "ws") + "/socket"),
        events = [];
      clients.push({ ws, events, ...data });
      ws.on("message", (b) => events.push(JSON.parse(b)));
      await new Promise((r) => ws.once("open", r));
      ws.send(JSON.stringify({ type: "authenticate", token: data.token }));
      await until(() => events.some((e) => e.type === "welcome"));
      ws.send(JSON.stringify({ type: "queue:join" }));
    }
    await until(() =>
      clients.every((c) => c.events.some((e) => e.type === "match")),
    );
    const rooms = clients.map(
      (c) => c.events.find((e) => e.type === "match").match,
    );
    assert.equal(new Set(rooms.map((r) => r.id)).size, 1);
    assert.equal(rooms[0].players.length, 10);
    const duplicate = new WebSocket(base.replace("http", "ws") + "/socket");
    await new Promise((r) => duplicate.once("open", r));
    const closed = new Promise((r) =>
      duplicate.once("close", (code) => r(code)),
    );
    duplicate.send(
      JSON.stringify({ type: "authenticate", token: clients[0].token }),
    );
    assert.equal(await closed, 4009);
    const denied = await fetch(base + "/api/profile", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${clients[0].token}`,
      },
      body: JSON.stringify({ name: "Changed", avatar: "wolf" }),
    });
    assert.equal(denied.status, 409);
    clients[0].ws.send(JSON.stringify({ type: "match:leave" }));
    await until(() => clients[1].events.some((e) => e.type === "cancelled"));
  } finally {
    for (const c of clients) c.ws.terminate();
    await Promise.all([app.close(), app.close()]);
  }
});
async function until(check) {
  const deadline = Date.now() + 5000;
  while (!check()) {
    if (Date.now() > deadline) throw Error("Timed out waiting for protocol");
    await new Promise((r) => setTimeout(r, 10));
  }
}

test("client wall prediction emits impacts without predicting damage to network players", async () => {
  const { createCombat } = await import("../../src/game/systems/combat.js");
  const { createEventBus } = await import("../../src/game/core/events.js");
  const events = createEventBus(),
    impacts = [];
  events.on("impact", (e) => impacts.push(e));
  const wall = {
    dist: 2,
    point: new Vector3(0, 1, -2),
    normal: new Vector3(0, 0, 1),
    surface: "metal",
  };
  const combat = createCombat({
    network: {},
    events,
    physics: { raycast: () => wall },
    enemies: {
      raycast() {
        throw Error("network hit authority belongs to server");
      },
    },
  });
  const result = combat.playerShot(new Vector3(0, 1, 0), new Vector3(0, 0, -1));
  assert.equal(result.dist, 2);
  assert.equal(impacts.length, 1);
  assert.equal(result.enemy, null);
  assert.equal(combat.stats.hits, 0);
});

test("late snapshots cannot reopen a match after leaving; new matches and automatic lobby return still work", async () => {
  const { MultiplayerClient } =
    await import("../../src/network/MultiplayerClient.js");
  const previousWS = globalThis.WebSocket,
    previousLocation = globalThis.location;
  let socket;
  class TestSocket {
    static OPEN = 1;
    readyState = 1;
    constructor() {
      socket = this;
      queueMicrotask(() => this.onopen());
    }
    send(text) {
      const message = JSON.parse(text);
      if (message.type === "authenticate")
        queueMicrotask(() => {
          this.deliver({ type: "welcome", profile: { id: "self" } });
          this.deliver({ type: "idle" });
        });
    }
    deliver(message) {
      this.onmessage({ data: JSON.stringify(message) });
    }
    close() {
      this.readyState = 3;
      this.onclose?.({ code: 1000 });
    }
  }
  globalThis.WebSocket = TestSocket;
  globalThis.location = { href: "http://localhost/" };
  let client;
  try {
    client = new MultiplayerClient();
    client.token = "example";
    await client.connect();
    const match = {
      id: "old",
      serverTime: Date.now(),
      phase: "finished",
      players: [],
    };
    socket.deliver({ type: "match", match, self: { id: "self" } });
    client.leave();
    socket.deliver({ type: "match", match, self: { id: "self" } });
    assert.equal(client.state.match, null);
    assert.equal(client.state.panel, "play");
    socket.deliver({ type: "idle" });
    assert.equal(client.state.panel, "play");
    socket.deliver({
      type: "match",
      match: { ...match, id: "new" },
      self: { id: "self" },
    });
    assert.equal(client.state.match.id, "new");
    socket.deliver({ type: "idle" });
    assert.equal(client.state.match, null);
    assert.equal(client.state.panel, "play");
  } finally {
    client?.close();
    globalThis.WebSocket = previousWS;
    globalThis.location = previousLocation;
  }
});

test("authoritative hit snapshots carry direction/location once, reject client impact injection, and clear at respawn", () => {
  const f = fixture();
  try {
    const room = f.start();
    f.advance(2.1);
    const owner = room.players[0],
      target = room.players.find((p) => p.team !== owner.team);
    for (const p of room.players)
      if (p !== owner && p !== target) p.pos.set(26, 0, 21);
    owner.pos.set(-2, 0, 10);
    owner.yaw = -Math.PI / 2;
    owner.pitch = 0;
    owner.input.ads = true;
    target.pos.set(2, 0, 10);
    target.protectedUntil = 0;
    target.vel.set(0.5, 0, 0.2);
    f.m.fire(room, owner);
    assert.equal(target.impact.seq, 1);
    assert.ok(target.impact.dir[0] > 0.99);
    assert.ok(target.impact.point.every(Number.isFinite));
    assert.deepEqual(target.impact.velocity, [0.5, 0, 0.2]);
    assert.equal(
      f.m.snapshot(room).players.find((p) => p.id === target.id).impact.seq,
      1,
    );
    f.m.handle(target.peer, {
      type: "input",
      seq: 1,
      x: 0,
      y: 0,
      yaw: 0,
      pitch: 0,
      weaponId: "pac9",
      impact: { seq: 999, dir: [9, 9, 9] },
    });
    assert.equal(target.impact.seq, 1);
    target.alive = false;
    f.m.handle(target.peer, {
      type: "input",
      seq: 2,
      x: 0,
      y: 0,
      yaw: 0,
      pitch: 0,
      weaponId: "arc6",
    });
    assert.equal(target.weaponId, "pac9");
    f.m.spawn(room, target);
    assert.equal(target.impact, null);
    assert.equal(target.hitSeq, 1);
  } finally {
    f.store.close();
  }
});
