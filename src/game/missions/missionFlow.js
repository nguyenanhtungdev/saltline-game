// Imported from the user-provided Saltline game; public systems have descriptive names.
import { Vector3 } from "three";
import { createCampaign } from "./createCampaign.js";
import { createEncounterConfig, selectPatrolPositions } from "./encounters.js";
import { createMenus } from "../adapters/ui.js";
import { clamp, damp, saturate, smoothstep } from "../core/math.js";
var MISSION_FLOW_CONFIG = {
    introSeconds: 3.5,
    retryIntroSeconds: 1.3,
    interactRange: 2.2,
    interactFacing: 0.45,
    cutSeconds: 2.4,
    titleSpeed: 1.15,
    titleFov: 50,
  },
  jC = [
    "BẮC",
    "ĐÔNG BẮC",
    "ĐÔNG",
    "ĐÔNG NAM",
    "NAM",
    "TÂY NAM",
    "TÂY",
    "TÂY BẮC",
  ],
  _l = {
    intro:
      "Sở chỉ huy gọi đặc nhiệm. Địch đang kiểm soát cảng. Hãy ngắt ba trạm liên lạc ở bãi hàng, nhà kho và cầu cảng.",
    contact:
      "Phát hiện lính tuần tra và máy bay không người lái. Tìm chỗ nấp trước khi giao chiến.",
    cut: [
      "Đã ngắt trạm thứ nhất. Địch đang điều quân tiếp viện, hãy cảnh giác.",
      "Đã ngắt hai trạm. Địch đang tập trung lực lượng, hãy tiếp tục tiến lên.",
    ],
    all: "Đã ngắt cả ba trạm. Thuyền đang chờ ở cầu thang cuối bến phía nam. Rút lui ngay!",
    low: "Bạn bị thương nặng. Tìm chỗ nấp ngay!",
    done: "Đặc nhiệm đã lên thuyền. Toàn bộ liên lạc của địch đã bị ngắt. Hoàn thành nhiệm vụ.",
  };
