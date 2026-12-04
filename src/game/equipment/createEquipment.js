import * as T from "three";
import {
  EQUIPMENT,
  freshEquipment,
  createProjectile,
  stepProjectile,
  smokeBlocks,
  smokeRadius,
  blastDamage,
  createEquipmentAction,
  advanceEquipmentAction,
  requestEquipmentThrow,
  canCancelEquipment,
  equipmentActionProgress,
} from "../../../shared/equipment.js";
import { WEAPON_LAYER } from "../core/config.js";
import { createWeaponHands } from "../entities/weapon.js";
import { createEquipmentModels } from "./createEquipmentModels.js";
import { createSmokeVolume } from "./createSmokeVolume.js";
import { createThrowableAnimation } from "./createThrowableAnimation.js";

/** One reusable quick-action controller, independent of the six firearm slots. */
export function createEquipment(G) {
  const models = createEquipmentModels();
  G.scene.add(models.resources);
  const view = new T.Group();
  view.name = "equipment-viewmodel";
  G.camera.add(view);
  const hands = createWeaponHands(G, [-0.12, 0.045, -0.03], {
    scale: 1.2,
    grip: [0, -0.043, 0.015],
  });
  const throwHands = createWeaponHands(G, undefined, {
    gripStyle: "throwable",
    grip: [0, 0, 0],
  });
  throwHands.root.name = "throwable-hands";
  const visibleModels = {};
  for (const kind of Object.keys(EQUIPMENT)) {
    const m = models.create(kind);
    visibleModels[kind] = m;
    view.add(m);
    m.visible = false;
  }
  view.add(hands.root, throwHands.root);
  view.traverse((o) => o.layers.set(WEAPON_LAYER));
  view.visible = false;
  const animateThrowable = createThrowableAnimation(
    view,
    throwHands,
    visibleModels,
  );
  const smoke = createSmokeVolume(G),
    projectileMeshes = new Map();
  const world = new T.Group();
  world.name = "equipment-projectiles";
  G.scene.add(world);
  const pool = { frag: [], smoke: [] };
  // Hidden preallocated meshes stay in the scene so standard session disposal owns them.
  for (const kind of ["frag", "smoke"])
    for (let n = 0; n < 20; n++) {
      const m = models.create(kind);
      m.visible = false;
      world.add(m);
      pool[kind].push(m);
    }
  let counts = freshEquipment(),
    action = null,
    cooldown = 0,
    serial = 0,
    queued = null,
    expanded = false,
    suppressFire = false,
    cancelledThisFrame = false;
  let projectiles = [],
    clouds = [],
    seq = G.network?.state.self?.utilitySeq || 0,
    pending = [];
  const origin = new T.Vector3(),
    direction = new T.Vector3();
  function allowed() {
    return (
      G.game?.state === "playing" &&
      G.player.alive &&
      G.player.enabled &&
      (!G.network ||
        (!G.network.state.paused &&
          G.network.state.match?.phase === "playing" &&
          G.network.state.status === "matched"))
    );
  }
  function request(kind) {
    if (!Object.hasOwn(EQUIPMENT, kind) || !allowed()) return false;
    queued = kind;
    return true;
  }
  function command(intent, delta = 0) {
    if (!G.network) return;
    const request = {
      type: "utility",
      intent,
      seq: ++seq,
      kind: action.kind,
      actionSeq: action.netSeq,
    };
    if (intent === "prepare") action.netSeq = request.actionSeq = request.seq;
    action.commandSeq = request.seq;
    pending.push({ seq: request.seq, kind: action.kind, delta });
    G.events.emit("equipment:request", request);
  }
  function throwHeld() {
    if (!allowed() || !requestEquipmentThrow(action)) return false;
    cooldown = EQUIPMENT[action.kind].cooldown;
    suppressFire = true;
    command("throw");
    return true;
  }
  function cancelHeld() {
    if (!allowed() || !canCancelEquipment(action)) return false;
    counts[action.kind]++;
    command("cancel", 1);
    action = null;
    cancelledThisFrame = true;
    cooldown = 0.2;
    view.visible = false;
    G.weapon.root.visible = true;
    return true;
  }
  function begin(kind) {
    if (
      action ||
      cooldown > 0 ||
      G.weapon.state === "switching" ||
      G.weapon.state === "reloading"
    )
      return false;
    if (kind !== "knife" && counts[kind] <= 0) {
      G.hud.message("Đã hết trang bị / bổ sung khi hồi sinh", 2);
      return false;
    }
    if (kind !== "knife") counts[kind]--;
    action = createEquipmentAction(kind);
    cooldown = EQUIPMENT[kind].cooldown;
    G.weapon.interrupt?.();
    view.visible = true;
    G.weapon.root.visible = false;
    for (const k of Object.keys(visibleModels))
      visibleModels[k].visible = k === kind;
    command("prepare", kind === "knife" ? 0 : -1);
    G.events.emit(kind === "knife" ? "weapon:melee" : "weapon:equip", { kind });
    return true;
  }
  function detonate(kind, pos, id) {
    if (kind === "smoke") {
      if (!G.network) clouds.push({ id, pos: pos.clone(), age: 0 });
      G.fx.smoke(pos, {
        size: 1.1,
        life: 2,
        color: [0.6, 0.64, 0.65],
        count: 12,
        alpha: 0.55,
      });
      G.events.emit("equipment:smoke", { pos });
    } else {
      G.fx.explosion(pos, 1.05);
      if (!G.network) {
        for (const enemy of G.enemies.list) {
          if (!enemy.alive) continue;
          const target = enemy.pos
            .clone()
            .add(new T.Vector3(0, enemy.type === "soldier" ? 1 : 0.5, 0));
          const damage = blastDamage(pos, target, G.physics);
          if (damage)
            enemy.damage(
              damage,
              target,
              target.clone().sub(pos).normalize(),
              "body",
            );
        }
        const amount = blastDamage(pos, G.player.eye, G.physics);
        if (amount) G.player.damage(amount, pos);
      }
    }
  }
  function release() {
    origin.copy(G.player.eye);
    G.camera.getWorldDirection(direction);
    if (action.kind === "knife") {
      if (!G.network)
        G.combat.playerShot(origin, direction, {
          damage: EQUIPMENT.knife.damage,
          range: EQUIPMENT.knife.range,
          recordStats: false,
          weakMultiplier: 1,
          melee: true,
        });
      G.player.addShake(0.08);
    } else if (!G.network) {
      projectiles.push(
        createProjectile(
          ++serial,
          action.kind,
          origin,
          direction,
          G.physics,
          "player",
        ),
      );
    }
  }
  function drawAction(dt) {
    if (!action) {
      view.visible = false;
      if (G.weapon.root) G.weapon.root.visible = true;
      return;
    }
    const rule = EQUIPMENT[action.kind],
      step = advanceEquipmentAction(action, dt);
    if (step.release) release();
    const t = equipmentActionProgress(action),
      knife = action.kind === "knife",
      horizontalFit = Math.min(1, G.camera.aspect / 1.2);
    hands.root.visible = knife;
    throwHands.root.visible = !knife;
    const lift = Math.min(1, t / 0.16),
      recover = Math.max(0, (t - 0.7) / 0.3),
      strike = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.2) / 0.45)));
    view.visible = true;
    G.weapon.root.visible = false;
    view.position.set(
      (0.19 + (knife ? -strike * 0.13 : strike * 0.05)) * horizontalFit,
      -0.16 - (1 - lift + recover) * 0.35 + strike * 0.045,
      -0.58 - strike * (knife ? 0.14 : 0.12),
    );
    view.rotation.set(
      knife ? 0.1 + strike * 0.15 : 0.12 - strike * 0.65,
      -strike * 0.18,
      -0.18 + strike * (knife ? -0.4 : 0.35),
    );
    if (knife) hands.left.visible = false;
    else {
      animateThrowable(action, G.time.t, G.camera.aspect);
    }
    if (knife) hands.updateArm(view);
    if (step.done) {
      action = null;
      view.visible = false;
      G.weapon.root.visible = true;
    }
  }
  function syncNetwork() {
    const state = G.network.state,
      snapshot = state.match;
    if (!snapshot) return;
    pending = pending.filter((p) => p.seq > (state.self?.utilitySeq || 0));
    counts = { ...(state.self?.equipment || freshEquipment()) };
    for (const p of pending)
      if (p.kind !== "knife")
        counts[p.kind] = Math.min(
          EQUIPMENT[p.kind].count,
          Math.max(0, counts[p.kind] + p.delta),
        );
    // Acknowledge rejected prepares/cancels as well as accepted commands.
    if (action && (state.self?.utilitySeq || 0) >= action.commandSeq) {
      const remote = snapshot.players.find(
        (p) => p.id === state.self.id,
      )?.utility;
      if (!remote || remote.seq !== action.netSeq) action = null;
    }
    projectiles = (snapshot.projectiles || []).map((p) => ({
      ...p,
      pos: new T.Vector3(...p.pos),
    }));
    const age = Math.max(
      0,
      Math.min(0.25, (G.network.now - snapshot.serverTime) / 1000),
    );
    clouds = (snapshot.smokes || []).map((c) => ({
      ...c,
      pos: new T.Vector3(...c.pos),
      age: c.age + age,
    }));
  }
  const off = G.network?.onEvent((e) => {
    if (e.type === "detonate") detonate(e.kind, new T.Vector3(...e.pos), e.id);
  });
  G.lifecycle.defer(() => off?.());
  return {
    request,
    throwHeld,
    cancelHeld,
    models,
    view,
    get busy() {
      return !!action;
    },
    get blockFire() {
      return suppressFire || cancelledThisFrame;
    },
    get clouds() {
      return clouds;
    },
    get projectiles() {
      return projectiles;
    },
    get expanded() {
      return expanded;
    },
    toggleMap() {
      expanded = !expanded;
    },
    blocksSight(a, b) {
      return smokeBlocks(a, b, clouds);
    },
    get state() {
      let obscured = 0;
      for (const c of clouds) {
        const r = smokeRadius(c),
          delta = G.camera.position
            .clone()
            .sub(c.pos)
            .sub(new T.Vector3(0, 1.25, 0));
        delta.y *= 1.6;
        obscured = Math.max(
          obscured,
          Math.min(0.96, Math.max(0, (r - delta.length()) / 0.9)),
        );
      }
      return {
        ...counts,
        action: action?.kind || "",
        phase: action?.phase || "",
        throwRequested: action?.throwRequested || false,
        progress: action
          ? Math.min(
              1,
              action.elapsed /
                (action.kind === "knife"
                  ? EQUIPMENT.knife.duration
                  : action.phase === "throwing"
                    ? EQUIPMENT[action.kind].throwDuration
                    : EQUIPMENT[action.kind].primeDuration),
            )
          : 0,
        cooldown,
        obscured,
      };
    },
    reset() {
      counts = freshEquipment();
      action = null;
      cooldown = 0;
      queued = null;
      pending = [];
      suppressFire = false;
      cancelledThisFrame = false;
      expanded = false;
      if (!G.network) {
        projectiles = [];
        clouds = [];
      }
      view.visible = false;
      G.weapon.root.visible = true;
      smoke.update([], 0);
      for (const m of projectileMeshes.values()) m.visible = false;
      projectileMeshes.clear();
    },
    update(dt, interactive = true) {
      cancelledThisFrame = false;
      if (G.network) syncNetwork();
      if (!G.input.down("fire")) suppressFire = false;
      cooldown = Math.max(0, cooldown - dt);
      if (!G.player.alive) {
        action = null;
        queued = null;
        suppressFire = false;
        view.visible = false;
        G.weapon.root.visible = true;
      }
      if (interactive && allowed()) {
        if (G.input.pressed("tacticalMap")) expanded = !expanded;
        for (const [key, kind] of [
          ["melee", "knife"],
          ["frag", "frag"],
          ["smoke", "smoke"],
        ])
          if (G.input.pressed(key)) queued = kind;
        if (queued) {
          begin(queued);
          queued = null;
        }
        if (G.input.pressed("reload")) cancelHeld();
        if (G.input.pressed("fire")) throwHeld();
        drawAction(dt);
      }
      if (!G.network) {
        for (const c of clouds) c.age += dt;
        clouds = clouds.filter((c) => c.age < EQUIPMENT.smoke.life);
        projectiles = projectiles.filter((p) => {
          if (!stepProjectile(p, dt, G.physics)) return true;
          detonate(p.kind, p.pos, p.id);
          return false;
        });
      }
      const activeIds = new Set(projectiles.map((p) => p.id));
      for (const [id, m] of projectileMeshes)
        if (!activeIds.has(id)) {
          m.visible = false;
          projectileMeshes.delete(id);
        }
      for (const p of projectiles) {
        let m = projectileMeshes.get(p.id);
        if (!m) {
          m = pool[p.kind].find((mesh) => !mesh.visible);
          if (!m) continue;
          m.visible = true;
          projectileMeshes.set(p.id, m);
        }
        m.position.copy(p.pos);
        m.rotation.set(p.age * 8, p.age * 5, p.age * 4);
      }
      smoke.update(clouds, G.time.t);
    },
  };
}
