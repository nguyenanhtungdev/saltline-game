import { Vector3 } from "three";
import { createSupplyWorld } from "./createSupplyWorld.js";
import { createSupplyStock, SUPPLY_HOLD_SECONDS } from "./supplyRules.js";

export function createSupplies(G) {
  const world = createSupplyWorld(G);
  for (const station of world.stations) station.stock = createSupplyStock();
  let selected = null,
    held = 0,
    previous = null,
    notice = "";
  const target = new Vector3();
  function usable(station) {
    if (!G.player.alive || G.equipment.busy || G.weapon.state === "switching")
      return false;
    const d = G.player.pos.distanceTo(station.pos);
    if (d > 2.5) return false;
    target.copy(station.pos).y += 1.15;
    const dx = target.x - G.player.pos.x,
      dz = target.z - G.player.pos.z;
    if (
      d > 1 &&
      (dx * G.player.forward.x + dz * G.player.forward.z) /
        Math.max(0.01, Math.hypot(dx, dz)) <
        0.35
    )
      return false;
    return G.physics.lineOfSight(G.player.eye, target);
  }
  function snapshot() {
    return selected
      ? {
          id: selected.id,
          name: selected.name,
          cooldown: Math.ceil(selected.stock.remaining),
          weaponId: G.weapon.currentId,
          slots: G.weapon.slots,
          notice,
        }
      : null;
  }
  const api = {
    world,
    get stations() {
      return world.stations;
    },
    snapshot,
    reset() {
      world.stations.forEach((s) => s.stock.reset());
      selected = null;
      held = 0;
      previous = null;
      notice = "";
      G.ui.setSupply(null);
    },
    refill() {
      if (!selected || G.game.state !== "paused" || !usable(selected))
        return false;
      const count = selected.stock.claim(() => G.weapon.resupply());
      notice = count
        ? `Đã nhận ${count} viên đạn dự trữ. Nhấn R sau khi trở lại để nạp băng đạn.`
        : selected.stock.remaining > 0
          ? "Trạm đang bổ sung đạn. Bạn vẫn có thể đổi súng."
          : "Đạn dự trữ của cả 6 khẩu đã đầy.";
      selected.signal.emissive.setHex(
        selected.stock.remaining > 0 ? 0xb77831 : 0x51be83,
      );
      G.ui.setSupply(snapshot());
      return count > 0;
    },
    takeWeapon(id) {
      if (
        !selected ||
        G.game.state !== "paused" ||
        !usable(selected) ||
        !G.weapon.slots.some((s) => s.id === id)
      )
        return false;
      api.close();
      if (G.weapon.currentId !== id) G.weapon.equip(id);
      return true;
    },
    close() {
      selected = null;
      held = 0;
      previous = null;
      G.ui.setSupply(null);
      if (G.game.state === "paused") G.game.resume();
    },
    update(dt) {
      for (const s of world.stations) {
        s.stock.tick(dt);
        s.signal.emissive.setHex(s.stock.remaining > 0 ? 0xb77831 : 0x51be83);
      }
      const nearby = world.stations
        .filter(usable)
        .sort(
          (a, b) =>
            a.pos.distanceToSquared(G.player.pos) -
            b.pos.distanceToSquared(G.player.pos),
        )[0];
      if (!nearby) {
        held = 0;
        previous = null;
        return false;
      }
      if (previous !== nearby) held = 0;
      previous = nearby;
      held = G.input.down("interact") ? held + dt : 0;
      G.hud.setPrompt(
        `Mở ${nearby.name.toLocaleLowerCase("vi-VN")}${nearby.stock.remaining > 0 ? ` · Đạn mới sau ${Math.ceil(nearby.stock.remaining)}s` : " · Đạn & vũ khí"}`,
        Math.min(1, held / SUPPLY_HOLD_SECONDS),
      );
      if (held >= SUPPLY_HOLD_SECONDS) {
        selected = nearby;
        held = 0;
        notice = "";
        G.weapon.interrupt();
        G.game.pause();
        G.ui.setSupply(snapshot());
      }
      return true;
    },
  };
  return api;
}
