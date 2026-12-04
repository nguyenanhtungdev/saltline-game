import { Group, Vector3 } from "three";
import {
  loadSoldierModel,
  createSoldierVariant,
  createSoldierRig,
} from "../entities/soldiers/createSoldierModel.js";
import { createSoldierAnimation } from "../entities/soldiers/createSoldierAnimation.js";
import { WEAPON_CATALOG } from "../weapons/weaponCatalog.js";
import { EQUIPMENT } from "../../../shared/equipment.js";
const gunKinds = Object.fromEntries(
  WEAPON_CATALOG.map((w) => [w.id, w.kind === "rifle" ? "smg" : w.kind]),
);
export async function createNetworkActors(G) {
  const base = await loadSoldierModel(G),
    root = new Group(),
    resources = new Group(),
    actors = new Map(),
    definitions = new Map();
  root.name = "remote-operators";
  resources.name = "network-avatar-resources";
  resources.visible = false;
  G.scene.add(root, resources);
  function definition(team, weaponId) {
    const kind = gunKinds[weaponId] || "smg",
      key = `${team}:${kind}`;
    if (!definitions.has(key)) {
      const d = createSoldierVariant(base, "assault", false, {
        weapon: kind,
        color: team === "blue" ? 0x467999 : 0xaf6b3b,
        accent: team === "blue" ? 0x8bdcff : 0xffbd75,
      });
      definitions.set(key, d);
      resources.add(d.template, d.weapon);
    }
    return definitions.get(key);
  }
  function release(a) {
    a.animation.dispose();
    for (const s of a.rig.skeletons) s.dispose();
    a.rig.group.removeFromParent();
  }
  function sync() {
    const state = G.network.state,
      match = state.match,
      self = state.self;
    if (!match || !self) {
      clear();
      return;
    }
    const present = new Set();
    for (const p of match.players) {
      if (p.id === self.id || p.left) continue;
      present.add(p.id);
      let a = actors.get(p.id);
      const def = definition(p.team, p.weaponId);
      if (a?.definition !== def) {
        if (a) release(a);
        const rig = createSoldierRig(def);
        a = {
          id: p.id,
          equipment: Object.fromEntries(
            ["knife", "frag", "smoke"].map((kind) => {
              const model = G.equipment.models.create(kind);
              model.position.copy(rig.rightPalm.position);
              model.position.y += 0.04;
              rig.weapon.add(model);
              model.visible = false;
              return [kind, model];
            }),
          ),
          definition: def,
          rig,
          animation: createSoldierAnimation(rig, def, G, actors.size),
          target: new Vector3(...p.pos),
          yaw: p.yaw + Math.PI,
          recoil: 0,
          death: 0,
          alive: p.alive,
          hitSeq: 0,
        };
        rig.group.position.fromArray(p.pos);
        actors.set(p.id, a);
        root.add(rig.group);
      }
      if (!a.alive && p.alive) {
        a.animation.reset();
        a.rig.group.position.fromArray(p.pos);
        a.death = 0;
      }
      if (p.impact && p.impact.seq > a.hitSeq) {
        a.hitSeq = p.impact.seq;
        a.animation.hit(p.impact);
      }
      a.alive = p.alive;
      a.player = p;
      a.target.fromArray(p.pos);
    }
    for (const [id, a] of actors)
      if (!present.has(id)) {
        release(a);
        actors.delete(id);
      }
  }
  const off = G.network.onEvent((event) => {
    if (event.type === "match") sync();
    if (event.type === "shot") {
      const a = actors.get(event.id);
      if (a) a.recoil = -0.09;
    }
  });
  function clear() {
    for (const a of actors.values()) release(a);
    actors.clear();
  }
  G.lifecycle.defer(() => {
    off();
    clear();
  });
  sync();
  return {
    list: [],
    clear,
    raycast: () => null,
    aliveCount: () =>
      [...actors.values()].filter(
        (a) => a.player.alive && a.player.team !== G.network.state.self?.team,
      ).length,
    debug: { actors },
    update(dt) {
      for (const a of actors.values()) {
        const p = a.player;
        a.rig.group.position.lerp(a.target, 1 - Math.exp(-14 * dt));
        if (a.rig.group.position.distanceTo(a.target) > 3)
          a.rig.group.position.copy(a.target);
        const targetYaw = p.yaw + Math.PI,
          delta = Math.atan2(
            Math.sin(targetYaw - a.yaw),
            Math.cos(targetYaw - a.yaw),
          );
        a.yaw += delta * (1 - Math.exp(-16 * dt));
        a.death = a.alive ? 0 : a.death + dt;
        a.recoil *= Math.exp(-18 * dt);
        a.rig.group.rotation.set(0, a.yaw, 0);
        for (const child of a.rig.weapon.children) {
          if (!Object.values(a.equipment).includes(child))
            child.visible = !p.utility;
        }
        for (const [kind, model] of Object.entries(a.equipment)) {
          model.visible =
            a.alive &&
            p.utility?.kind === kind &&
            (kind === "knife" || !p.utility.released);
          const pin = model.getObjectByName("safety-ring");
          if (pin)
            pin.visible =
              p.utility?.phase === "priming" &&
              p.utility.elapsed < EQUIPMENT[kind].primeDuration * 0.85;
        }
        a.animation.update(dt, {
          alive: a.alive,
          deathTime: a.death,
          impact: p.impact,
          velocity: new Vector3(
            ...(p.impact?.velocity || p.velocity || [0, 0, 0]),
          ),
          speed: p.speed,
          engaged: true,
          aimPitch: -p.pitch,
          aimYaw: 0,
          recoil: a.recoil,
          groundY: p.pos[1],
          reloadProgress: p.reloadProgress,
          crouch: p.crouch ? 1 : 0,
          utility: p.utility,
        });
      }
    },
  };
}
