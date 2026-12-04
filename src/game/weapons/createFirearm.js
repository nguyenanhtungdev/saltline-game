import * as T from "three";
import { WeaponMechanics } from "./WeaponMechanics.js";
import { buildWeaponModel } from "./models/buildWeaponModel.js";
import { createMuzzleEffect } from "./effects/createMuzzleEffect.js";
import { createWeaponHands } from "../entities/weapon.js";
import { createReloadAnimation } from "./animation/createReloadAnimation.js";
import { WEAPON_LAYER } from "../core/config.js";
import { damp, lerp } from "../core/math.js";

export function createFirearm(context, definition, palette) {
  const root = new T.Group();
  root.name = `viewmodel-${definition.id}`;
  const viewScale = definition.kind === "pistol" ? 0.9 : 0.88;
  root.scale.setScalar(viewScale);
  const model = buildWeaponModel(definition, palette);
  root.add(model.root);
  const engraving = context.mats.label(definition.shortName, {
    font: "sans",
    color: "white",
    distress: 0.12,
  });
  const plate = new T.Mesh(
    new T.PlaneGeometry(definition.kind === "pistol" ? 0.048 : 0.064, 0.006),
    engraving.material,
  );
  plate.position.set(-model.halfWidth - 0.0018, 0.001, 0.026);
  plate.rotation.y = -Math.PI / 2;
  model.root.add(plate);
  const hands = createWeaponHands(context, model.support, {
    // Fit the gloves to the viewmodel distance with a uniform scale. Never
    // compensate for camera framing by stretching the sleeve on its own.
    scale: definition.kind === "pistol" ? 1.12 : 1.4,
    grip: model.moving.gripContact,
  });
  root.add(hands.root);
  const reloadAnimation = createReloadAnimation(model, hands, definition);
  const flash = createMuzzleEffect(definition);
  flash.root.position.fromArray(model.muzzle);
  root.add(flash.root);
  root.traverse((o) => o.layers.set(WEAPON_LAYER));
  context.camera.add(root);
  const mechanics = new WeaponMechanics(definition),
    rng = context.rng.fork();
  let time = 0,
    ads = 0,
    recoil = 0,
    recoilVelocity = 0,
    kick = 0,
    heat = 0,
    lastShot = -10,
    visible = true,
    phase = 0,
    wetness = 0;
  const origin = new T.Vector3(),
    muzzle = new T.Vector3(),
    direction = new T.Vector3(),
    end = new T.Vector3(),
    velocity = new T.Vector3(),
    local = new T.Vector3();
  function worldPoint(point, out) {
    root.updateMatrix();
    out.fromArray(point).applyMatrix4(root.matrix);
    const ratio =
      Math.tan((context.camera.fov * Math.PI) / 360) /
      Math.tan((context.viewCamera.fov * Math.PI) / 360);
    out.x *= ratio;
    out.y *= ratio;
    return out
      .applyQuaternion(context.camera.quaternion)
      .add(context.camera.position);
  }
  function emitShot() {
    const player = context.player,
      camera = context.camera;
    origin.copy(player.eye || camera.position);
    worldPoint(model.muzzle, muzzle);
    let hitAny = false;
    for (let pellet = 0; pellet < definition.pellets; pellet++) {
      const angle = rng() * Math.PI * 2,
        spread = actor.spread * Math.sqrt(rng());
      direction
        .set(
          Math.cos(angle) * Math.tan(spread),
          Math.sin(angle) * Math.tan(spread),
          -1,
        )
        .normalize()
        .applyQuaternion(camera.quaternion);
      const hit = context.combat.playerShot(origin, direction, {
        damage: definition.damage,
        range: definition.range,
        recordStats: false,
      });
      hitAny ||= !!hit?.enemy;
      end.copy(
        hit?.point ||
          local.copy(origin).addScaledVector(direction, definition.range),
      );
      context.fx.tracer(muzzle, end, {
        color: definition.kind === "energy" ? [0.15, 0.85, 1] : [1, 0.74, 0.36],
        intensity: definition.kind === "energy" ? 24 : 15,
        width: definition.kind === "energy" ? 0.048 : 0.017,
        speed: definition.kind === "energy" ? 900 : 360,
        trail: definition.pellets === 1,
      });
      if (definition.kind === "energy" && hit)
        context.fx.sparks(hit.point, hit.normal, 4);
    }
    context.combat.stats.shots++;
    if (hitAny) context.combat.stats.hits++;
    if (definition.kind !== "energy") {
      worldPoint([0.05, 0.012, 0.02], end);
      velocity
        .set(1.8 + rng(), 1 + rng(), 0.3)
        .applyQuaternion(camera.quaternion)
        .add(player.vel);
      context.fx.shell(end, velocity);
    }
    direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
    context.render.lightPool.flash(
      muzzle,
      definition.flash,
      definition.kind === "shotgun"
        ? 70
        : definition.kind === "energy"
          ? 38
          : 28,
      7,
      0.055,
    );
    context.events.emit("weapon:fire", {
      weaponId: definition.id,
      kind: definition.kind,
      sound: definition.sound,
      origin: origin.clone(),
      dir: direction.clone(),
      muzzle: muzzle.clone(),
      ads,
    });
    player.addRecoil(
      definition.recoil * (ads > 0.5 ? 0.62 : 1),
      (rng() - 0.5) * definition.recoil * 0.48,
    );
    player.addShake(
      definition.kind === "shotgun"
        ? 0.28
        : definition.kind === "dmr"
          ? 0.19
          : 0.085,
    );
    recoilVelocity +=
      definition.kind === "shotgun"
        ? 2.4
        : definition.kind === "dmr"
          ? 1.8
          : definition.kind === "pistol"
            ? 1.4
            : 0.8;
    kick = Math.min(0.16, kick + 0.03);
    heat = Math.min(1, heat + 0.14);
    lastShot = time;
    flash.trigger(rng() * 100);
    context.fx.smoke(muzzle, {
      size: definition.kind === "shotgun" ? 0.12 : 0.045,
      life: 0.7,
      rise: 0.25,
      count: definition.kind === "energy" ? 1 : 2,
      alpha: definition.kind === "energy" ? 0.08 : 0.16,
    });
  }
  const actor = {
    definition,
    root,
    mechanics,
    name: definition.name,
    damage: definition.damage,
    rpm: definition.rpm,
    adsFov: definition.adsFov,
    spread: definition.hipSpread,
    ads: 0,
    state: "idle",
    get ammo() {
      return mechanics.ammo;
    },
    get reserve() {
      return mechanics.reserve;
    },
    get magSize() {
      return definition.magSize;
    },
    get heat() {
      return heat;
    },
    get reloadProgress() {
      return mechanics.reloadProgress;
    },
    setVisible(value) {
      visible = value;
      root.visible = value;
    },
    setWetness(value) {
      wetness = value;
      palette.wetness.value = value;
    },
    muzzleWorld(out = new T.Vector3()) {
      return worldPoint(model.muzzle, out);
    },
    addAmmo(value) {
      mechanics.reserve += value;
    },
    reloadNow() {
      return mechanics.requestReload();
    },
    snap() {
      ads = context.input.ads ? 1 : 0;
    },
    holster() {
      mechanics.holster();
      reloadAnimation.reset();
      ads = 0;
      flash.update(1);
    },
    reset() {
      mechanics.reset();
      reloadAnimation.reset();
      ads = recoil = recoilVelocity = kick = heat = 0;
      lastShot = -10;
      actor.state = "idle";
    },
    update(dt, { blocked = false } = {}) {
      const player = context.player,
        input = context.input;
      time += dt;
      if (!player.alive) {
        flash.update(1);
        return;
      }
      for (const event of mechanics.step(dt, {
        fire: visible && input.fire,
        reload: input.pressed("reload"),
        blocked:
          blocked || (player.sprinting && !input.fire && !mechanics.reload),
      })) {
        if (event === "fire") emitShot();
        else if (event === "dry") context.events.emit("weapon:dry", {});
        else
          context.events.emit("weapon:reload", {
            weaponId: definition.id,
            phase:
              event === "reload-start"
                ? "start"
                : event === "reload-remove"
                  ? "magout"
                  : event === "reload-insert"
                    ? "magin"
                    : event === "reload-bolt"
                      ? "bolt"
                      : "done",
          });
      }
      ads = damp(
        ads,
        input.ads && !mechanics.reload && !blocked ? 1 : 0,
        18,
        dt,
      );
      actor.ads = ads;
      actor.spread =
        lerp(definition.hipSpread, definition.adsSpread, ads) +
        Math.min(0.02, player.speed * 0.0015) * (1 - ads * 0.7) +
        heat * 0.002;
      heat = Math.max(0, heat - dt * 0.2);
      kick = damp(kick, 0, 15, dt);
      for (let n = 0; n < 4; n++) {
        const h = dt / 4;
        recoilVelocity += (-recoil * 220 - recoilVelocity * 22) * h;
        recoil += recoilVelocity * h;
      }
      phase += dt * (5 + (player.speed || 0) * 1.3);
      const reloadPose = reloadAnimation.update(mechanics.reload, {
        shotAge: time - lastShot,
        empty: mechanics.ammo === 0,
      });
      const bob =
        Math.min(1, (player.speed || 0) / 4) *
        (1 - ads * 0.9) *
        (1 - reloadPose.weight);
      const hipX = definition.kind === "pistol" ? 0.105 : 0.12,
        hipY = definition.kind === "pistol" ? -0.1 : -0.13;
      root.position.set(
        lerp(hipX * Math.min(1, context.camera.aspect / 0.9), 0, ads) +
          Math.sin(phase) * 0.006 * bob +
          reloadPose.x,
        // Raise and roll the receiver so the hand, magazine well and slide remain visible.
        lerp(hipY, -model.sightY * viewScale, ads) +
          Math.cos(phase * 2) * 0.004 * bob +
          reloadPose.y,
        lerp(
          definition.kind === "pistol" ? -0.49 : -0.55,
          definition.kind === "dmr" ? -0.31 : -0.23,
          ads,
        ) +
          recoil * 0.4 +
          kick * 0.35 +
          reloadPose.z,
      );
      root.rotation.set(
        0.025 * (1 - ads) + recoil + reloadPose.pitch + input.look.dy * 0.12,
        0.075 * (1 - ads) + reloadPose.yaw - input.look.dx * 0.2,
        -0.025 * (1 - ads) + reloadPose.roll,
        "YXZ",
      );
      hands.updateArm(root);
      // The world camera already supplies magnification. Open the optical path
      // behind the eyepiece in ADS so the physical barrel does not act as a pinhole.
      for (const part of model.moving.scopeOccluders || [])
        part.visible = ads < 0.92;
      hands.setTrigger(input.fire && !mechanics.reload ? 0.8 : 0);
      if (model.moving.coilMaterial)
        model.moving.coilMaterial.emissiveIntensity =
          1.25 + heat * 3.5 + reloadPose.charge * 4 + Math.sin(time * 5) * 0.14;
      actor.state = mechanics.reload
        ? "reloading"
        : time - lastShot < 0.14
          ? "firing"
          : "idle";
      flash.update(dt);
      // Wetness is carried with the actor; the shared palette stays immutable.
      root.userData.wetness = wetness;
    },
  };
  actor.update(0);
  return actor;
}
