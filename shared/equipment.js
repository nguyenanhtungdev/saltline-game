import { Vector3 } from "three";

/** Gameplay rules shared by solo simulation and the authoritative match server. */
export const EQUIPMENT = Object.freeze({
  knife: Object.freeze({
    name: "MORA / DAO GĂM",
    key: "F",
    duration: 0.68,
    release: 0.22,
    cooldown: 0.85,
    range: 2.15,
    damage: 65,
  }),
  frag: Object.freeze({
    name: "M67 / LỰU ĐẠN",
    key: "G",
    count: 2,
    duration: 0.92,
    primeDuration: 0.42,
    throwDuration: 0.5,
    throwRelease: 0.16,
    cooldown: 1.05,
    speed: 16,
    lift: 3.8,
    fuse: 2.4,
    radius: 6.5,
    damage: 160,
  }),
  smoke: Object.freeze({
    name: "M18 / BOM KHÓI",
    key: "H",
    count: 2,
    duration: 0.92,
    primeDuration: 0.42,
    throwDuration: 0.5,
    throwRelease: 0.16,
    cooldown: 1.05,
    speed: 14,
    lift: 3.8,
    fuse: 1.65,
    radius: 4.8,
    life: 16,
    grow: 1.3,
  }),
});
export const freshEquipment = () => ({
  frag: EQUIPMENT.frag.count,
  smoke: EQUIPMENT.smoke.count,
});

/** Shared action clock: pin removal never starts a throw or an explosive fuse. */
export function createEquipmentAction(kind) {
  return {
    kind,
    phase: kind === "knife" ? "strike" : "priming",
    elapsed: 0,
    released: false,
    throwRequested: false,
  };
}
export function requestEquipmentThrow(action) {
  if (
    !action ||
    action.kind === "knife" ||
    action.throwRequested ||
    action.released
  )
    return false;
  action.throwRequested = true;
  return true;
}
export function canCancelEquipment(action) {
  return (
    !!action &&
    action.kind !== "knife" &&
    !action.throwRequested &&
    !action.released
  );
}
export function advanceEquipmentAction(action, dt) {
  const rule = EQUIPMENT[action.kind];
  let remaining = Math.max(0, dt);
  if (action.kind !== "knife") {
    if (action.phase === "priming") {
      const step = Math.min(
        remaining,
        Math.max(0, rule.primeDuration - action.elapsed),
      );
      action.elapsed += step;
      remaining -= step;
      if (action.elapsed + 1e-6 < rule.primeDuration)
        return { release: false, done: false };
      action.elapsed = rule.primeDuration;
      action.phase = "holding";
    }
    if (action.phase === "holding") {
      if (!action.throwRequested) return { release: false, done: false };
      action.phase = "throwing";
      action.elapsed = 0;
    }
  }
  action.elapsed += remaining;
  const releaseAt = action.kind === "knife" ? rule.release : rule.throwRelease;
  const duration = action.kind === "knife" ? rule.duration : rule.throwDuration;
  const release = !action.released && action.elapsed + 1e-6 >= releaseAt;
  if (release) action.released = true;
  return { release, done: action.elapsed + 1e-6 >= duration };
}
export function equipmentActionProgress(action) {
  const rule = EQUIPMENT[action.kind];
  if (action.kind === "knife")
    return Math.min(1, action.elapsed / rule.duration);
  if (action.phase === "throwing")
    return 0.34 + 0.66 * Math.min(1, action.elapsed / rule.throwDuration);
  return 0.34 * Math.min(1, action.elapsed / rule.primeDuration);
}
export function aimDirection(yaw, pitch) {
  return new Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
}
export function createProjectile(
  id,
  kind,
  eye,
  direction,
  physics,
  owner = null,
) {
  const rule = EQUIPMENT[kind];
  const pos = eye.clone();
  const obstruction = physics.raycast(pos, direction, 0.45);
  if (!obstruction) pos.addScaledVector(direction, 0.4);
  return {
    id,
    kind,
    owner,
    pos,
    vel: direction
      .clone()
      .multiplyScalar(rule.speed)
      .add(new Vector3(0, rule.lift, 0)),
    age: 0,
    resting: false,
    bounces: 0,
  };
}
/** Swept segments prevent fast throws passing through thin walls; bounded substeps are deterministic. */
export function stepProjectile(p, dt, physics) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 90))),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    p.age += h;
    if (!p.resting) {
      p.vel.y -= 14 * h;
      const distance = p.vel.length() * h;
      if (distance > 1e-6) {
        const dir = p.vel.clone().normalize(),
          hit = physics.raycast(p.pos, dir, distance + 0.07);
        if (hit) {
          p.pos.copy(hit.point).addScaledVector(hit.normal, 0.075);
          const toward = p.vel.dot(hit.normal);
          if (toward < 0) p.vel.addScaledVector(hit.normal, -toward * 1.42);
          p.vel.multiplyScalar(0.73);
          p.bounces++;
          if (hit.normal.y > 0.5 && p.vel.length() < 1.2) {
            p.vel.set(0, 0, 0);
            p.resting = true;
          }
        } else p.pos.addScaledVector(p.vel, h);
      }
    }
    const floor = physics.groundHeight(p.pos.x, p.pos.z, p.pos.y + 0.08);
    if (!p.resting && p.pos.y < floor + 0.075) {
      p.pos.y = floor + 0.075;
      if (p.vel.y < 0) p.vel.y *= -0.32;
      p.vel.x *= 0.82;
      p.vel.z *= 0.82;
      if (p.vel.length() < 1.2) {
        p.vel.set(0, 0, 0);
        p.resting = true;
      }
    }
    if (p.age + 1e-6 >= EQUIPMENT[p.kind].fuse) return true;
  }
  return false;
}
export function smokeRadius(cloud) {
  return (
    EQUIPMENT.smoke.radius *
    Math.min(1, Math.max(0, cloud.age / EQUIPMENT.smoke.grow)) *
    Math.min(1, Math.max(0, (EQUIPMENT.smoke.life - cloud.age) / 2))
  );
}
/** Ellipsoid visibility volume. Bullets/blast raycasts still use solid geometry only. */
export function smokeBlocks(a, b, clouds) {
  for (const c of clouds) {
    const r = smokeRadius(c);
    if (r < 0.3) continue;
    const center = c.pos.clone().add(new Vector3(0, 1.25, 0));
    const start = a.clone().sub(center),
      delta = b.clone().sub(a);
    start.y *= 1.6;
    delta.y *= 1.6;
    const t = Math.max(
      0,
      Math.min(1, -start.dot(delta) / Math.max(1e-8, delta.lengthSq())),
    );
    if (start.addScaledVector(delta, t).lengthSq() < r * r) return true;
  }
  return false;
}
export function blastDamage(
  origin,
  target,
  physics,
  radius = EQUIPMENT.frag.radius,
  damage = EQUIPMENT.frag.damage,
) {
  const distance = target.distanceTo(origin);
  if (distance >= radius || !physics.lineOfSight(origin, target)) return 0;
  return damage * Math.max(0, 1 - distance / radius);
}