function createMissionFlow(context) {
  const flow = {
    ...MISSION_FLOW_CONFIG,
    ...createEncounterConfig(context.definition.id),
  };
  let e = (context.render && context.render.post) || {},
    t = typeof e.saturation == "number" ? e.saturation : 1,
    n = context.player,
    s = context.level,
    o = context.hud,
    r = context.input,
    a = (P, V, ...Y) => {
      try {
        if (P && typeof P[V] == "function") return P[V](...Y);
      } catch (L) {
        console.error(`[game] ${V} threw`, L);
      }
    },
    l = createMenus(context, {
      deploy() {
        (a(context.audio, "resume"), r.requestLock(), U({}));
      },
      resume() {
        j(!0);
      },
      restart() {
        (a(context.audio, "resume"),
          r.requestLock(),
          c.retries++,
          U({
            quick: !0,
            keepRetries: !0,
          }));
      },
      retry() {
        (a(context.audio, "resume"),
          r.requestLock(),
          c.retries++,
          U({
            quick: !0,
            keepRetries: !0,
          }));
      },
      checkpoint() {
        if (!campaign.checkpoint) return;
        a(context.audio, "resume");
        r.requestLock();
        c.retries++;
        U({ quick: true, keepRetries: true, checkpoint: true });
      },
      redeploy() {
        (a(context.audio, "resume"),
          r.requestLock(),
          U({
            quick: !0,
          }));
      },
    });
  l.applySettings();
  let c = {
      time: 0,
      retries: 0,
      relays: [],
      cut: 0,
      allCut: !1,
      queue: [],
      waveHot: 0,
      alertT: 0,
      pursuitT: 0,
      pursuitLeft: 0,
      contactSaid: !1,
      lowSaid: !1,
      extractHint: 0,
      intensity: 0.15,
      used: new Map(),
    },
    u = 0,
    h = flow.introSeconds,
    f = !1,
    p = !1,
    d = 0,
    v = 0,
    g = !1,
    x = "",
    y = 0.8,
    b = new Vector3(),
    m = new Vector3(),
    A = () => (s && s.objectives) || [],
    _ = {
      state: "title",
      flow,
      run: c,
      menus: l,
      start(P = {}) {
        U({
          skipIntro: !!P.skipIntro,
          quick: !!P.quick,
        });
      },
      pause() {
        G();
      },
      resume() {
        j(!1);
      },
      toTitle() {
        r.setGameplay(false);
        r.exitLock();
        n.enabled = false;
        o.show(false);
        context.enemies.clear();
        a(context.audio, "setPaused", false);
        a(context.weapon, "setVisible", false);
        e.fade = 0;
        e.saturation = t;
        l.show("title");
        M("title");
      },
      update: B,
      debugCut() {
        let P = c.relays.find((V) => !V.cut);
        P && me(P);
      },
    };
  const campaign = createCampaign(context, {
    run: () => c,
    reinforce: () => {
      if (c.queue.length < flow.maxAlive) F(0);
    },
  });
  context.campaign = campaign;
  function M(P) {
    let V = _.state;
    P !== V &&
      ((_.state = P),
      (u = 0),
      context.events.emit("game:state", {
        state: P,
        prev: V,
      }));
  }
  let E = {
    pos: [],
    look: [],
    len: 1,
    t: 0,
  };
  function w() {
    let P = (s && s.cinematicPath) || [];
    if (
      ((E.pos = P.map((Y) => new Vector3(...Y.pos))),
      (E.look = P.map((Y) => new Vector3(...Y.look))),
      E.pos.length < 2)
    ) {
      let Y = (s && s.playerStart && s.playerStart.pos) || new Vector3();
      ((E.pos = [new Vector3(Y.x, 2.2, Y.z), new Vector3(Y.x + 8, 2, Y.z)]),
        (E.look = [
          new Vector3(Y.x + 30, 2.5, Y.z - 2),
          new Vector3(Y.x + 40, 3, Y.z - 2),
        ]));
    }
    let V = 0;
    for (let Y = 1; Y < E.pos.length; Y++)
      V += E.pos[Y].distanceTo(E.pos[Y - 1]);
    E.len = Math.max(V, 4);
  }
  function S(P, V, Y) {
    let L = P.length - 1,
      Z = clamp(V, 0, 1) * L,
      J = Math.min(L - 1, Math.floor(Z)),
      oe = Z - J,
      fe = P[Math.max(0, J - 1)],
      le = P[J],
      R = P[J + 1],
      I = P[Math.min(L, J + 2)],
      se = oe * oe,
      ae = se * oe,
      k = (ce, ve, _e, Te) =>
        0.5 *
        (2 * ve +
          (-ce + _e) * oe +
          (2 * ce - 5 * ve + 4 * _e - Te) * se +
          (-ce + 3 * ve - 3 * _e + Te) * ae);
    return Y.set(
      k(fe.x, le.x, R.x, I.x),
      k(fe.y, le.y, R.y, I.y),
      k(fe.z, le.z, R.z, I.z),
    );
  }
  function z(P) {
    let V = Math.max(26, E.len / flow.titleSpeed);
    ((E.t += P), E.t >= V && (E.t = 0));
    let Y = E.t / V,
      L = Y * Y * (3 - 2 * Y) * 0.25 + Y * 0.75,
      Z = context.camera,
      J = context.time.t;
    (S(E.pos, L, b),
      S(E.look, L, m),
      (b.x += Math.sin(J * 0.31) * 0.05),
      (b.y += Math.sin(J * 0.43 + 1.7) * 0.035),
      (b.z += Math.sin(J * 0.27 + 0.6) * 0.05),
      (m.y += Math.sin(J * 0.19) * 0.12),
      (m.x += Math.sin(J * 0.13 + 2) * 0.2),
      Z.position.copy(b),
      Z.lookAt(m),
      (Z.rotation.z += Math.sin(J * 0.21) * 0.006),
      !context.params.fov &&
        Math.abs(Z.fov - flow.titleFov) > 0.01 &&
        ((Z.fov = flow.titleFov), Z.updateProjectionMatrix()),
      (e.fade = Math.max(
        1 - smoothstep(0, 1.8, E.t),
        smoothstep(V - 1.6, V, E.t),
      )));
  }
  function H(resumeCheckpoint = false) {
    a(context.enemies, "clear");
    a(context.fx, "clear");
    a(context.combat, "reset");
    a(context.weapon, "reset");
    a(context.supplies, "reset");
    Object.assign(c, {
      time: 0,
      cut: 0,
      allCut: false,
      waveHot: 0,
      alertT: 0,
      pursuitT: 0,
      pursuitLeft: 0,
      contactSaid: false,
      lowSaid: false,
      extractHint: 0,
    });
    c.queue.length = 0;
    c.used.clear();
    c.relays = A().map((object, index) => {
      O(object, "live");
      return {
        o: object,
        id: object.id || "relay_" + index,
        short: String.fromCharCode(65 + index),
        t: 0,
        cut: false,
        cutting: false,
      };
    });
    n.reset(s.playerStart);
    o.reset?.();
    e.saturation = t;
    e.flash = 0;
    const checkpoint = campaign.reset(resumeCheckpoint);
    if (checkpoint) {
      c.time = checkpoint.time;
      for (const relay of c.relays)
        if (checkpoint.relays.includes(relay.id)) {
          relay.cut = true;
          relay.t = 1;
          c.cut++;
          O(relay.o, "cut");
        }
      c.allCut = c.cut === c.relays.length;
      campaign.restorePosition(checkpoint);
    }
    q();
    o.setRelays?.(c.cut, c.relays.length);
    ie();
  }
  function O(P, V) {
    try {
      let Y = P && P.object && P.object.userData;
      Y && typeof Y.setState == "function" && Y.setState(V);
    } catch (Y) {
      console.error("[game] relay setState threw", Y);
    }
  }
  function q() {
    o.setMarkers?.(campaign.markers(c.relays));
  }
  function U({
    skipIntro: P = !1,
    quick: V = !1,
    keepRetries: Y = !1,
    checkpoint = false,
  } = {}) {
    if (
      (Y || (c.retries = 0),
      l.show("none"),
      l.locationCard(!1),
      a(context.audio, "setPaused", !1),
      H(checkpoint),
      a(context.weapon, "setVisible", !0),
      (g = !1),
      P)
    ) {
      ((e.fade = 0), T());
      return;
    }
    ((h = V ? flow.retryIntroSeconds : flow.introSeconds),
      (f = V),
      (p = V),
      (n.enabled = !1),
      r.setGameplay && r.setGameplay(!1),
      o.show(!1),
      (e.fade = 1),
      a(context.audio, "setIntensity", 0.15),
      M("intro"));
  }
  function T() {
    ((n.enabled = !0),
      o.show(!0),
      r.setGameplay && r.setGameplay(!0),
      o.setObjective(D()),
      M("playing"),
      campaign.begin(),
      C(!0));
  }
  function D() {
    return campaign.current.title;
  }
  function C(P) {
    let V = r.describeMode ? r.describeMode() : "";
    (l.setLookMode(V),
      !(!P && V === x) &&
        ((x = V),
        _.state === "playing" &&
        (r.mode === "drag" ||
          (r.mode === "lock" &&
            !r.locked &&
            !context.params.shot &&
            !context.params.autostart))
          ? o.message(V, r.mode === "drag" ? 7 : 4)
          : _.state === "playing" && r.locked && o.message("", 0)));
  }
  (r.onModeChange && r.onModeChange(() => C(!1)),
    context.events.on("input:lock", (P) => {
      if (P.locked) {
        ((g = !0), C(!1));
        return;
      }
      (_.state === "playing" && g && G(), (g = !1));
    }),
    context.lifecycle.listen(document, "visibilitychange", () => {
      document.hidden && _.state === "playing" && G();
    }),
    context.lifecycle.listen(window, "keydown", (P) => {
      _.state !== "title" ||
        l.panelOpen ||
        (P.code !== "Enter" && P.code !== "NumpadEnter") ||
        (P.target && P.target.tagName === "BUTTON") ||
        (a(context.audio, "resume"), r.requestLock(), U({}));
    }));
  context.lifecycle.listen(window, "keydown", (event) => {
    if (
      event.code === "KeyJ" &&
      !event.repeat &&
      !l.panelOpen &&
      ["playing", "paused"].includes(_.state) &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(event.target?.tagName)
    ) {
      event.preventDefault();
      context.ui.action("briefing");
    }
  });
  function G() {
    _.state === "playing" &&
      (r.setGameplay && r.setGameplay(!1),
      r.exitLock(),
      a(context.audio, "setPaused", !0),
      l.setLookMode(
        r.mode === "drag"
          ? r.describeMode()
          : r.touch
            ? ""
            : "Chọn Tiếp tục để điều khiển bằng chuột.",
      ),
      o.show(!1),
      l.show("paused"),
      (d = 0.35),
      M("paused"));
  }
  function j(P) {
    _.state === "paused" &&
      (l.show("none"),
      a(context.audio, "setPaused", !1),
      o.show(!0),
      r.setGameplay && r.setGameplay(!0),
      (g = !1),
      r.requestLock(),
      M("playing"),
      context.lifecycle.timeout(() => C(!0), 700));
  }
  function N(P) {
    let V = P === "gull" ? "air" : "ground",
      Y = (s && s.enemySpawns) || [],
      L = Y.filter((Z) => Z.type === V);
    return L.length ? L : Y;
  }
  function Q(
    P,
    { minDist: V = flow.spawnFar, from: Y = n.pos, preferHidden: L = !0 } = {},
  ) {
    let Z = N(P),
      J = null,
      oe = -1e9;
    for (let le of Z) {
      let R = Math.hypot(le.pos.x - Y.x, le.pos.z - Y.z),
        I = context.rng() * 1.5;
      // A fallback anchor must never place a patrol on top of a restored player.
      // Reserve room for the final random offset as well.
      if (R < V + 1.8) continue;
      if (
        ((I += R >= V ? 2 + Math.min(1, (R - V) / 30) * 0.5 : -(V - R) / 4), L)
      ) {
        (b.copy(le.pos), (b.y += P === "gull" ? 0 : 1));
        let ae = !0;
        try {
          ae = context.physics.lineOfSight(b, n.eye);
        } catch {}
        ae || (I += 2.5);
      }
      if (P !== "gull") {
        const blocked = context.enemies.list.some(
          (enemy) =>
            enemy.alive &&
            enemy.type !== "gull" &&
            Math.hypot(enemy.pos.x - le.pos.x, enemy.pos.z - le.pos.z) < 2.5,
        );
        if (blocked || !context.physics.nav.isWalkable(le.pos.x, le.pos.z))
          continue;
      }
      let se = c.used.get(le);
      (se !== void 0 && c.time - se < 6 && (I -= 3),
        I > oe && ((oe = I), (J = le)));
    }
    let fe = new Vector3();
    if (J) {
      (c.used.set(J, c.time), fe.copy(J.pos));
      let le = (context.rng() - 0.5) * 2.4,
        R = (context.rng() - 0.5) * 2.4,
        I = P === "gull";
      try {
        I || (I = context.physics.nav.isWalkable(fe.x + le, fe.z + R));
      } catch {
        I = !1;
      }
      I && ((fe.x += le), (fe.z += R));
    } else {
      return null;
    }
    return (P === "gull" && fe.y < 2.5 && (fe.y = 6 + context.rng() * 3), fe);
  }
  function K(P, V, Y) {
    let L = null;
    if (!V) return null;
    try {
      L = context.enemies.spawn(P, V, Y);
    } catch (Z) {
      console.error("[game] enemies.spawn threw", Z);
    }
    return L;
  }
  function ie() {
    let P = n.pos;
    for (const position of selectPatrolPositions(context, flow.patrol.soldier, {
      from: P,
    }))
      K("soldier", position, { state: "patrol" });
    for (let V of ["gull", "hound"])
      for (let Y = 0; Y < flow.patrol[V]; Y++)
        K(
          V,
          Q(V, {
            minDist: 32,
            from: P,
            preferHidden: !0,
          }),
          {
            state: "patrol",
          },
        );
  }
  function F(P) {
    let V = flow.waves[Math.min(P, flow.waves.length - 1)],
      Y = [];
    for (let oe = 0; oe < V.soldier; oe++) Y.push("soldier");
    for (let oe = 0; oe < V.gull; oe++) Y.push("gull");
    for (let oe = 0; oe < V.hound; oe++)
      Y.splice(Math.min(Y.length, 1 + oe * 2), 0, "hound");
    let L = 0,
      Z = 0;
    (Y.forEach((oe, fe) => {
      let le = Q(oe);
      if (!le) return;
      ((L += le.x - n.pos.x),
        (Z += le.z - n.pos.z),
        c.queue.push({
          type: oe,
          pos: le,
          at: c.time + 1.6 + fe * flow.spawnStagger,
        }));
    }),
      (c.waveHot = 30));
    let J = ((Math.atan2(L, -Z) * 180) / Math.PI + 360) % 360;
    o.warn && o.warn("ĐỊCH TIẾP VIỆN — " + jC[Math.round(J / 45) % 8], 3.4);
  }
  function X(P) {
    let V = ne();
    for (let Y = 0; Y < c.queue.length; Y++) {
      let L = c.queue[Y];
      if (c.time < L.at) continue;
      if (V >= flow.maxAlive) {
        L.at = c.time + 1;
        continue;
      }
      // Re-evaluate delayed reinforcements against the player's current location.
      L.pos = Q(L.type);
      if (
        !L.pos ||
        Math.hypot(L.pos.x - n.pos.x, L.pos.z - n.pos.z) < flow.spawnFar
      ) {
        L.at = c.time + 1;
        continue;
      }
      if (
        !K(L.type, L.pos, {
          state: "alert",
          target: n.pos,
        }) &&
        !context.enemies.stub &&
        (L.tries = (L.tries || 0) + 1) < 6
      ) {
        L.at = c.time + 1.5;
        continue;
      }
      (c.queue.splice(Y, 1), a(context.enemies, "alert", n.pos, 60));
      break;
    }
    if (c.allCut) {
      if (
        ((c.pursuitT -= P),
        c.pursuitT <= 0 &&
          c.pursuitLeft > 0 &&
          !c.queue.length &&
          V < flow.pursuitMinAlive)
      ) {
        ((c.pursuitT = flow.pursuitEvery), c.pursuitLeft--);
        let Y = context.rng() < 0.75 ? "soldier" : "gull";
        c.queue.push({
          type: Y,
          pos: Q(Y),
          at: c.time + 0.5,
        });
      }
      c.pursuitT <= 0 &&
        ((c.pursuitT = 4), a(context.enemies, "alert", n.pos, 90));
    }
  }
  function ne() {
    try {
      return context.enemies.aliveCount
        ? context.enemies.aliveCount()
        : context.enemies.list.filter((P) => P.alive).length;
    } catch {
      return 0;
    }
  }
  function re(P) {
    let V = (context.enemies && context.enemies.list) || [];
    for (let Y = 0; Y < V.length; Y++) {
      let L = V[Y];
      if (
        L &&
        L.alive &&
        L.pos &&
        Math.hypot(L.pos.x - n.pos.x, L.pos.z - n.pos.z) < P
      )
        return !0;
    }
    return !1;
  }
  (context.events.on("enemy:alert", () => {
    ((c.alertT = 10),
      _.state === "playing" &&
        !c.contactSaid &&
        ((c.contactSaid = !0), o.radio && o.radio(_l.contact, 3.2)));
  }),
    context.events.on("player:hit", () => {
      c.alertT = Math.max(c.alertT, 8);
    }),
    context.events.on("player:rescued", () => {
      _.state === "playing" && o.message("Đã được kéo lên bờ", 2.5);
    }));
  function $() {
    let P = null,
      V = flow.interactRange;
    for (let Y of c.relays) {
      if (Y.cut) continue;
      let L = Y.o.pos.x - n.pos.x,
        Z = Y.o.pos.z - n.pos.z,
        J = Math.hypot(L, Z);
      J > V ||
        Math.abs((Y.o.pos.y || 0) - n.pos.y) > 2.5 ||
        (J > 0.9 &&
          (L * n.forward.x + Z * n.forward.z) /
            (J * Math.max(0.2, Math.hypot(n.forward.x, n.forward.z))) <
            flow.interactFacing) ||
        ((P = Y), (V = J));
    }
    return P;
  }
  function ue(P) {
    const campaignPrompt = campaign.update(P);
    const supplyPrompt = context.supplies?.update(P) || false;
    const ownsPrompt = campaignPrompt || supplyPrompt;
    if (_.state !== "playing") return;
    q();
    let V =
      n.alive && !ownsPrompt && campaign.current.kind === "relays" ? $() : null;
    for (let L of c.relays)
      L.cut ||
        (L === V && r.down("interact")
          ? (L.cutting || ((L.cutting = !0), O(L.o, "cutting")),
            (L.t += P / flow.cutSeconds),
            context.events.emit("objective:progress", {
              id: L.id,
              t: Math.min(1, L.t),
            }),
            L.t >= 1 && me(L))
          : L.t > 0 &&
            ((L.t = Math.max(0, L.t - P * 1.6)),
            L.cutting &&
              ((L.cutting = !1),
              O(L.o, "live"),
              context.events.emit("objective:progress", {
                id: L.id,
                t: 0,
              }))));
    !ownsPrompt &&
      (V && !V.cut
        ? o.setPrompt && o.setPrompt("Ngắt trạm " + V.short, saturate(V.t))
        : o.setPrompt && o.setPrompt(null));
    let Y = s.extraction;
    if (Y && Y.pos) {
      let L = Math.hypot(Y.pos.x - n.pos.x, Y.pos.z - n.pos.z),
        Z = L < (Y.radius || 2.5) && Math.abs(Y.pos.y - n.pos.y) < 3.5;
      (Z && c.allCut && campaign.canExtract && n.alive
        ? ee()
        : Z &&
          !campaign.canExtract &&
          c.extractHint <= 0 &&
          ((c.extractHint = 8),
          o.message("Chưa thể rút quân. " + campaign.current.title + ".", 3.5)),
        (c.extractHint = Math.max(0, c.extractHint - P)));
    }
  }
  function me(P) {
    ((P.cut = !0), (P.cutting = !1), (P.t = 1), c.cut++, O(P.o, "cut"));
    let V = c.relays.length;
    (context.events.emit("objective:done", {
      id: P.id,
      index: c.cut,
      total: V,
    }),
      o.setRelays && o.setRelays(c.cut, V),
      o.setPrompt && o.setPrompt(null),
      n.addShake(0.18),
      F(c.cut - 1),
      c.cut >= V
        ? ((c.allCut = !0),
          (c.pursuitLeft = flow.pursuitExtra),
          (c.pursuitT = 12),
          context.events.emit("objective:all", {}),
          o.radio &&
            o.radio(
              "Mạng gây nhiễu đã tắt. Tiếp tục chặng nhiệm vụ được đánh dấu.",
              3,
            ))
        : o.radio &&
          o.radio(_l.cut[Math.min(c.cut - 1, _l.cut.length - 1)], 3.6),
      o.setObjective(D()),
      q());
  }
  context.events.on("player:dead", () => {
    (_.state !== "playing" && _.state !== "paused") ||
      (r.setGameplay && r.setGameplay(!1),
      r.exitLock(),
      o.setPrompt && o.setPrompt(null),
      o.show(!1),
      o.clearRadio && o.clearRadio(),
      l.setDead({
        time: c.time,
        relays: c.cut,
        total: c.relays.length,
      }),
      M("dead"));
  });
  function ee() {
    ((n.invulnerable = !0),
      (n.enabled = !1),
      r.setGameplay && r.setGameplay(!1),
      r.exitLock(),
      o.setPrompt && o.setPrompt(null),
      o.show(!1),
      context.events.emit("extraction:reached", {}),
      o.clearRadio && o.clearRadio(),
      o.radio && o.radio(campaign.chapter.ending, 7));
    let P = (context.combat && context.combat.stats) || {
        shots: 0,
        hits: 0,
        kills: 0,
      },
      V = P.shots > 0 ? clamp(P.hits / P.shots, 0, 1) : null,
      Y =
        (c.time < 270 ? 2 : c.time < 400 ? 1 : 0) +
        (V >= 0.5 ? 2 : V >= 0.3 ? 1 : 0) +
        (c.retries === 0 ? 1 : 0),
      L = ["Cần cố gắng", "Đạt yêu cầu", "Khá", "Tốt", "Xuất sắc", "Hoàn hảo"][
        Y
      ];
    campaign.finish({ time: c.time, rating: L });
    (l.setDebrief({
      time: c.time,
      accuracy: V,
      kills: P.kills || 0,
      retries: c.retries,
      rating: L,
      chapter: campaign.chapter.title,
      intel: campaign.save.value.completed[campaign.chapter.id]?.intel || false,
      ending: campaign.chapter.ending,
    }),
      M("complete"));
  }
  function B(P) {
    switch (((u += P), _.state)) {
      case "title":
        return (z(P), !1);
      case "intro":
        return (
          (e.fade = 1 - smoothstep(0.25, Math.min(h, 2.6), u)),
          !f && u > 0.5 && ((f = !0), l.locationCard(!0)),
          !p && u > 1.3 && (p = !0),
          u > h - 0.6 &&
            !o.root?.classList.contains("on") &&
            (o.show(!0), o.setObjective(D())),
          u >= h && (l.locationCard(!1), (e.fade = 0), T()),
          !0
        );
      case "playing": {
        if (
          ((c.time += P),
          (e.fade = damp(e.fade || 0, 0, 6, P)),
          d > 0 && (d -= P),
          r.pressed("pause"))
        )
          return (G(), !1);
        if ((ue(P), _.state !== "playing")) return !0;
        (X(P),
          (c.alertT = Math.max(0, c.alertT - P)),
          (c.waveHot = Math.max(0, c.waveHot - P)));
        let V = ne();
        c.waveHot > 0 &&
          V === 0 &&
          !c.queue.length &&
          c.waveHot < 24 &&
          (c.waveHot = 0);
        let Y =
          c.allCut || c.queue.length || (c.waveHot > 0 && V > 0)
            ? 1
            : c.alertT > 0 || (V > 0 && re(26))
              ? 0.6
              : 0.15;
        return (
          Y !== c.intensity &&
            ((c.intensity = Y), a(context.audio, "setIntensity", Y)),
          r.mode === "lock" &&
          !r.locked &&
          !r.touch &&
          !context.params.shot &&
          !context.params.autostart
            ? ((y -= P), y <= 0 && ((y = 2), o.message(r.describeMode(), 2.6)))
            : (y = 0.8),
          !c.lowSaid &&
            n.alive &&
            n.health < 30 &&
            ((c.lowSaid = !0), o.radio && o.radio(_l.low, 3)),
          !0
        );
      }
      case "paused":
        return (
          d > 0 ? (d -= P) : r.pressed("pause") && (l.closePanel() || j(!1)),
          !1
        );
      case "dead":
        return (
          (e.saturation = damp(e.saturation ?? 1, 0.12, 2.2, P)),
          (e.fade = damp(e.fade || 0, 0.55, 1.4, P)),
          u > 1.5 &&
            l.screen !== "dead" &&
            (l.show("dead"), a(context.audio, "setIntensity", 0.15)),
          !0
        );
      case "complete":
        return (
          (e.fade = damp(e.fade || 0, 0.72, 0.9, P)),
          (e.saturation = damp(e.saturation ?? 1, t * 0.7, 1, P)),
          u > 3.3 &&
            l.screen !== "complete" &&
            (l.show("complete"), a(context.audio, "setIntensity", 0.15)),
          !0
        );
    }
    return !1;
  }
  return (
    w(),
    (n.enabled = !1),
    o.show(!1),
    a(context.weapon, "setVisible", !1),
    r.setGameplay && r.setGameplay(!1),
    a(context.audio, "setIntensity", 0.15),
    context.params.shot || context.params.autostart || l.show("title"),
    _
  );
}

export { MISSION_FLOW_CONFIG, createMissionFlow };
