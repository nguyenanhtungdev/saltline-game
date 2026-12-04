import * as T from "three";
import { mergeStaticMeshes } from "../core/math.js";
import { createWorldBuilder } from "./builders/createWorldBuilder.js";
import { ARENA_DRESSING } from "../../../shared/arena.js";

/** A second reusable art pass: service infrastructure, surface detail and supply bays. */
export function addWorldDetails(G) {
  const root = new T.Group(),
    source = new T.Group(),
    lights = new T.Group();
  root.name = "environment-detail-pass";
  G.scene.add(root);
  root.add(lights);
  const polar = G.polar,
    arena = G.definition.id === "arena";
  const palette = {
    dark: G.mats.get("steel_dark", { triplanar: true }),
    blue: G.mats.get(polar ? "paint_white" : "paint_blue", { triplanar: true }),
    glow: new T.MeshStandardMaterial({
      color: 0xffe1ad,
      emissive: 0xffc073,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
    orange: G.mats.get("paint_yellow", { triplanar: true }),
    metal: G.mats.get("steel_galv", { triplanar: true }),
  };
  const kit = createWorldBuilder(G, {
      geometryRoot: source,
      dynamic: lights,
      palette,
    }),
    { add, box, beam, label } = kit;
  const stations = [];
  let props = 0,
    panels = 0;
  function place(name, x, z, yaw = 0, register = true) {
    const p = G.props.build(name, { seed: 8721 + props++ });
    p.position.set(x, 0, z);
    p.rotation.y = yaw;
    source.add(p);
    p.updateMatrixWorld(true);
    if (register)
      for (const c of p.userData.colliders || []) {
        const b = new T.Box3(
          new T.Vector3(...c.min),
          new T.Vector3(...c.max),
        ).applyMatrix4(p.matrixWorld);
        G.physics.addBox(b.min, b.max, { surface: c.surface || "metal" });
      }
    return p;
  }
  function clearAt(x, z, w, d) {
    if (x + w / 2 >= G.definition.physics.coastlineX) return false;
    const nav = G.definition.physics.nav;
    if (
      x - w / 2 < nav.minX + 1 ||
      x + w / 2 > nav.maxX - 1 ||
      z - d / 2 < nav.minZ + 1 ||
      z + d / 2 > nav.maxZ - 1
    )
      return false;
    if (G.level.playerStart.pos.distanceTo(new T.Vector3(x, 0, z)) < 5)
      return false;
    if (
      G.level.objectives?.some(
        (o) => o.pos?.distanceTo(new T.Vector3(x, 0, z)) < 4,
      )
    )
      return false;
    return !G.physics.boxes.some(
      (b) =>
        !b.bulletOnly &&
        b.min.y < 2 &&
        b.max.y > 0.2 &&
        x + w / 2 + 0.4 > b.min.x &&
        x - w / 2 - 0.4 < b.max.x &&
        z + d / 2 + 0.4 > b.min.z &&
        z - d / 2 - 0.4 < b.max.z,
    );
  }
  function station(x, z, index) {
    const w = 3.8,
      d = 2;
    if (!clearAt(x, z, w, d)) return;
    stations.push([x, z]);
    place(index % 2 ? "generator" : "toolbox_cart", x - 0.65, z);
    place("gas_cylinders", x + 1, z - 0.3);
    place("jerry_can", x + 0.9, z + 0.6);
    place("traffic_cone", x - 1.65, z + 0.65);
    for (const dx of [-1.7, 1.7])
      box(palette.orange, 0.045, 0.02, 2.5, x + dx, 0.015, z, false);
    box(palette.orange, 3.4, 0.02, 0.045, x, 0.015, z + 1.2, false);
    box(palette.dark, 0.85, 0.5, 0.04, x + 0.5, 1.75, z - 0.86, false);
    label(index % 2 ? "ĐIỆN / 400V" : "BẢO TRÌ", x + 0.5, 2, z - 0.83, 0.12);
    // Posts occupy real collision bounds; they are not invisible scenery.
    for (const dx of [0.12, 0.88])
      box(palette.metal, 0.04, 1.75, 0.04, x + dx, 0, z - 0.86);
    panels++;
  }
  if (arena) {
    for (const p of ARENA_DRESSING) place(p.prop, p.x, p.z, 0, false);
    // Gantries sit over container banks; no extra walkable obstruction is introduced.
    for (const z of [-15, 15]) {
      for (const x of [-14, 14]) {
        for (const dx of [-5.8, 5.8])
          beam([x + dx, 5.18, z], [x + dx, 6.2, z], 0.07, palette.dark);
        beam([x - 6, 6.2, z], [x + 6, 6.2, z], 0.08, palette.metal);
        for (let n = 0; n < 3; n++)
          beam(
            [x - 6, 5.6 + n * 0.16, z],
            [x + 6, 5.6 + n * 0.16, z],
            0.055,
            n === 1 ? palette.orange : palette.metal,
          );
        label(
          z < 0 ? "BÃI HÀNG / BẮC" : "BÃI HÀNG / NAM",
          x,
          4.25,
          z + (z < 0 ? 1.24 : -1.24),
          0.24,
        );
      }
    }
    for (const side of [-1, 1])
      for (const z of [-6.5, 6.5]) {
        const x = side * 22;
        label("ĐIỆN CAO THẾ", x, 2.1, z + 1.515, 0.14);
        for (const dx of [-1.8, 1.8])
          box(palette.orange, 0.09, 2.5, 0.025, x + dx, 0.1, z + 1.515, false);
        for (const dx of [-1.3, 1.3]) {
          const fan = add(
            new T.TorusGeometry(0.3, 0.025, 6, 20),
            palette.metal,
            x + dx,
            1.25,
            z - 1.52,
          );
          for (let n = 0; n < 5; n++) {
            const fin = box(
              palette.dark,
              0.5,
              0.035,
              0.015,
              x + dx,
              1.23,
              z - 1.53,
              false,
            );
            fin.rotation.z = (n * Math.PI) / 5;
          }
        }
      }
    for (const x of [-30, 30])
      for (const z of [-21.5, 21.5]) {
        // Warning lamps mounted to existing boundary walls, inexpensive emissive lenses.
        box(palette.dark, 0.4, 0.16, 0.25, x, 3, z, false);
        box(palette.glow, 0.25, 0.04, 0.18, x, 2.98, z, false);
      }
    for (const x of [-26, 26])
      for (const z of [-10, 0, 10]) {
        label(
          x < 0 ? "01" : "02",
          x,
          0.025,
          z,
          1.1,
          "y+",
          x < 0 ? "#86b6cb" : "#c79361",
        );
      }
  } else {
    const anchors = polar
      ? [
          [-61, 34],
          [-37, 19],
          [-36, -13],
          [29, -29],
          [29, 18],
          [-8, 29],
          [20, 49],
          [58, 10],
          [-10, -28],
        ]
      : [
          [-34, 19],
          [-33, -20],
          [-10, 23],
          [24, 17],
          [22, -22],
          [-20, -27],
        ];
    anchors.forEach(([x, z], i) => station(x, z, i));
  }
  // Fine facade hardware follows existing collision faces, rather than covering windows.
  const faces = [...G.physics.boxes]
    .filter(
      (b) =>
        b.min.y < 0.2 &&
        b.max.y > 2.4 &&
        b.max.y < 7 &&
        b.max.x - b.min.x > 4 &&
        b.max.z - b.min.z < 3,
    )
    .slice(0, arena ? 16 : 24);
  for (const b of faces) {
    const x = b.min.x + 0.28,
      z = b.max.z + 0.035,
      h = b.max.y;
    beam([x, 0.25, z], [x, h - 0.2, z], 0.025, palette.metal);
    for (let y = 0.6; y < h - 0.2; y += 1.2)
      box(palette.dark, 0.1, 0.05, 0.06, x, y, z, false);
    box(palette.dark, 0.3, 0.37, 0.07, x + 0.22, 0.8, z, false);
    box(palette.orange, 0.12, 0.07, 0.01, x + 0.22, 1.04, z + 0.042, false);
    panels++;
  }
  // Drain slots and service markings are thin surface features, never hidden colliders.
  const lanes = arena ? [-11, 11] : polar ? [-34, 31] : [-28, 26];
  const nav = G.definition.physics.nav;
  for (const x of lanes)
    for (let z = nav.minZ + 5; z < nav.maxZ - 3; z += 8) {
      if (!clearAt(x, z, 0.5, 1.4)) continue;
      box(palette.dark, 0.42, 0.012, 1.2, x, 0.008, z, false);
      for (let n = 0; n < 9; n++)
        box(
          palette.metal,
          0.36,
          0.012,
          0.022,
          x,
          0.022,
          z - 0.5 + n * 0.12,
          false,
        );
      for (const dx of [-0.34, 0.34])
        box(palette.orange, 0.025, 0.012, 1.4, x + dx, 0.015, z, false);
    }
  const merged = mergeStaticMeshes(source);
  merged.name = "batched-service-infrastructure";
  root.add(merged);
  source.traverse((o) => o.geometry?.dispose());
  return {
    root,
    stations,
    stats: { props, panels, drawCalls: merged.children.length },
  };
}
