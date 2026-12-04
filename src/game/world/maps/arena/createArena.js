import { Group, Mesh, BoxGeometry, PlaneGeometry, Vector3 } from "three";
import { ARENA_BOXES, TEAM_SPAWNS } from "../../../../../shared/arena.js";
import {
  createLevelBuilder,
  countMeshes,
} from "../../builders/industrialLevelBuilder.js";
import {
  mergeStaticMeshes,
  createBeveledBoxGeometry,
} from "../../../core/math.js";
export async function createArenaLevel(G) {
  const root = new Group();
  root.name = "crosswind-5v5-arena";
  G.scene.add(root);
  const builder = createLevelBuilder(G),
    geometry = new Group();
  root.add(geometry);
  const apron = new Mesh(
    new BoxGeometry(68, 0.1, 48),
    G.mats.get("concrete", { triplanar: true }),
  );
  apron.position.y = -0.045;
  apron.receiveShadow = true;
  geometry.add(apron);
  const materials = {
    wall: G.mats.get("concrete", { triplanar: true }),
    cover: G.mats.get("concrete", { triplanar: true }),
    barrier: G.mats.get("concrete", { triplanar: true }),
    utility: G.mats.get("gunmetal", { triplanar: true }),
    crate: G.mats.get("wood_pallet", { triplanar: true }),
  };
  for (const b of ARENA_BOXES) {
    const size = b.max.map((v, i) => v - b.min[i]),
      center = b.min.map((v, i) => (v + b.max[i]) / 2);
    G.physics.addBox(b.min, b.max, {
      surface: b.kind === "container" ? "metal" : "concrete",
    });
    if (b.kind === "container") {
      const prop = G.props.build("container40");
      prop.position.set(center[0], b.min[1], center[2]);
      geometry.add(prop);
    } else if (b.kind === "barrier") {
      const prop = G.props.build("jersey_barrier");
      prop.scale.set(size[0] / 3, size[1] / 0.81, size[2] / 0.6);
      prop.position.set(center[0], b.min[1], center[2]);
      geometry.add(prop);
    } else if (b.kind !== "dressing") {
      const mesh = new Mesh(
        createBeveledBoxGeometry(...size, 0.035),
        materials[b.kind] || materials.cover,
      );
      mesh.position.fromArray(center);
      mesh.castShadow = mesh.receiveShadow = true;
      geometry.add(mesh);
      if (b.kind === "utility")
        for (let n = 0; n < 8; n++) {
          const vent = new Mesh(
            new BoxGeometry(2.4, 0.045, 0.06),
            G.mats.get("anodized_black"),
          );
          vent.position.set(center[0], 0.6 + n * 0.15, b.max[2] + 0.025);
          geometry.add(vent);
        }
    }
  }
  for (const team of ["blue", "orange"]) {
    const x = team === "blue" ? -33.7 : 33.7,
      color = team === "blue" ? 0x55baff : 0xffa45e;
    const label = G.mats.label(
      team === "blue" ? "ĐỘI XANH / 01" : "ĐỘI CAM / 02",
      {
        color: team === "blue" ? "#8fd2ff" : "#ffb477",
        font: "stencil",
        distress: 0.12,
      },
    );
    const panel = new Mesh(
      new BoxGeometry(0.1, 1.1, 8),
      G.mats.get(team === "blue" ? "paint_blue" : "paint_red"),
    );
    panel.position.set(x, 1, 0);
    geometry.add(panel);
    const plate = new Mesh(new PlaneGeometry(4, 0.55), label.material);
    plate.rotation.y = team === "blue" ? Math.PI / 2 : -Math.PI / 2;
    plate.position.set(x + (team === "blue" ? 0.07 : -0.07), 1.2, 0);
    geometry.add(plate);
  }
  root.add(mergeStaticMeshes(geometry));
  root.remove(geometry);
  // Merged geometry owns its copies; release source buffers without disposing shared materials.
  geometry.traverse((o) => o.geometry?.dispose());
  root.add(builder.staticRoot, builder.dynRoot);
  return {
    root,
    playerStart: {
      pos: new Vector3(...TEAM_SPAWNS.blue[2].pos),
      yaw: -Math.PI / 2,
    },
    enemySpawns: [],
    objectives: [],
    interiorBoxes: [],
    skylights: [],
    roofs: [],
    cinematicPath: [],
    groundSurfaceAt: () => "concrete",
    stats: { meshes: countMeshes(root), theme: "harbour", siteSize: [68, 48] },
    update(dt) {
      for (const fn of builder.updaters) fn(dt);
    },
  };
}
