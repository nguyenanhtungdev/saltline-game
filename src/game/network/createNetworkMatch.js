import { Vector3 } from "three";
import { createMenus } from "../adapters/ui.js";
export function createNetworkMatch(G) {
  const network = G.network,
    player = G.player,
    input = G.input;
  let readyId = "",
    spawnCount = -1,
    seq = network.state.self?.seq || 0,
    shotSeq = network.state.self?.shotSeq || 0,
    sendT = 0,
    jump = false,
    paused = false,
    lastHealth = 100;
  let pendingShots = [];
  const position = new Vector3(),
    direction = new Vector3();
  const menus = createMenus(G, {
    resume: () => resume(),
    missions: () => network.leave(),
  });
  const game = {
    state: "playing",
    run: {},
    start() {},
    toTitle: () => network.leave(),
    pause,
    resume,
    menus,
    update,
  };
  function pause() {
    paused = true;
    network.store.patch({ paused: true });
    input.setGameplay(false);
    input.exitLock();
  }
  function resume() {
    paused = false;
    network.store.patch({ paused: false });
    input.setGameplay(true);
    input.requestLock();
    void G.audio.resume?.();
  }
  function sendInput() {
    const active =
      !paused &&
      network.state.status === "matched" &&
      network.state.match?.phase === "playing" &&
      player.alive;
    network.send({
      type: "input",
      seq: ++seq,
      x: active ? input.move.x : 0,
      y: active ? input.move.y : 0,
      yaw: player.yaw,
      pitch: player.pitch,
      jump: active && jump,
      sprint: active && input.sprint,
      crouch: active && input.crouch,
      ads: active && input.ads,
      fire: active && input.fire,
      weaponId: G.weapon.currentId,
    });
    jump = false;
  }
  const off = network.onEvent((event) => {
    if (event.type === "hit") G.hud.hitmarker(event.killed);
    if (event.type === "damage") {
      G.events.emit("player:hit", {
        amount: Math.max(0, lastHealth - event.health),
        fromPos: new Vector3(...event.from),
        impact: event.impact,
      });
      lastHealth = event.health;
      player.addShake(0.3);
    }
    if (event.type === "kill")
      G.hud.feed(`${event.killer} đã hạ ${event.victim}`);
    if (event.type === "notice") G.hud.message(event.text, 3);
    if (event.type === "shot" && event.id !== network.state.self?.id) {
      const actor = G.enemies.debug.actors.get(event.id);
      const start = actor
        ? actor.rig.bones.muzzle.getWorldPosition(new Vector3())
        : new Vector3(...event.origin);
      for (const ray of event.rays)
        G.fx.tracer(start, new Vector3(...ray), {
          color: event.weaponId === "arc6" ? 0x77eaff : 0xffce86,
          speed: 320,
          width: 0.025,
        });
      direction.fromArray(event.rays[0]).sub(start).normalize();
      G.fx.muzzleFlash(start, direction, { scale: 0.6 });
      G.events.emit("enemy:fire", {
        type: "soldier",
        pos: start,
        enemy: {
          config: {
            weapon:
              event.weaponId === "m12"
                ? "shotgun"
                : event.weaponId === "hmr7"
                  ? "dmr"
                  : "smg",
          },
        },
      });
    }
  });
  const offShot = G.events.on("weapon:fire", () => {
    if (network.state.match?.phase === "playing" && !paused && player.alive) {
      sendInput();
      pendingShots.push({ seq: ++shotSeq, weaponId: G.weapon.currentId });
      network.send({ type: "fire", seq: shotSeq });
    }
  });
  const offReload = G.events.on("weapon:reload", (event) => {
    if (
      event.phase === "start" &&
      network.state.match?.phase === "playing" &&
      !paused
    ) {
      sendInput();
      network.send({ type: "reload" });
    }
  });
  const offEquipment = G.events.on("equipment:request", (request) => {
    sendInput();
    network.send(request);
  });
  const offEquip = G.events.on("weapon:changed", () => sendInput());
  G.lifecycle.defer(() => {
    off();
    offShot();
    offEquip();
    offReload();
    offEquipment();
  });
  G.hud.reset();
  G.hud.show(true);
  G.hud.setObjective("ĐẤU ĐỘI / 5v5");
  G.hud.setRelays(0, 0);
  G.hud.setMarkers?.([]);
  G.weapon.setVisible(true);
  menus.show("none");
  if (G.render.post) {
    G.render.post.fade = 0;
    G.render.post.saturation = 1;
  }
  function update(dt) {
    const state = network.state,
      match = state.match,
      self = state.self,
      me = match?.players.find((p) => p.id === self?.id);
    if (!match || !me) {
      player.enabled = false;
      input.setGameplay(false);
      return false;
    }
    if (match.id !== readyId) {
      readyId = match.id;
      network.send({ type: "match:ready" });
    }
    const alive = me.alive && me.connected;
    if (self.spawnCount !== spawnCount) {
      spawnCount = self.spawnCount;
      player.reset({ pos: new Vector3(...me.pos), yaw: me.yaw });
      G.weapon.reset();
      G.weapon.setVisible(true);
      G.hud.reset();
      G.hud.show(true);
      G.hud.setObjective("ĐẤU ĐỘI / 5v5");
      lastHealth = 100;
      pendingShots = [];
    }
    player.alive = alive;
    player.health = me.health;
    lastHealth = me.health;
    // Server positions correct local prediction, while remote models interpolate snapshots.
    position.fromArray(me.pos);
    const error = player.pos.distanceTo(position);
    if (error > 1.2) {
      player.pos.copy(position);
      player.vel.set(0, 0, 0);
    } else if (error > 0.16) player.pos.lerp(position, 1 - Math.exp(-5 * dt));
    if (input.pressed("pause")) paused ? resume() : pause();
    const active =
      match.phase === "playing" &&
      alive &&
      !paused &&
      state.status === "matched";
    player.enabled = active;
    input.setGameplay(active);
    G.weapon.setVisible(alive && match.phase !== "finished");
    jump ||= input.pressed("jump");
    sendT += dt;
    if (sendT >= 0.05) {
      sendT = 0;
      sendInput();
    }
    pendingShots = pendingShots.filter((shot) => shot.seq > self.shotSeq);
    G.weapon.syncNetworkAmmo(self.ammo, pendingShots);
    // The server acknowledges every shot, including rejected attempts. Keep local
    // predicted shots out of the authoritative ammo count until they are acknowledged.
    G.hud.setObjective(
      match.phase === "loading"
        ? "ĐỢI NGƯỜI CHƠI TẢI BẢN ĐỒ"
        : match.phase === "countdown"
          ? "CHUẨN BỊ / 5v5"
          : "ĐẤU ĐỘI / 5v5",
    );
    if (match.phase === "finished") input.exitLock();
    return active || !alive;
  }
  return game;
}
