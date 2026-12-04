import { Group } from "three";
import { createWeapon as createPac9 } from "../entities/weapon.js";
import { WEAPON_CATALOG } from "./weaponCatalog.js";
import { createFirearm } from "./createFirearm.js";
import { createWeaponPalette } from "./models/createWeaponKit.js";
import { createWeaponLighting } from "./createWeaponLighting.js";
import { refillReserves } from "../supplies/supplyRules.js";

/** One persistent actor per slot: changing weapons never rebuilds meshes or refills ammo. */
export async function createArsenal(context) {
  createWeaponLighting(context.camera);
  const root = new Group();
  root.name = "operator-loadout";
  context.camera.add(root);
  let gate = false,
    index = 0,
    visible = true,
    transition = null;
  const legacyContext = Object.create(context);
  legacyContext.input = new Proxy(context.input, {
    get(target, key) {
      if (key === "fire" || key === "ads") return !gate && target[key];
      if (key === "pressed") return (action) => !gate && target.pressed(action);
      return target[key];
    },
  });
  const pac9 = await createPac9(legacyContext);
  pac9.root.name = "viewmodel-pac9";
  pac9.definition = WEAPON_CATALOG[0];
  const palette = createWeaponPalette();
  const actors = [
    pac9,
    ...WEAPON_CATALOG.slice(1).map((definition) =>
      createFirearm(context, definition, palette),
    ),
  ];
  for (const actor of actors) {
    root.add(actor.root);
    actor.setVisible(false);
  }
  actors[0].setVisible(true);
  const current = () => actors[index];
  function commit(id) {
    const next = actors.findIndex((a) => a.definition.id === id);
    if (next < 0 || next === index) return;
    current().holster?.();
    current().setVisible(false);
    index = next;
    current().holster?.();
    current().setVisible(visible);
    context.events.emit("weapon:changed", {
      id: current().definition.id,
      slot: index + 1,
      name: current().name,
    });
  }
  function equip(id) {
    const next = actors.findIndex((a) => a.definition.id === id);
    if (
      next < 0 ||
      !visible ||
      context.equipment?.busy ||
      context.game?.state !== "playing"
    )
      return false;
    if (!transition && next === index) return false;
    if (transition?.id === id) return false;
    transition = { id, t: 0, committed: false };
    context.events.emit("weapon:equip", { id });
    return true;
  }
  const arsenal = {
    root,
    get name() {
      return current().name;
    },
    get ammo() {
      return current().ammo;
    },
    get reserve() {
      return current().reserve;
    },
    get magSize() {
      return current().magSize;
    },
    get state() {
      return transition ? "switching" : current().state;
    },
    get ads() {
      return transition ? 0 : current().ads;
    },
    get spread() {
      return current().spread;
    },
    get damage() {
      return current().damage;
    },
    get rpm() {
      return current().rpm;
    },
    get debug() {
      return current().debug;
    },
    get info() {
      return current().info;
    },
    get adsFov() {
      return current().definition.adsFov;
    },
    get currentId() {
      return current().definition.id;
    },
    get definition() {
      return current().definition;
    },
    get reloadProgress() {
      return current().reloadProgress || 0;
    },
    get heat() {
      return current().heat || 0;
    },
    get switchProgress() {
      return transition ? Math.min(1, transition.t / 0.36) : 1;
    },
    get slots() {
      return actors.map((a) => ({
        id: a.definition.id,
        slot: a.definition.slot,
        shortName: a.definition.shortName,
        kind: a.definition.kind,
        role: a.definition.role,
        accent: a.definition.accent,
        ammo: a.ammo,
        reserve: a.reserve,
        maxReserve: a.definition.reserve,
      }));
    },
    syncNetworkAmmo(authority, pending = []) {
      for (const actor of actors) {
        const data = authority[actor.definition.id];
        if (!data || actor.state === "reloading" || actor.mechanics?.reload)
          continue;
        const inFlight = pending.filter(
          (shot) => shot.weaponId === actor.definition.id,
        ).length;
        const target = actor.mechanics || actor;
        target.ammo = Math.max(0, data.ammo - inFlight);
        target.reserve = data.reserve;
      }
    },
    equip,
    cycle(direction = 1) {
      const source = transition
        ? actors.findIndex((a) => a.definition.id === transition.id)
        : index;
      return equip(
        actors[(source + Math.sign(direction) + actors.length) % actors.length]
          .definition.id,
      );
    },
    setVisible(value) {
      visible = !!value;
      root.visible = visible;
      actors.forEach((a, n) => a.setVisible(visible && n === index));
    },
    setWetness(value) {
      current().setWetness?.(value);
    },
    muzzleWorld(out) {
      return current().muzzleWorld(out);
    },
    interrupt() {
      current().holster?.();
    },
    reloadNow() {
      return current().reloadNow();
    },
    addAmmo(value) {
      current().addAmmo(value);
    },
    resupply() {
      if (context.definition.multiplayerOnly) return 0;
      return refillReserves(actors);
    },
    snap() {
      current().snap?.();
    },
    reset() {
      context.equipment?.reset();
      transition = null;
      gate = false;
      index = 0;
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      for (const [n, actor] of actors.entries()) {
        actor.reset();
        actor.setVisible(visible && n === index);
      }
    },
    update(dt) {
      if (!visible) return;
      const input = context.input;
      for (const d of WEAPON_CATALOG)
        if (input.pressed("weapon" + d.slot)) equip(d.id);
      if (input.pressed("nextWeapon")) arsenal.cycle(1);
      if (input.pressed("previousWeapon")) arsenal.cycle(-1);
      if (transition) {
        transition.t += dt;
        if (transition.t >= 0.14 && !transition.committed) {
          commit(transition.id);
          transition.committed = true;
        }
        if (transition.t >= 0.36) transition = null;
      }
      gate =
        !!transition ||
        !!context.equipment?.busy ||
        !!context.equipment?.blockFire;
      const dip = transition
        ? Math.sin(Math.min(1, transition.t / 0.36) * Math.PI)
        : 0;
      root.visible = visible && !context.equipment?.busy;
      root.position.y = -dip * 0.24;
      root.rotation.x = -dip * 0.38;
      root.rotation.z = dip * 0.12;
      current().update(dt, { blocked: gate });
    },
  };
  return arsenal;
}
