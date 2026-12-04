import * as T from "three";
import { createWorldBuilder } from "../world/builders/createWorldBuilder.js";
import { mergeStaticMeshes } from "../core/math.js";

/** Physical supply caches: collision, an accessible front and routes checked after placement. */
export function createSupplyWorld(G) {
  const root = new T.Group();
  root.name = "supply-stations";
  G.scene.add(root);
  const start = G.level.playerStart.pos;
  const critical = [
    ...G.level.objectives.map((o) => o.pos),
    G.level.extraction.pos,
    ...Object.values(G.campaign.world.anchors),
  ];
  const stations = [];
  const paint = new T.MeshStandardMaterial({
    color: G.polar ? 0x8eada8 : 0x647d65,
    roughness: 0.6,
    metalness: 0.35,
  });
  const dark = G.mats.get("steel_dark", { triplanar: true });
  const metal = G.mats.get("steel_galv", { triplanar: true });
  const source = new T.Group();
  root.add(source);
  const kit = createWorldBuilder(G, {
    geometryRoot: source,
    dynamic: root,
    palette: { dark, blue: paint },
  });
  const clear = (x, z) =>
    !G.physics.boxes.some(
      (b) =>
        !b.bulletOnly &&
        b.min.y < 2.4 &&
        b.max.y > 0.15 &&
        x + 1.4 > b.min.x &&
        x - 1.4 < b.max.x &&
        z + 2 > b.min.z &&
        z - 1.1 < b.max.z,
    );
  function locate(preferred) {
    for (let r = 0; r <= 18; r += 2)
      for (let n = 0; n < (r ? 16 : 1); n++) {
        const a = (n * Math.PI) / 8,
          x = preferred.x + Math.cos(a) * r,
          z = preferred.z + Math.sin(a) * r;
        if (
          !clear(x, z) ||
          critical.some((p) => Math.hypot(x - p.x, z - p.z) < 5) ||
          stations.some((s) => Math.hypot(x - s.pos.x, z - s.pos.z) < 10)
        )
          continue;
        const pos = new T.Vector3(x, G.physics.groundHeight(x, z, 1.4), z);
        // Keep caches on the ground; a balcony or roof is not a supply bay.
        if (
          Math.abs(pos.y - start.y) > 0.4 ||
          !G.physics.nav.isWalkable(x, z + 1.4)
        )
          continue;
        const approach = pos.clone().add(new T.Vector3(0, 0, 1.4));
        const collider = G.physics.addBox(
          [x - 0.8, pos.y, z - 0.4],
          [x + 0.8, pos.y + 0.9, z + 0.4],
          { surface: "metal", tag: "supply" },
        );
        G.physics.build();
        if (
          [...critical, approach].every(
            (p) => G.physics.nav.findPath(start, p)?.length,
          )
        )
          return { pos, approach };
        G.physics.removeBox(collider);
        G.physics.build();
      }
    throw new Error("Không thể bố trí trạm tiếp tế có đường đi an toàn.");
  }
  const preferences = [
    start.clone().add(new T.Vector3(7, 0, 5)),
    ...G.level.objectives.map((o) => o.pos.clone().add(new T.Vector3(6, 0, 4))),
  ];
  for (const preferred of preferences) {
    const { pos, approach } = locate(preferred),
      { x, y, z } = pos;
    const id = `supply-${stations.length + 1}`,
      name = `Trạm tiếp tế ${String(stations.length + 1).padStart(2, "0")}`;
    const box = (mat, w, h, d, dx, dy, dz) =>
      kit.box(mat, w, h, d, x + dx, y + dy, z + dz, false);
    box(paint, 1.55, 0.7, 0.72, 0, 0.12, 0);
    box(paint, 1.65, 0.12, 0.8, 0, 0.82, 0);
    for (const dx of [-0.62, 0.62]) {
      box(metal, 0.07, 0.8, 0.75, dx, 0.1, 0);
      box(metal, 0.16, 0.12, 0.035, dx, 0.68, 0.405);
    }
    box(dark, 0.35, 0.07, 0.08, 0, 0.57, 0.4);
    box(metal, 0.05, 0.16, 0.05, -0.18, 0.52, 0.4);
    box(metal, 0.05, 0.16, 0.05, 0.18, 0.52, 0.4);
    // A rack with two long guns and spare magazines gives the cache a readable silhouette.
    for (const dx of [-0.48, 0.48]) {
      box(dark, 0.055, 1.4, 0.06, dx, 0.92, -0.25);
      box(dark, 0.14, 0.45, 0.13, dx, 1.1, -0.16);
      box(paint, 0.17, 0.22, 0.16, dx, 0.9, -0.16);
      kit.cyl(metal, 0.025, 0.55, x + dx, y + 1.55, z - 0.16, 12);
      box(dark, 0.06, 0.18, 0.12, dx + 0.1, 1.14, -0.16);
    }
    for (let n = 0; n < 4; n++)
      box(dark, 0.1, 0.16, 0.2, -0.25 + n * 0.16, 0.94, 0.12);
    const signal = new T.MeshStandardMaterial({
      color: 0x9be6b6,
      emissive: 0x51be83,
      emissiveIntensity: 1.2,
      roughness: 0.35,
    });
    box(signal, 0.32, 0.045, 0.04, 0, 0.78, 0.42);
    box(dark, 1.5, 0.34, 0.05, 0, 2.15, -0.22);
    const sign = kit.label(
      "TIẾP TẾ",
      x,
      y + 2.32,
      z - 0.187,
      0.21,
      "z+",
      "#c8f4d9",
    );
    sign.material.emissiveMap = sign.material.map;
    sign.material.emissive.setHex(0xffffff);
    sign.material.emissiveIntensity = 0.75;
    kit.label(
      name.toLocaleUpperCase("vi-VN"),
      x,
      y + 0.4,
      z + 0.367,
      0.1,
      "z+",
      "#dce7d9",
    );
    for (const dx of [-1.1, 1.1]) box(paint, 0.04, 0.012, 2.2, dx, 0.015, 0.45);
    box(paint, 2.2, 0.012, 0.04, 0, 0.015, 1.55);
    stations.push({ id, name, pos, approach, signal });
  }
  const merged = mergeStaticMeshes(source);
  merged.name = "batched-supply-caches";
  root.add(merged);
  root.remove(source);
  source.traverse((o) => o.geometry?.dispose());
  return { root, stations, drawCalls: merged.children.length };
}
