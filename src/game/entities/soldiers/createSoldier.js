import { Vector3 } from "three";
import { createSoldierRig } from "./createSoldierModel.js";
import { createSoldierAnimation } from "./createSoldierAnimation.js";

import { SOLDIER_ARCHETYPES } from "./archetypes.js";

export const SOLDIER_CONFIG = SOLDIER_ARCHETYPES.assault;

function sphereHit(origin, dir, center, radius, limit, hit) {
  const x = origin.x - center.x,
    y = origin.y - center.y,
    z = origin.z - center.z;
  const b = x * dir.x + y * dir.y + z * dir.z;
  const det = b * b - (x * x + y * y + z * z - radius * radius);
  if (det < 0) return false;
  const t = -b - Math.sqrt(det);
  if (t < 0 || t > limit || t >= hit.dist) return false;
  hit.dist = t;
  hit.point.copy(origin).addScaledVector(dir, t);
  hit.normal.copy(hit.point).sub(center).normalize();
  return true;
}

/** Shares the manager's perception, noise alerts, attack budget and combat events. */
export function createSoldier(manager, definition, index) {
  const G = manager.G,
    rng = manager.rng,
    cfg = definition.profile || SOLDIER_CONFIG;
  const rig = createSoldierRig(definition);
  const animation = createSoldierAnimation(rig, definition, G, index);
  const bones = rig.bones;
  rig.group.name = `enemy-soldier-${index}`;
  rig.group.visible = false;
  const goal = new Vector3(),
    velocity = new Vector3(),
    direction = new Vector3();
  const target = new Vector3(),
    end = new Vector3(),
    head = new Vector3();
  const center = new Vector3(),
    before = new Vector3();
  let path = null,
    waypoint = 0,
    planT = 0,
    decisionT = 0,
    waitT = 0;
  let age = 0,
    speed = 0,
    recoil = 0;
  let deathT = 0,
    hitT = 0,
    cool = 0,
    burstLeft = 0,
    nextShot = 0;
  let rounds = cfg.magazine,
    reloadT = 0,
    farT = 0;
  const actor = {
    type: "soldier",
    archetype: cfg.id,
    label: cfg.label,
    config: cfg,
    rig,
    animation,
    active: false,
    alive: false,
    hp: cfg.hp,
    pos: new Vector3(),
    home: new Vector3(),
    lastKnown: new Vector3(),
    sensor: new Vector3(),
    fwd: new Vector3(0, 0, 1),
    muzzle: new Vector3(),
    yaw: 0,
    mode: "patrol",
    modeT: 10,
    senseT: 0,
    seeT: 0,
    noSeeT: 0,
    exposure: 0,
    los: false,
    passive: false,
    hasToken: false,
    sink: 0,
    get combatPhase() {
      return reloadT > 0 ? "reload" : burstLeft ? "fire" : "aim";
    },
    get ammo() {
      return rounds;
    },
    damage(amount, point, dir, part = "body") {
      if (!actor.alive) return false;
      actor.hp -= amount;
      hitT = 0.22;
      if (burstLeft) {
        burstLeft = 0;
        cool = Math.max(cool, 0.22);
        manager.releaseToken(actor);
      }
      actor.lastImpact = {
        seq: (actor.lastImpact?.seq || 0) + 1,
        amount,
        point: (point || actor.sensor).toArray(),
        dir: (dir || actor.fwd.clone().negate()).toArray(),
        part,
      };
      animation.hit(actor.lastImpact);
      G.events.emit("enemy:hit", { enemy: actor, point, part });
      manager.provoke(actor);
      if (actor.hp > 0) return false;
      actor.alive = false;
      burstLeft = 0;
      manager.releaseToken(actor);
      G.events.emit("enemy:killed", {
        enemy: actor,
        pos: actor.pos,
        type: "soldier",
      });
      manager.addWreck(actor);
      return true;
    },
    _activate(position, options = {}) {
      actor.active = actor.alive = rig.group.visible = true;
      actor.hp = cfg.hp;
      actor.pos.copy(position);
      actor.pos.y = G.physics.groundHeight(
        position.x,
        position.z,
        position.y + 0.6,
      );
      actor.home.copy(actor.pos);
      actor.lastKnown.copy(options.target || actor.pos);
      actor.yaw = options.yaw ?? rng() * Math.PI * 2;
      actor.mode = options.state === "alert" ? "investigate" : "patrol";
      actor.modeT = 12;
      actor.passive = !!options.passive;
      actor.seeT = actor.noSeeT = actor.exposure = actor.sink = 0;
      actor.senseT = rng() * 0.2;
      actor.los = actor.hasToken = false;
      actor.lastImpact = null;
      age = deathT = recoil = hitT = speed = farT = 0;
      rounds = cfg.magazine;
      reloadT = burstLeft = nextShot = 0;
      cool = 0.8 + rng();
      path = null;
      decisionT = rng();
      waitT = rng();
      goal.copy(actor.pos);
      planT = rng();
      velocity.set(0, 0, 0);
      animation.reset();
      pose(0.016);
    },
    _deactivate() {
      actor.active = actor.alive = rig.group.visible = false;
      actor.sink = 0;
      manager.releaseToken(actor);
    },
    _raycast(origin, dir, limit, hit) {
      let found = false;
      if (sphereHit(origin, dir, head, 0.155, limit, hit)) {
        hit.enemy = actor;
        hit.part = "weak";
        found = true;
      }
      // Vertical body capsule, including legs; no hits on empty space above shoulders.
      const low = actor.pos.y + 0.38,
        high = actor.pos.y + 1.21;
      const ox = origin.x - actor.pos.x,
        oz = origin.z - actor.pos.z;
      const a = dir.x * dir.x + dir.z * dir.z;
      const b = ox * dir.x + oz * dir.z,
        c = ox * ox + oz * oz - 0.255 ** 2;
      const det = b * b - a * c;
      if (a > 1e-8 && det >= 0) {
        const t = (-b - Math.sqrt(det)) / a,
          y = origin.y + t * dir.y;
        if (t >= 0 && t <= limit && t < hit.dist && y >= low && y <= high) {
          hit.dist = t;
          hit.point.copy(origin).addScaledVector(dir, t);
          hit.normal
            .set(hit.point.x - actor.pos.x, 0, hit.point.z - actor.pos.z)
            .normalize();
          hit.enemy = actor;
          hit.part = "body";
          found = true;
        }
      }
      for (const y of [low, high]) {
        center.set(actor.pos.x, y, actor.pos.z);
        if (sphereHit(origin, dir, center, 0.255, limit, hit)) {
          hit.enemy = actor;
          hit.part = "body";
          found = true;
        }
      }
      return found;
    },
    _update(dt) {
      if (!actor.active) return;
      if (!actor.alive) {
        deathT += dt;
        if (actor.sink > 0) actor.sink += dt;
        if (deathT > 14 || actor.sink > 3.2) return manager.retire(actor);
        pose(dt);
        return;
      }
      const distance = G.player?.pos.distanceToSquared(actor.pos) ?? 0;
      // Distant patrols still move; expensive sensing/pathfinding run at 5 Hz.
      if (distance > 65 * 65) {
        farT += dt;
        if (farT < 0.2) return;
        dt = farT;
        farT = 0;
      } else if (farT) {
        dt += farT;
        farT = 0;
      }
      age += dt;
      actor.sensor.copy(actor.pos).y += 1.58;
      actor.fwd.set(Math.sin(actor.yaw), 0, Math.cos(actor.yaw));
      manager.think(actor, dt, 0.9);
      if (actor.passive) {
        pose(dt);
        return;
      }
      cool -= dt;
      hitT = Math.max(0, hitT - dt);
      decisionT -= dt;
      waitT -= dt;
      if (decisionT <= 0) {
        decisionT = 0.8 + rng() * 0.6;
        chooseGoal();
      }
      move(dt);
      if (reloadT > 0) {
        reloadT = Math.max(0, reloadT - dt);
        if (!reloadT) {
          rounds = cfg.magazine;
          cool = 0.5;
        }
      } else if (burstLeft) {
        nextShot -= dt;
        if (!actor.los || !G.player.alive || actor.mode !== "engage")
          finishBurst();
        else if (nextShot <= 0) {
          fire();
          rounds--;
          burstLeft--;
          nextShot = cfg.shotInterval;
          if (!burstLeft || rounds <= 0) finishBurst();
        }
      } else if (
        actor.mode === "engage" &&
        actor.los &&
        cool <= 0 &&
        !hitT &&
        age > 1.2
      ) {
        if (
          G.player.pos.distanceToSquared(actor.pos) < cfg.range ** 2 &&
          manager.requestToken(actor)
        ) {
          burstLeft = Math.min(cfg.burst, rounds);
          nextShot = cfg.windup;
          G.events.emit("enemy:telegraph", {
            enemy: actor,
            pos: actor.pos,
            type: "soldier",
            time: cfg.windup,
          });
        }
      }
      pose(dt);
    },
  };

  function finishBurst() {
    burstLeft = 0;
    cool = cfg.cooldown + rng() * cfg.cooldownJitter;
    manager.releaseToken(actor);
    if (rounds <= 0) reloadT = cfg.reloadSeconds;
  }

  function chooseGoal() {
    const player = G.player;
    if (actor.mode === "engage") {
      target.copy(player.pos);
      const dx = actor.pos.x - target.x,
        dz = actor.pos.z - target.z;
      const dist = Math.hypot(dx, dz) || 1;
      // Advance to rifle range; at close range, sidestep to avoid a single pile-up.
      const range = actor.los ? cfg.preferredRange + (index % 3) * 0.8 : 4;
      const offset = actor.los ? (index % 2 ? 1 : -1) * cfg.flank : 0;
      target.x += (dx / dist) * range - (dz / dist) * offset;
      target.z += (dz / dist) * range + (dx / dist) * offset;
      if (
        actor.los &&
        dist > cfg.preferredRange * 0.75 &&
        dist < cfg.preferredRange * 1.35 &&
        rng() < cfg.holdChance
      ) {
        target.copy(actor.pos);
      }
    } else if (actor.mode !== "patrol") target.copy(actor.lastKnown);
    else {
      if (waitT > 0 || goal.distanceToSquared(actor.pos) > 1) return;
      const angle = rng() * Math.PI * 2,
        radius = 2 + rng() * 4;
      target.copy(actor.home);
      target.x += Math.cos(angle) * radius;
      target.z += Math.sin(angle) * radius;
      waitT = 1 + rng() * 2;
    }
    if (!G.physics.nav.isWalkable(target.x, target.z)) return;
    if (target.distanceToSquared(goal) > 1) {
      goal.copy(target);
      planT = 0;
    }
  }

  function move(dt) {
    let desired = 0;
    direction.set(0, 0, 0);
    planT -= dt;
    if (goal.distanceToSquared(actor.pos) > 0.4 && !burstLeft) {
      if (planT <= 0) {
        path = G.physics.nav.findPath(actor.pos, goal);
        waypoint = 0;
        planT = 1 + rng() * 0.5;
        if (!path?.length && actor.mode === "patrol") {
          goal.copy(actor.pos);
          waitT = 0.4;
        }
      }
      if (path?.length) {
        while (
          waypoint < path.length - 1 &&
          actor.pos.distanceToSquared(path[waypoint]) < 0.5
        )
          waypoint++;
        direction.copy(path[waypoint]).sub(actor.pos).setY(0);
        if (direction.lengthSq() > 0.12) {
          direction.normalize();
          desired = actor.mode === "patrol" ? cfg.patrolSpeed : cfg.runSpeed;
        }
      }
    } else if (actor.mode === "patrol" && waitT <= 0) decisionT = 0;
    // Separate neighbours without bypassing map capsule collision.
    velocity.copy(direction).multiplyScalar(desired);
    for (const other of manager.list) {
      if (other === actor || !other.alive || other.type === "gull") continue;
      const dx = actor.pos.x - other.pos.x,
        dz = actor.pos.z - other.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.8 && d > 0.001) {
        velocity.x += (dx / d) * (0.8 - d) * 3;
        velocity.z += (dz / d) * (0.8 - d) * 3;
      }
    }
    velocity.y = -5;
    before.copy(actor.pos);
    G.physics.moveCapsule(actor.pos, velocity, dt, 0.29, 1.82, true);
    speed = Math.hypot(actor.pos.x - before.x, actor.pos.z - before.z) / dt;
    const player = G.player;
    const look =
      speed > 0.25
        ? direction
        : actor.mode === "engage"
          ? target.copy(player.pos).sub(actor.pos)
          : direction;
    if (look.lengthSq() > 0.01) {
      const yaw = Math.atan2(look.x, look.z);
      const delta = Math.atan2(
        Math.sin(yaw - actor.yaw),
        Math.cos(yaw - actor.yaw),
      );
      actor.yaw += delta * (1 - Math.exp(-8 * dt));
    }
  }

  function pose(dt) {
    recoil *= Math.exp(-18 * dt);
    rig.group.position.copy(actor.pos);
    rig.group.rotation.set(0, actor.yaw, 0);
    let pitch = 0,
      aimYaw = 0;
    if (actor.alive && actor.mode === "engage" && G.player) {
      const dx = G.player.pos.x - actor.pos.x,
        dz = G.player.pos.z - actor.pos.z;
      pitch = -Math.atan2(
        G.player.eye.y - actor.pos.y - 1.34,
        Math.hypot(dx, dz),
      );
      pitch = Math.max(-0.35, Math.min(0.35, pitch));
      const targetYaw = Math.atan2(dx, dz);
      aimYaw = Math.atan2(
        Math.sin(targetYaw - actor.yaw),
        Math.cos(targetYaw - actor.yaw),
      );
    }
    animation.update(dt, {
      alive: actor.alive,
      deathTime: deathT,
      impact: actor.lastImpact,
      velocity,
      speed,
      engaged: actor.mode === "engage",
      aimPitch: pitch,
      aimYaw,
      recoil,
      groundY: actor.pos.y,
      reloadProgress: reloadT > 0 ? 1 - reloadT / cfg.reloadSeconds : 0,
      onStep() {
        G.events.emit("enemy:step", {
          enemy: actor,
          pos: actor.pos,
          type: "soldier",
          speed,
        });
      },
    });
    rig.group.updateMatrixWorld(true);
    head.setFromMatrixPosition(bones.head.matrixWorld);
    head.y += 0.15;
    actor.muzzle.setFromMatrixPosition(bones.muzzle.matrixWorld);
    actor.sensor.copy(head);
  }

  function fire() {
    target.copy(G.player.pos).y += 1.1;
    direction.copy(target).sub(actor.muzzle).normalize();
    const spread =
      cfg.spread +
      (1 - actor.exposure) * cfg.exposureSpread +
      manager.playerSpeed * cfg.movementSpread;
    const aim = direction.clone();
    for (let pellet = 0; pellet < cfg.pellets; pellet++) {
      direction.copy(aim);
      direction.x += (rng() - 0.5) * spread * 2;
      direction.y += (rng() - 0.5) * spread * 2;
      direction.z += (rng() - 0.5) * spread * 2;
      direction.normalize();
      // Each pellet respects cover, using the same collision path as every enemy shot.
      const wall = G.physics.raycast(actor.muzzle, direction, cfg.range);
      G.combat.enemyShot(actor.muzzle, direction, {
        damage: cfg.damage,
        range: cfg.range,
      });
      end
        .copy(actor.muzzle)
        .addScaledVector(direction, wall ? wall.dist : cfg.range);
      G.fx.tracer(actor.muzzle, end, {
        color: cfg.tracer,
        speed: 260,
        width: cfg.weapon === "energy" ? 0.035 : 0.023,
      });
    }
    direction.copy(aim);
    G.fx.muzzleFlash(actor.muzzle, direction, { scale: 0.6 });
    G.render?.lightPool?.flash(actor.muzzle, cfg.flash, 12, 4, 0.045);
    G.events.emit("enemy:fire", {
      enemy: actor,
      pos: actor.muzzle,
      dir: direction,
      type: "soldier",
    });
    recoil = -cfg.recoil;
  }
  return actor;
}
