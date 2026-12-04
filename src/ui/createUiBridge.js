import { Vector3 } from "three";
import { pickQuality } from "../game/core/config.js";
import { saveSettings, validateSettings } from "../game/adapters/settings.js";

/** Adapts engine commands to two external stores; no React dependency in gameplay. */
export function createUiBridge(stores) {
  const { shell, hud } = stores;
  let context = null,
    handlers = {};
  const bridge = {
    get settings() {
      return shell.getSnapshot().settings;
    },
    applySettings(ctx = context) {
      if (!ctx) return;
      const s = bridge.settings;
      if (ctx.input) {
        ctx.input.sensitivity = s.sens;
        ctx.input.invertY = s.invertY;
      }
      ctx.audio?.setVolume(s.volume);
      ctx.player?.setFov(s.fov);
      ctx.ground?.setSnow?.(s.snow);
      const quality = ctx.params.q || s.quality;
      if (ctx.render) {
        const resolved =
          quality === "auto"
            ? (ctx.autoQuality ||= pickQuality("auto"))
            : pickQuality(quality);
        if (ctx.quality.name !== resolved.name) ctx.render.setQuality(resolved);
      }
    },
    setSetting(key, value) {
      const settings = validateSettings({ ...bridge.settings, [key]: value });
      shell.patch({ settings });
      saveSettings(settings);
      bridge.applySettings();
    },
    reportError(error) {
      console.error(error);
      shell.patch({
        phase: "error",
        error:
          "Không thể tải hoặc tiếp tục trò chơi. Vui lòng tải lại trang. Nếu lỗi vẫn xảy ra, thử giảm chất lượng hình ảnh.",
      });
    },
    setCampaign: (campaign) => shell.patch({ campaign }),
    setSupply(supply) {
      shell.patch({
        supply,
        panel: supply
          ? "supply"
          : shell.getSnapshot().panel === "supply"
            ? null
            : shell.getSnapshot().panel,
      });
    },
    refillSupply() {
      return context?.supplies?.refill() || false;
    },
    takeSupplyWeapon(id) {
      return context?.supplies?.takeWeapon(id) || false;
    },
    action(action) {
      if (action === "briefing") {
        if (context?.definition.multiplayerOnly) return;
        if (context?.game.state === "playing") context.game.pause();
        shell.patch({ panel: "briefing" });
        return;
      }
      if (action === "settings" || action === "controls") {
        shell.patch({ panel: action });
        return;
      }
      if (action === "close-panel") {
        if (shell.getSnapshot().panel === "supply") {
          context?.supplies?.close();
          return;
        }
        shell.patch({ panel: null });
        return;
      }
      if (action === "missions") {
        context?.game.toTitle();
        return;
      }
      if (action === "fullscreen") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void context?.dom.root.requestFullscreen?.();
        return;
      }
      handlers[action]?.();
    },
    useEquipment(kind) {
      if (kind === "throw") return context?.equipment?.throwHeld() || false;
      if (kind === "cancel") return context?.equipment?.cancelHeld() || false;
      return context?.equipment?.request(kind) || false;
    },
    toggleMap() {
      context?.equipment?.toggleMap();
    },
    selectWeapon(id) {
      return context?.weapon?.equip(id) || false;
    },
    createMenus(ctx, callbacks) {
      context = ctx;
      handlers = callbacks;
      return {
        get settings() {
          return bridge.settings;
        },
        get screen() {
          return shell.getSnapshot().screen;
        },
        get panelOpen() {
          return !!shell.getSnapshot().panel;
        },
        closePanel() {
          if (!shell.getSnapshot().panel) return false;
          if (shell.getSnapshot().panel === "supply") {
            context?.supplies?.close();
            return true;
          }
          shell.patch({ panel: null });
          return true;
        },
        show(screen) {
          shell.patch({ screen, panel: null, supply: null });
        },
        locationCard(locationCard) {
          shell.patch({ locationCard });
        },
        setLookMode(lookMode) {
          shell.patch({ lookMode });
        },
        setDead(dead) {
          shell.patch({ dead });
        },
        setDebrief(debrief) {
          shell.patch({ debrief });
        },
        fmtTime: formatTime,
        applySettings: () => bridge.applySettings(ctx),
      };
    },
    createHud(ctx) {
      const state = {
        markers: [],
        timers: {},
        feed: [],
        radio: [],
        elapsed: 0,
        hit: "",
        damage: 0,
        prompt: "",
        promptProgress: 0,
        inputPrompt: false,
      };
      const patch = (value) => hud.patch(value);
      const timed = (key, text, seconds = 3) => {
        patch({ [key]: text || "" });
        state.timers[key] = seconds;
      };
      const feed = (text) => {
        state.feed.unshift({
          text: String(text).replace(/<[^>]*>/g, ""),
          ttl: 5,
        });
        state.feed = state.feed.slice(0, 4);
      };
      const hitmarker = (kill = false) => {
        state.hit = kill ? "kill" : "hit";
        state.timers.hit = 0.18;
      };
      ctx.events.on("player:hitEnemy", (event) => hitmarker(event?.killed));
      ctx.events.on("enemy:killed", (event) => {
        hitmarker(true);
        const name =
          event?.type === "soldier"
            ? event.enemy?.label || "LÍNH ĐỊCH"
            : event?.type === "hound"
              ? "ROBOT TUẦN TRA"
              : "MÁY BAY KHÔNG NGƯỜI LÁI";
        feed(`Đã hạ ${name.toLocaleLowerCase("vi-VN")}`);
      });
      ctx.events.on("player:hit", () => {
        state.damage = 1;
      });
      const point = new Vector3(),
        direction = new Vector3();
      return {
        get root() {
          return ctx.dom.root.querySelector("[data-game-hud]");
        },
        show: (visible) => patch({ visible }),
        setObjective: (objective) => patch({ objective }),
        setCampaign: (campaign) => patch({ campaign }),
        setRelays: (relays, totalRelays) => patch({ relays, totalRelays }),
        setMarkers: (markers) => {
          state.markers = markers;
        },
        setPrompt: (prompt, promptProgress = 0) => {
          // Mission and supply systems arbitrate in one frame. Publish only the final prompt.
          state.prompt = prompt || "";
          state.promptProgress = prompt ? promptProgress : 0;
        },
        radio(text, seconds = 4) {
          state.radio.push({ text, seconds });
        },
        clearRadio() {
          state.radio = [];
          timed("radio", "", 0);
        },
        warn: (text, seconds) => timed("warning", text, seconds),
        message: (text, seconds) => timed("message", text, seconds),
        feed,
        hitmarker,
        reset() {
          state.markers = [];
          state.radio = [];
          state.feed = [];
          state.timers = {};
          state.hit = "";
          state.damage = 0;
          state.prompt = "";
          state.promptProgress = 0;
          if (state.inputPrompt) ctx.input.setPrompt(false);
          state.inputPrompt = false;
          patch({
            radio: "",
            warning: "",
            message: "",
            feed: [],
            hit: "",
            damage: 0,
            prompt: "",
            promptProgress: 0,
            campaign: null,
          });
        },
        update(dt) {
          patch({ prompt: state.prompt, promptProgress: state.promptProgress });
          if (state.inputPrompt !== !!state.prompt) {
            state.inputPrompt = !!state.prompt;
            ctx.input.setPrompt(state.inputPrompt);
          }
          for (const key of Object.keys(state.timers)) {
            state.timers[key] -= dt;
            if (state.timers[key] <= 0) {
              delete state.timers[key];
              if (key === "hit") state.hit = "";
              else patch({ [key]: "" });
            }
          }
          if (!state.timers.radio && state.radio.length) {
            const next = state.radio.shift();
            timed("radio", next.text, next.seconds);
          }
          state.feed = state.feed.filter((item) => (item.ttl -= dt) > 0);
          state.damage = Math.max(0, state.damage - dt * 2.5);
          state.elapsed += dt;
          if (state.elapsed < 0.05) return;
          state.elapsed = 0;
          const p = ctx.player,
            w = ctx.weapon,
            camera = ctx.camera;
          camera.getWorldDirection(direction);
          const markers = state.markers.map((marker, index) => {
            point.copy(marker.pos);
            point.y += 0.5;
            const distance = Math.round(point.distanceTo(p.pos));
            const front = point.clone().sub(camera.position).dot(direction) > 0;
            point.project(camera);
            let x = point.x,
              y = point.y;
            if (!front) {
              x = -x;
              y = -y;
            }
            return {
              id: marker.id || String(index),
              short: marker.short,
              distance,
              x: Math.max(4, Math.min(96, (x + 1) * 50)),
              y: Math.max(12, Math.min(86, (1 - y) * 50)),
              offscreen: !front || Math.abs(x) > 1 || Math.abs(y) > 1,
            };
          });
          patch({
            minimap: ctx.tactical?.snapshot(state.markers) || null,
            equipment: ctx.equipment?.state,
            health: Math.ceil(p.health),
            hostiles: ctx.enemies.aliveCount(),
            ammo: w.ammo,
            reserve: w.reserve,
            magSize: w.magSize,
            weaponName: w.name || "PAC-9",
            reloading: w.state === "reloading",
            weaponId: w.currentId,
            weaponKind: w.definition.kind,
            weaponRole: w.definition.role,
            fireMode: w.definition.mode === "auto" ? "LIÊN THANH" : "TỪNG PHÁT",
            weaponSlots: w.slots,
            switching: w.state === "switching",
            switchProgress: w.switchProgress,
            reloadProgress: w.reloadProgress,
            heat: w.heat,
            heading: ((((-p.yaw * 180) / Math.PI) % 360) + 360) % 360,
            gap: Math.max(4, Math.min(30, w.spread * 600)),
            ads: w.ads > 0.8,
            crosshair: p.alive && !p.sprinting,
            markers,
            feed: state.feed.map((item) => item.text),
            hit: state.hit,
            damage: state.damage,
          });
        },
      };
    },
  };
  return bridge;
}
export function formatTime(seconds) {
  const n = Math.floor(seconds || 0);
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}
