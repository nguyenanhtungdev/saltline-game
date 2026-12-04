import { randomUUID } from "node:crypto";
import { Vector3 } from "three";
import { MATCH_RULES, TEAM_SPAWNS } from "../shared/arena.js";
import { WEAPON_CATALOG } from "../src/game/weapons/weaponCatalog.js";
import { createArenaPhysics } from "./arenaPhysics.js";
import {
  EQUIPMENT,
  freshEquipment,
  aimDirection,
  createProjectile,
  stepProjectile,
  blastDamage,
  createEquipmentAction,
  advanceEquipmentAction,
  requestEquipmentThrow,
  canCancelEquipment,
} from "../shared/equipment.js";
const weapons = new Map(WEAPON_CATALOG.map((w) => [w.id, w]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const freshAmmo = () =>
  Object.fromEntries(
    WEAPON_CATALOG.map((w) => [
      w.id,
      { ammo: w.magSize, reserve: w.reserve, reload: null },
    ]),
  );
const finite = (n) => typeof n === "number" && Number.isFinite(n);
const publicPlayer = (p) => ({
  id: p.id,
  name: p.name,
  avatar: p.avatar,
  team: p.team,
  pos: p.pos.toArray(),
  yaw: p.yaw,
  pitch: p.pitch,
  health: Math.ceil(p.health),
  alive: p.alive,
  impact: p.impact || null,
  velocity: p.vel.toArray(),
  kills: p.kills,
  deaths: p.deaths,
  connected: !!p.peer,
  left: p.left,
  ready: p.ready,
  respawnAt: p.respawnAt,
  protectedUntil: p.protectedUntil,
  weaponId: p.weaponId,
  reloadProgress: p.reloadProgress || 0,
  speed: Math.hypot(p.vel.x, p.vel.z),
  crouch: !!p.input.crouch,
  utility: p.utility
    ? {
        kind: p.utility.kind,
        seq: p.utility.seq,
        phase: p.utility.phase,
        elapsed: p.utility.elapsed,
        released: p.utility.released,
        throwRequested: p.utility.throwRequested,
      }
    : null,
});
/** Match state, movement, damage, ammunition and results are server-owned. */
export class Matchmaker {
  constructor(profiles, { clock = () => Date.now(), rules = {} } = {}) {
    this.profiles = profiles;
    this.clock = clock;
    this.rules = { ...MATCH_RULES, ...rules };
    this.peers = new Map();
    this.queue = [];
    this.rooms = new Map();
    this.physics = createArenaPhysics();
    this.lastTick = this.clock();
  }
  send(peer, message) {
    if (peer) peer.send(message);
  }
  connect(id, send) {
    if (this.peers.has(id)) return null;
    const peer = { id, send, room: null, queued: false };
    this.peers.set(id, peer);
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.id === id && !p.left);
      if (player) {
        player.peer = peer;
        player.disconnectedAt = null;
        peer.room = room;
        break;
      }
    }
    this.send(peer, { type: "welcome", profile: this.profiles.get(id) });
    if (peer.room) this.sendRoom(peer, peer.room);
    else this.send(peer, { type: "idle" });
    return peer;
  }
  disconnect(peer) {
    if (this.peers.get(peer.id) !== peer) return;
    this.peers.delete(peer.id);
    this.cancelQueue(peer);
    if (peer.room) {
      const room = peer.room,
        p = room.players.find((p) => p.id === peer.id);
      p.peer = null;
      p.disconnectedAt = this.clock();
      p.input = {};
      p.utility = null;
      if (room.phase === "loading" || room.phase === "countdown")
        this.cancelRoom(
          room,
          "Một người chơi đã mất kết nối. Hãy tìm trận lại.",
        );
      else
        this.broadcast(room, {
          type: "notice",
          text: `${p.name} đã mất kết nối.`,
        });
    }
  }
  handle(peer, msg) {
    if (!msg || typeof msg.type !== "string") return;
    if (msg.type === "queue:join") return this.joinQueue(peer);
    if (msg.type === "queue:cancel") return this.cancelQueue(peer);
    if (msg.type === "match:leave") return this.leave(peer);
    const room = peer.room,
      p = room?.players.find((p) => p.id === peer.id);
    if (!room || !p || p.left) return;
    if (msg.type === "match:ready" && room.phase === "loading") {
      if (p.ready) return;
      p.ready = true;
      if (room.players.every((x) => x.ready && x.peer)) {
        room.phase = "countdown";
        room.startsAt = this.clock() + this.rules.countdown * 1000;
        room.endsAt = room.startsAt + this.rules.seconds * 1000;
      }
      this.broadcastState(room);
      return;
    }
    if (
      msg.type === "input" &&
      Number.isSafeInteger(msg.seq) &&
      msg.seq > p.seq &&
      [msg.x, msg.y, msg.yaw, msg.pitch].every(finite)
    ) {
      p.seq = msg.seq;
      const norm = Math.max(1, Math.hypot(msg.x, msg.y));
      p.input = {
        x: clamp(msg.x / norm, -1, 1),
        y: clamp(msg.y / norm, -1, 1),
        sprint: !!msg.sprint,
        crouch: !!msg.crouch,
        ads: !!msg.ads,
        fire: !!msg.fire,
      };
      p.jump ||= !!msg.jump;
      p.lastInput = this.clock();
      p.yaw =
        ((((msg.yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) %
          (Math.PI * 2)) -
        Math.PI;
      p.pitch = clamp(msg.pitch, -1.5, 1.5);
      if (
        p.alive &&
        !p.utility &&
        weapons.has(msg.weaponId) &&
        msg.weaponId !== p.weaponId
      ) {
        p.ammo[p.weaponId].reload = null;
        p.weaponId = msg.weaponId;
        p.switchUntil = this.clock() + 220;
      }
      return;
    }
    if (room.phase !== "playing" || !p.alive || !p.peer) return;
    if (
      msg.type === "utility" &&
      Number.isSafeInteger(msg.seq) &&
      msg.seq > p.utilitySeq
    ) {
      p.utilitySeq = msg.seq;
      if (msg.intent === "throw" || msg.intent === "cancel") {
        if (
          !p.utility ||
          p.utility.seq !== msg.actionSeq ||
          p.utility.kind !== msg.kind
        )
          return;
        if (msg.intent === "throw") {
          if (requestEquipmentThrow(p.utility)) {
            p.nextUtilityAt =
              this.clock() + EQUIPMENT[msg.kind].cooldown * 1000;
          }
        } else if (canCancelEquipment(p.utility)) {
          p.equipment[p.utility.kind]++;
          p.utility = null;
          p.nextUtilityAt = this.clock() + 200;
          p.utilityLockUntil = this.clock();
        }
      } else if (msg.intent === undefined || msg.intent === "prepare") {
        this.useUtility(room, p, msg.kind);
      }
    }
    if (msg.type === "reload") this.reload(p);
    if (
      msg.type === "fire" &&
      Number.isSafeInteger(msg.seq) &&
      msg.seq > p.shotSeq
    ) {
      p.shotSeq = msg.seq;
      this.fire(room, p);
    }
  }
  joinQueue(peer) {
    if (peer.room || peer.queued) return;
    peer.queued = true;
    this.queue.push(peer);
    while (this.queue.length >= this.rules.players) {
      const group = this.queue.splice(0, this.rules.players);
      this.createRoom(group);
    }
    this.notifyQueue();
  }
  cancelQueue(peer) {
    if (!peer.queued) return;
    peer.queued = false;
    this.queue = this.queue.filter((p) => p !== peer);
    this.send(peer, { type: "idle" });
    this.notifyQueue();
  }
  notifyQueue() {
    for (const p of this.queue)
      this.send(p, {
        type: "queue",
        count: this.queue.length,
        required: this.rules.players,
      });
  }
  createRoom(peers) {
    const room = {
      id: randomUUID(),
      phase: "loading",
      createdAt: this.clock(),
      startsAt: 0,
      endsAt: 0,
      score: { blue: 0, orange: 0 },
      players: [],
      projectiles: [],
      smokes: [],
      projectileSeq: 0,
      winner: null,
      reason: null,
    };
    const sorted = peers
        .map((peer) => ({ peer, profile: this.profiles.get(peer.id) }))
        .sort((a, b) => b.profile.xp - a.profile.xp),
      teams = { blue: [], orange: [] },
      ratings = { blue: 0, orange: 0 };
    for (const { peer, profile } of sorted) {
      const team =
        teams.blue.length >= this.rules.teamSize
          ? "orange"
          : teams.orange.length >= this.rules.teamSize
            ? "blue"
            : ratings.blue <= ratings.orange
              ? "blue"
              : "orange";
      const p = {
        id: profile.id,
        name: profile.name,
        avatar: profile.avatar,
        team,
        slot: teams[team].length,
        peer,
        ready: false,
        left: false,
        kills: 0,
        deaths: 0,
        pos: new Vector3(),
        vel: new Vector3(),
        yaw: 0,
        pitch: 0,
        health: 100,
        alive: true,
        input: {},
        seq: 0,
        shotSeq: 0,
        hitSeq: 0,
        impact: null,
        utilitySeq: 0,
        lastInput: 0,
        weaponId: "pac9",
        ammo: freshAmmo(),
        nextFireAt: 0,
        switchUntil: 0,
        respawnAt: 0,
        spawnCount: 0,
        protectedUntil: 0,
        lastHit: 0,
        onGround: true,
      };
      teams[team].push(p);
      ratings[team] += profile.xp;
      room.players.push(p);
      peer.room = room;
      peer.queued = false;
      this.spawn(room, p);
    }
    this.rooms.set(room.id, room);
    for (const p of room.players) this.sendRoom(p.peer, room);
  }
  snapshot(room) {
    return {
      id: room.id,
      mapId: "arena",
      phase: room.phase,
      serverTime: this.clock(),
      startsAt: room.startsAt,
      endsAt: room.endsAt,
      score: room.score,
      rules: this.rules,
      winner: room.winner,
      reason: room.reason,
      players: room.players.map(publicPlayer),
      projectiles: room.projectiles.map((p) => ({
        id: p.id,
        kind: p.kind,
        pos: p.pos.toArray(),
        vel: p.vel.toArray(),
        age: p.age,
      })),
      smokes: room.smokes.map((s) => ({
        id: s.id,
        pos: s.pos.toArray(),
        age: s.age,
      })),
    };
  }
  sendRoom(peer, room) {
    if (!peer) return;
    const p = room.players.find((p) => p.id === peer.id);
    this.send(peer, {
      type: "match",
      match: this.snapshot(room),
      self: {
        id: p.id,
        team: p.team,
        ammo: p.ammo,
        shotSeq: p.shotSeq,
        equipment: p.equipment,
        utilitySeq: p.utilitySeq,
        spawnCount: p.spawnCount,
        seq: p.seq,
      },
    });
  }
  broadcast(room, event) {
    for (const p of room.players) if (!p.left) this.send(p.peer, event);
  }
  broadcastState(room) {
    for (const p of room.players) if (!p.left) this.sendRoom(p.peer, room);
  }
  spawn(room, p) {
    // Prefer an unoccupied team spawn farthest from live opponents.
    const options = TEAM_SPAWNS[p.team];
    let best = options[p.slot],
      score = -Infinity;
    for (let i = 0; i < options.length; i++) {
      const s = options[(i + p.slot) % options.length],
        v = new Vector3(...s.pos);
      const enemies = room.players.filter(
        (x) => x.team !== p.team && x.alive && !x.left,
      );
      const nearFriend = room.players.some(
        (x) =>
          x !== p && x.team === p.team && x.alive && x.pos.distanceTo(v) < 1.5,
      );
      const value =
        (enemies.length
          ? Math.min(...enemies.map((x) => x.pos.distanceTo(v)))
          : 100) - (nearFriend ? 1000 : 0);
      if (value > score) {
        score = value;
        best = s;
      }
    }
    p.pos.fromArray(best.pos);
    p.yaw = best.yaw;
    p.pitch = 0;
    p.vel.set(0, 0, 0);
    p.health = 100;
    p.impact = null;
    p.alive = true;
    p.onGround = true;
    p.input = {};
    p.jump = false;
    p.respawnAt = 0;
    p.spawnCount++;
    p.ammo = freshAmmo();
    p.equipment = freshEquipment();
    p.utility = null;
    p.nextUtilityAt = p.utilityLockUntil = 0;
    p.weaponId = "pac9";
    p.nextFireAt = p.switchUntil = 0;
    p.protectedUntil = this.clock() + this.rules.protection * 1000;
  }
  reload(p) {
    const w = weapons.get(p.weaponId),
      a = p.ammo[p.weaponId];
    if (
      p.utility ||
      a.reload ||
      a.ammo >= w.magSize ||
      a.reserve <= 0 ||
      this.clock() < p.switchUntil
    )
      return;
    const count = Math.min(w.magSize - a.ammo, a.reserve);
    a.reload = {
      start: this.clock(),
      count,
      loaded: 0,
      duration:
        w.reloadStyle === "tube"
          ? w.reloadOpen + count * w.shellTime + w.reloadClose
          : w.id === "pac9" && a.ammo === 0
            ? 2.72
            : w.reload,
    };
  }
  updateAmmo(p, now) {
    const w = weapons.get(p.weaponId),
      a = p.ammo[p.weaponId],
      r = a.reload;
    p.reloadProgress = 0;
    if (!r) return;
    const elapsed = (now - r.start) / 1000;
    p.reloadProgress = Math.min(1, elapsed / r.duration);
    const target =
      w.reloadStyle === "tube"
        ? Math.min(
            r.count,
            Math.max(
              0,
              Math.floor((elapsed - w.reloadOpen + 1e-6) / w.shellTime),
            ),
          )
        : elapsed >= r.duration * 0.72
          ? r.count
          : 0;
    const delta = target - r.loaded;
    if (delta > 0) {
      a.ammo += delta;
      a.reserve -= delta;
      r.loaded = target;
    }
    if (elapsed >= r.duration) {
      a.reload = null;
      p.reloadProgress = 0;
    }
  }
  fire(room, p) {
    const now = this.clock(),
      w = weapons.get(p.weaponId),
      a = p.ammo[p.weaponId];
    if (
      now + 25 < p.nextFireAt ||
      now < p.switchUntil ||
      p.utility ||
      now < p.utilityLockUntil ||
      a.reload
    )
      return;
    if (a.ammo <= 0) {
      this.reload(p);
      return;
    }
    p.nextFireAt = Math.max(now - 25, p.nextFireAt) + 60000 / w.rpm;
    a.ammo--;
    p.protectedUntil = 0; // Firing ends spawn protection.
    const origin = p.pos
      .clone()
      .add(new Vector3(0, p.input.crouch ? 1.05 : 1.68, 0));
    const aim = new Vector3(
      -Math.sin(p.yaw) * Math.cos(p.pitch),
      Math.sin(p.pitch),
      -Math.cos(p.yaw) * Math.cos(p.pitch),
    );
    const rays = [],
      damage = new Map();
    for (let pellet = 0; pellet < w.pellets; pellet++) {
      const spread = p.input.ads ? w.adsSpread : w.hipSpread;
      const dir = aim
        .clone()
        .add(
          new Vector3(
            (Math.random() - 0.5) * spread * 2,
            (Math.random() - 0.5) * spread * 2,
            (Math.random() - 0.5) * spread * 2,
          ),
        )
        .normalize();
      const wall = this.physics.raycast(origin, dir, w.range);
      let distance = wall?.dist ?? w.range,
        target = null,
        head = false;
      for (const other of room.players) {
        if (other === p || !other.alive || other.left) continue;
        const hit = hitPlayer(origin, dir, other, distance);
        if (hit) {
          distance = hit.dist;
          target = other;
          head = hit.head;
        }
      }
      if (target && target.team !== p.team && now >= target.protectedUntil) {
        const previous = damage.get(target) || { amount: 0, head: false };
        previous.amount += w.damage * (head ? 2.2 : 1);
        previous.head ||= head;
        previous.point = origin
          .clone()
          .addScaledVector(dir, distance)
          .toArray();
        previous.dir = dir.toArray();
        damage.set(target, previous);
      }
      rays.push(origin.clone().addScaledVector(dir, distance).toArray());
    }
    this.broadcast(room, {
      type: "shot",
      id: p.id,
      weaponId: w.id,
      origin: origin.toArray(),
      rays,
    });
    for (const [target, hit] of damage) {
      target.impact = {
        seq: ++target.hitSeq,
        amount: hit.amount,
        part: hit.head ? "head" : "body",
        point: hit.point,
        dir: hit.dir,
        velocity: target.vel.toArray(),
        at: now,
      };
      target.health = Math.max(0, target.health - hit.amount);
      target.lastHit = now;
      this.send(p.peer, {
        type: "hit",
        killed: target.health === 0,
        head: hit.head,
      });
      this.send(target.peer, {
        type: "damage",
        from: origin.toArray(),
        health: target.health,
        impact: target.impact,
      });
      if (!target.health) {
        target.alive = false;
        target.utility = null;
        target.deaths++;
        target.respawnAt = now + this.rules.respawn * 1000;
        target.input = {};
        target.vel.set(0, 0, 0);
        p.kills++;
        room.score[p.team]++;
        this.broadcast(room, {
          type: "kill",
          killer: p.name,
          victim: target.name,
          team: p.team,
          weaponId: w.id,
        });
      }
    }
    if (room.score[p.team] >= this.rules.scoreLimit)
      this.finish(room, p.team, "score");
  }
  useUtility(room, p, kind) {
    if (!Object.hasOwn(EQUIPMENT, kind)) return;
    const now = this.clock(),
      rule = EQUIPMENT[kind];
    if (
      p.utility ||
      now < p.nextUtilityAt ||
      now < p.switchUntil ||
      p.ammo[p.weaponId].reload
    )
      return;
    if (kind !== "knife" && p.equipment[kind] <= 0) return;
    if (kind !== "knife") p.equipment[kind]--;
    p.utility = { ...createEquipmentAction(kind), seq: p.utilitySeq };
    p.nextUtilityAt = now + rule.cooldown * 1000;
    p.utilityLockUntil = now + rule.duration * 1000;
    p.protectedUntil = 0;
    this.broadcast(room, { type: "utility", id: p.id, kind });
  }
  updateUtility(room, p, dt) {
    const action = p.utility;
    if (!action) return;
    const rule = EQUIPMENT[action.kind];
    const step = advanceEquipmentAction(action, dt);
    if (step.release) {
      const origin = p.pos
        .clone()
        .add(new Vector3(0, p.input.crouch ? 1.05 : 1.68, 0));
      const dir = aimDirection(p.yaw, p.pitch);
      if (action.kind === "knife") {
        const wall = this.physics.raycast(origin, dir, rule.range);
        let distance = wall?.dist ?? rule.range,
          target = null;
        for (const other of room.players) {
          if (other === p || !other.alive || other.left) continue;
          const hit = hitPlayer(origin, dir, other, distance);
          if (hit) {
            target = other;
            distance = hit.dist;
          }
        }
        if (target)
          this.utilityDamage(room, p, target, rule.damage, origin, "knife");
      } else {
        room.projectiles.push(
          createProjectile(
            ++room.projectileSeq,
            action.kind,
            origin,
            dir,
            this.physics,
            p.id,
          ),
        );
      }
    }
    if (step.done) p.utility = null;
  }
  updateProjectiles(room, dt) {
    for (const c of room.smokes) c.age += dt;
    room.smokes = room.smokes.filter((c) => c.age < EQUIPMENT.smoke.life);
    const pending = [];
    for (const projectile of room.projectiles) {
      if (!stepProjectile(projectile, dt, this.physics)) {
        pending.push(projectile);
        continue;
      }
      const origin = projectile.pos.clone();
      this.broadcast(room, {
        type: "detonate",
        id: projectile.id,
        kind: projectile.kind,
        pos: origin.toArray(),
      });
      if (projectile.kind === "smoke") {
        room.smokes.push({ id: projectile.id, pos: origin, age: 0 });
        room.smokes = room.smokes.slice(-20);
      } else {
        const owner = room.players.find((p) => p.id === projectile.owner);
        for (const target of room.players) {
          if (room.phase !== "playing") break;
          if (!target.alive || target.left) continue;
          const point = target.pos
            .clone()
            .add(new Vector3(0, target.input.crouch ? 0.65 : 1, 0));
          const amount = blastDamage(origin, point, this.physics);
          if (amount > 0 && owner)
            this.utilityDamage(room, owner, target, amount, origin, "frag");
        }
      }
    }
    room.projectiles = pending;
  }
  utilityDamage(room, owner, target, amount, origin, kind) {
    const now = this.clock(),
      suicide = owner === target;
    if (
      (!suicide && owner.team === target.team) ||
      now < target.protectedUntil ||
      target.left ||
      !target.alive
    )
      return;
    const point = target.pos
      .clone()
      .add(new Vector3(0, kind === "knife" ? 1.35 : 0.85, 0));
    target.impact = {
      seq: ++target.hitSeq,
      amount,
      part: kind === "frag" ? "blast" : "body",
      point: point.toArray(),
      dir: point.clone().sub(origin).normalize().toArray(),
      velocity: target.vel.toArray(),
      at: now,
    };
    target.health = Math.max(0, target.health - amount);
    target.lastHit = now;
    if (!suicide)
      this.send(owner.peer, {
        type: "hit",
        killed: !target.health,
        head: false,
      });
    this.send(target.peer, {
      type: "damage",
      from: origin.toArray(),
      health: target.health,
      impact: target.impact,
    });
    if (target.health) return;
    target.alive = false;
    target.deaths++;
    target.utility = null;
    target.respawnAt = now + this.rules.respawn * 1000;
    target.input = {};
    target.vel.set(0, 0, 0);
    if (!suicide) {
      owner.kills++;
      room.score[owner.team]++;
    }
    this.broadcast(room, {
      type: "kill",
      killer: owner.name,
      victim: target.name,
      team: owner.team,
      weaponId: kind,
    });
    if (room.score[owner.team] >= this.rules.scoreLimit)
      this.finish(room, owner.team, "score");
  }
  tick() {
    const now = this.clock(),
      dt = Math.min(0.1, Math.max(0, (now - this.lastTick) / 1000));
    this.lastTick = now;
    for (const room of [...this.rooms.values()]) {
      if (
        room.phase === "loading" &&
        now - room.createdAt > this.rules.loadingTimeout * 1000
      ) {
        this.cancelRoom(room, "Hết thời gian chờ tải map. Hãy tìm trận lại.");
        continue;
      }
      if (room.phase === "countdown" && now >= room.startsAt) {
        room.phase = "playing";
        for (const p of room.players)
          p.protectedUntil = now + this.rules.protection * 1000;
      }
      if (room.phase === "playing") {
        for (const p of room.players) {
          if (p.left) continue;
          if (!p.peer) {
            if (now - p.disconnectedAt >= this.rules.disconnectGrace * 1000)
              p.left = true;
            continue;
          }
          if (!p.alive) {
            if (now >= p.respawnAt) this.spawn(room, p);
            continue;
          }
          if (now - p.lastHit > 4000)
            p.health = Math.min(100, p.health + 25 * dt);
          this.updateUtility(room, p, dt);
          this.updateAmmo(p, now);
          this.move(p, dt, now);
        }
        this.updateProjectiles(room, dt);
        if (room.phase !== "playing") continue;
        const available = (team) =>
          room.players.some((p) => p.team === team && !p.left);
        if (!available("blue") || !available("orange"))
          this.finish(
            room,
            !available("blue")
              ? !available("orange")
                ? null
                : "orange"
              : "blue",
            "forfeit",
          );
        else if (now >= room.endsAt)
          this.finish(
            room,
            room.score.blue === room.score.orange
              ? null
              : room.score.blue > room.score.orange
                ? "blue"
                : "orange",
            "time",
          );
      }
      this.broadcastState(room);
      if (room.phase === "finished" && now - room.finishedAt > 60000)
        this.releaseRoom(room);
    }
  }
  move(p, dt, now) {
    const input = now - p.lastInput < 400 ? p.input : {},
      x = input.x || 0,
      y = input.y || 0,
      moving = Math.hypot(x, y) > 0.1;
    let speed = input.crouch
      ? 1.9
      : input.sprint &&
          y > 0.55 &&
          Math.abs(x) < 0.6 &&
          !input.ads &&
          !input.fire
        ? 6.4
        : 3.8;
    if (input.ads) speed = Math.min(speed, 2.4);
    if (y < 0) speed *= 1 + 0.18 * y;
    const desired = new Vector3(
      x * Math.cos(p.yaw) - y * Math.sin(p.yaw),
      0,
      -x * Math.sin(p.yaw) - y * Math.cos(p.yaw),
    ).multiplyScalar(speed);
    const delta = new Vector3(desired.x - p.vel.x, 0, desired.z - p.vel.z),
      accel = p.onGround ? (moving ? 34 : 26) : moving ? 9 : 0.6,
      length = delta.length();
    if (length > accel * dt) delta.multiplyScalar((accel * dt) / length);
    p.vel.add(delta);
    if (p.jump && p.onGround) {
      p.vel.y = Math.sqrt(42);
      p.onGround = false;
    }
    p.jump = false;
    p.vel.y = Math.max(-40, p.vel.y - 21 * dt * 0.5);
    const movement = this.physics.moveCapsule(
      p.pos,
      p.vel,
      dt,
      0.32,
      input.crouch ? 1.15 : 1.8,
      true,
    );
    p.onGround = movement.onGround;
    if (!p.onGround) p.vel.y -= 21 * dt * 0.5;
    p.pos.x = clamp(p.pos.x, -33.3, 33.3);
    p.pos.z = clamp(p.pos.z, -23.3, 23.3);
  }
  leave(peer) {
    this.cancelQueue(peer);
    const room = peer.room;
    if (!room) return;
    if (["loading", "countdown"].includes(room.phase)) {
      this.cancelRoom(room, "Một người chơi đã rời phòng. Hãy tìm trận lại.");
      return;
    }
    const p = room.players.find((p) => p.id === peer.id);
    p.left = true;
    p.utility = null;
    p.alive = false;
    p.input = {};
    p.peer = null;
    peer.room = null;
    this.send(peer, { type: "idle" });
    this.broadcast(room, { type: "notice", text: `${p.name} đã rời trận.` });
    if (room.phase === "finished")
      this.send(peer, { type: "profile", profile: this.profiles.get(peer.id) });
  }
  finish(room, winner, reason) {
    if (room.phase === "finished") return;
    room.phase = "finished";
    room.winner = winner;
    room.reason = reason;
    room.finishedAt = this.clock();
    this.profiles.recordMatch(room, room.finishedAt);
    for (const p of room.players)
      if (this.peers.get(p.id))
        this.send(this.peers.get(p.id), {
          type: "profile",
          profile: this.profiles.get(p.id),
        });
    this.broadcastState(room);
  }
  cancelRoom(room, message) {
    for (const p of room.players) {
      if (p.peer) {
        p.peer.room = null;
        this.send(p.peer, { type: "cancelled", message });
      }
    }
    this.rooms.delete(room.id);
  }
  releaseRoom(room) {
    for (const p of room.players)
      if (p.peer) {
        p.peer.room = null;
        this.send(p.peer, { type: "idle" });
      }
    this.rooms.delete(room.id);
  }
}
function hitPlayer(origin, dir, p, limit) {
  const crouch = !!p.input.crouch,
    headCenter = p.pos.clone().add(new Vector3(0, crouch ? 1.03 : 1.64, 0));
  const sphere = (center, r) => {
    const offset = origin.clone().sub(center),
      b = offset.dot(dir),
      d = b * b - offset.lengthSq() + r * r;
    if (d < 0) return null;
    const dist = -b - Math.sqrt(d);
    return dist >= 0 && dist < limit ? dist : null;
  };
  let result = null;
  const h = sphere(headCenter, 0.17);
  if (h !== null) {
    result = { dist: h, head: true };
    limit = h;
  }
  // Closely spaced spheres form a body capsule with no gaps between torso and legs.
  const top = crouch ? 0.85 : 1.24;
  for (let y = 0.3; y <= top; y += 0.17) {
    const d = sphere(p.pos.clone().add(new Vector3(0, y, 0)), 0.29);
    if (d !== null) {
      result = { dist: d, head: false };
      limit = d;
    }
  }
  return result;
}
