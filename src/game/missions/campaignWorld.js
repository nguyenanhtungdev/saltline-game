import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Find authored scenery-adjacent positions that can actually be reached on foot. */
export function findMissionPosition(G, preferred, occupied = []) {
  const nav = G.physics.nav,
    start = G.level.playerStart.pos,
    candidates = [];
  for (let r = 0; r <= 14; r += 1.5) {
    const count = r ? 16 : 1;
    for (let n = 0; n < count; n++) {
      const angle = (n * Math.PI * 2) / count;
      const x = preferred.x + Math.cos(angle) * r,
        z = preferred.z + Math.sin(angle) * r;
      if (
        !nav.isWalkable(x, z) ||
        occupied.some((p) => Math.hypot(x - p.x, z - p.z) < 2.2)
      )
        continue;
      if (
        G.level.objectives.some(
          (o) => Math.hypot(x - o.pos.x, z - o.pos.z) < 2.8,
        )
      )
        continue;
      candidates.push(
        new T.Vector3(x, G.physics.groundHeight(x, z, preferred.y + 1.4), z),
      );
    }
  }
  for (const p of candidates) if (nav.findPath(start, p)?.length) return p;
  throw new Error(
    `Không có đường đi đến vật thể nhiệm vụ tại ${preferred.x}, ${preferred.z}`,
  );
}
export function createCampaignWorld(G, chapter) {
  const root = new T.Group();
  root.name = "campaign-objectives";
  G.scene.add(root);
  const anchors = {},
    objects = {},
    occupied = [];
  const steel = G.mats.get("steel_dark", { triplanar: true });
  const trim = G.mats.get("steel_galv", { triplanar: true });
  const paint = new T.MeshStandardMaterial({
    color: G.polar ? 0xa5bac0 : 0x766347,
    roughness: 0.58,
    metalness: 0.45,
  });
  function resolve(stage) {
    let base =
      stage.anchor === "extract"
        ? G.level.extraction.pos
        : stage.anchor === "entry"
          ? G.level.playerStart.pos
              .clone()
              .lerp(G.level.objectives[0].pos, 0.35)
          : G.level.objectives[Number(stage.anchor?.replace("relay", "")) || 0]
              .pos;
    base = base.clone();
    base.x += stage.offset?.[0] || 0;
    base.z += stage.offset?.[1] || 0;
    const point = findMissionPosition(G, base, occupied);
    occupied.push(point);
    return point;
  }
  function prop(stage, pos, optional = false) {
    const group = new T.Group();
    group.position.copy(pos);
    group.name = `mission-${stage.id}`;
    root.add(group);
    const signal = new T.MeshStandardMaterial({
      color: 0x8a9b9d,
      emissive: 0x35515b,
      emissiveIntensity: 0.4,
      roughness: 0.3,
    });
    function box(w, h, d, x, y, z, mat = steel) {
      const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.035), mat);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    }
    let height = 0.72;
    if (stage.model === "case") {
      box(0.85, 0.37, 0.56, 0, 0.23, 0, paint);
      box(0.9, 0.12, 0.6, 0, 0.47, 0, paint);
      for (const x of [-0.3, 0.3]) {
        box(0.07, 0.32, 0.59, x, 0.32, 0, steel);
        box(0.11, 0.08, 0.05, x, 0.45, 0.32, trim);
      }
      box(0.3, 0.06, 0.07, 0, 0.58, 0, trim);
      box(0.04, 0.14, 0.06, -0.13, 0.54, 0, trim);
      box(0.04, 0.14, 0.06, 0.13, 0.54, 0, trim);
      box(0.34, 0.05, 0.12, 0, 0.56, 0.14, signal);
    } else if (stage.model === "beacon") {
      height = 1.8;
      box(0.5, 0.16, 0.5, 0, 0.1, 0, paint);
      box(0.1, 1.35, 0.1, 0, 0.83, 0, trim);
      box(0.34, 0.22, 0.34, 0, 1.6, 0, signal);
      box(0.4, 0.06, 0.4, 0, 1.76, 0, steel);
      for (const x of [-1, 1]) {
        const leg = box(0.06, 0.6, 0.06, x * 0.2, 0.3, 0, trim);
        leg.rotation.z = x * 0.5;
      }
    } else {
      height = 1.65;
      box(0.8, 0.12, 0.65, 0, 0.08, 0, steel);
      box(0.23, 0.85, 0.23, 0, 0.55, 0, paint);
      box(0.85, 0.65, 0.17, 0, 1.25, 0, paint);
      box(0.65, 0.4, 0.03, 0, 1.3, 0.105, signal);
      box(0.08, 0.08, 0.05, -0.28, 1.02, 0.12, trim);
      box(0.08, 0.08, 0.05, 0.28, 1.02, 0.12, signal);
      box(0.86, 0.12, 0.32, 0, 0.9, 0.12, steel);
    }
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 192;
    const ink = canvas.getContext("2d"),
      texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const screen = new T.Mesh(
      new T.PlaneGeometry(
        stage.model === "case" ? 0.62 : 0.72,
        stage.model === "case" ? 0.23 : 0.27,
      ),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        side: T.DoubleSide,
      }),
    );
    if (stage.model === "case") {
      screen.position.set(0, 0.54, 0.01);
      screen.rotation.x = -Math.PI / 2;
    } else if (stage.model === "beacon")
      screen.position.set(0, height + 0.24, 0);
    else screen.position.set(0, 1.3, 0.125);
    group.add(screen);
    const marker = new T.Mesh(new T.OctahedronGeometry(0.1), signal);
    marker.position.y = height + 0.85;
    group.add(marker);
    let ring;
    if (stage.radius) {
      ring = new T.Mesh(
        new T.RingGeometry(stage.radius - 0.12, stage.radius, 72),
        new T.MeshBasicMaterial({
          color: 0xedbd68,
          transparent: true,
          opacity: 0.5,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);
    }
    let status = "idle";
    return {
      group,
      pos,
      setState(next) {
        if (status === next && texture.version > 1) return;
        status = next;
        const color =
          next === "done"
            ? "#9ed5b2"
            : next === "active"
              ? "#ffcd79"
              : "#91a9b2";
        signal.color.set(color);
        signal.emissive.set(color);
        signal.emissiveIntensity = next === "active" ? 0.45 : 0.12;
        ink.clearRect(0, 0, 512, 192);
        ink.fillStyle = "#0a1a25ed";
        ink.fillRect(0, 0, 512, 192);
        ink.fillStyle = color;
        ink.fillRect(0, 0, 5, 192);
        ink.font = '600 28px "Barlow Condensed"';
        const words = (stage.title || "Tài liệu").toUpperCase().split(" ");
        let line = "",
          y = 53;
        for (const word of words) {
          if (ink.measureText(line + word).width > 465 && line) {
            ink.fillText(line.trim(), 23, y);
            line = "";
            y += 36;
          }
          line += word + " ";
        }
        ink.fillText(line.trim(), 23, y);
        ink.font = '400 24px "Barlow Condensed"';
        ink.fillStyle = color;
        ink.fillText(
          next === "done"
            ? "ĐÃ HOÀN THÀNH"
            : optional
              ? "TÀI LIỆU PHỤ · GIỮ E"
              : next === "active"
                ? "MỤC TIÊU HIỆN TẠI"
                : "CHƯA KÍCH HOẠT",
          23,
          165,
        );
        texture.needsUpdate = true;
        if (ring) ring.visible = next === "active";
      },
      update(t) {
        marker.position.y = height + 0.85 + Math.sin(t * 2) * 0.05;
        marker.rotation.y = t * 0.5;
        marker.visible =
          (status === "active" || (optional && status !== "done")) &&
          G.player.pos.distanceTo(pos) > 3.5;
        if (stage.model === "beacon")
          screen.lookAt(
            G.camera.position.x,
            pos.y + height + 0.24,
            G.camera.position.z,
          );
      },
    };
  }
  for (const stage of chapter.stages) {
    if (stage.kind === "relays" || stage.kind === "extract") continue;
    const pos = resolve(stage);
    anchors[stage.id] = pos;
    if (stage.model) objects[stage.id] = prop(stage, pos);
  }
  const intelStage = { ...chapter.intel, id: "intel", model: "case" };
  anchors.intel = resolve(intelStage);
  objects.intel = prop(intelStage, anchors.intel, true);
  return {
    root,
    anchors,
    objects,
    sync(index, intel = false) {
      chapter.stages.forEach((s, n) =>
        objects[s.id]?.setState(
          n < index ? "done" : n === index ? "active" : "idle",
        ),
      );
      objects.intel.setState(intel ? "done" : "active");
    },
    update(t) {
      for (const object of Object.values(objects)) object.update(t);
    },
  };
}
