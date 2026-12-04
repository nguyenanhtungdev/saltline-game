import { createPolarPalette } from "../../materials/createPolarPalette.js";
import { createWorldBuilder } from "../../builders/createWorldBuilder.js";
import { createPrefabLibrary } from "../../prefabs/index.js";
// Imported from the user-provided Saltline game; public systems have descriptive names.
import * as THREE from "three";
import { SKY, SUN } from "../../../core/config.js";
import { createRandom } from "../../../core/random.js";
import {
  countMeshes,
  createLabelAtlas,
  createLevelBuilder,
  hasNoMergeAncestor,
} from "../../builders/industrialLevelBuilder.js";
import { mergeStaticMeshes } from "../../../core/math.js";
import { buildPolarExpansion } from "./districts.js";

// Frostline: a separate polar research station. All visuals are procedural.
const POLAR_SITE = {
  minX: -72,
  maxX: 62,
  minZ: -60,
  maxZ: 56,
};
function configurePolarWorld(G) {
  G.polar = !["berth4", "breakwater"].includes(G.params.map);
  if (!G.polar) return;
  // Low raking sun, cool skylight: retain Saltline's detailed cloud/sky shader.
  // Linear light colours are deliberately different from the sRGB paint colours.
  SUN.dir.set(-0.68, 0.29, 0.67).normalize();
  SUN.color.setRGB(1, 0.79, 0.59);
  SUN.intensity = 7.6;
  SKY.zenith.setRGB(0.045, 0.085, 0.15);
  SKY.horizon.setRGB(0.72, 0.46, 0.28);
  SKY.horizonAway.setRGB(0.17, 0.25, 0.38);
  SKY.fog.setRGB(0.34, 0.43, 0.55);
  G.dom.root.classList.add("polar-theme");
}
async function createPolarLevel(G) {
  const T = THREE,
    root = new T.Group(),
    geometryRoot = new T.Group(),
    dynamic = new T.Group();
  root.name = "frostline-research-station";
  root.add(geometryRoot, dynamic);
  G.scene.add(root);
  const palette = createPolarPalette(G);
  const {
    white,
    dark,
    orange,
    blue,
    snow,
    ice,
    glow,
    warmGlow,
    glass,
    ribMat,
  } = palette;
  const t = createLevelBuilder(G),
    rng = createRandom(4107),
    interiors = [],
    updaters = [];
  const { add, box, cyl, beam, label, lamp } = createWorldBuilder(G, {
    geometryRoot,
    dynamic,
    palette,
  });
  const kit = {
    ...palette,
    T,
    t,
    root,
    geometryRoot,
    dynamic,
    add,
    box,
    cyl,
    beam,
    label,
    lamp,
    rock,
    equipment,
    interiors,
    updaters,
    rng,
  };
  const prefabs = createPrefabLibrary(G, kit);
  const lab = (options) => prefabs.create("research-module", options);
  function rock(x, z, w, h, d, collide = true, detail = 3) {
    return prefabs.create("outcrop", {
      x,
      z,
      w,
      h,
      d,
      collide,
      detail,
    });
  }
  // Ice outcrops, rather than dock fencing, enclose the playable station.
  for (let z = -60; z < 57; z += 8) {
    rock(-74, z, 9, 2 + rng() * 3, 9, true, 2);
    rock(64, z, 8, 2 + rng() * 3, 9, true, 2);
  }
  for (let x = -69; x < 63; x += 9) {
    rock(x, -62, 10, 2 + rng() * 3, 7, true, 2);
    rock(x, 58, 10, 1.7 + rng() * 2.5, 7, true, 2);
  }
  G.physics.addBox([-76, 0, -64], [-72, 20, 60], {
    playerOnly: true,
  });
  G.physics.addBox([62, 0, -64], [66, 20, 60], {
    playerOnly: true,
  });
  G.physics.addBox([-76, 0, -64], [66, 20, -60], {
    playerOnly: true,
  });
  G.physics.addBox([-76, 0, 56], [66, 20, 60], {
    playerOnly: true,
  });

  // Buildings use custom insulated walls, inset windows, airlocks and snowy roofs.

  lab({
    x0: -29,
    x1: -13,
    z0: -23,
    z1: -10,
    h: 5.2,
    name: "01 / PHÒNG THÍ NGHIỆM BĂNG",
    accent: orange,
  });
  lab({
    x0: -8,
    x1: 9,
    z0: -2,
    z1: 10,
    h: 4.5,
    name: "02 / ĐIỀU KHIỂN",
    accent: blue,
    through: true,
  });
  // Utility shed and a cable trench provide cover on the west approach.
  box(blue, 8, 3.3, 6, -28, 0, 3);
  box(snow, 8.5, 0.2, 6.5, -28, 3.3, 3, false);
  for (const z of [1.5, 4.5]) box(dark, 0.06, 2.2, 1.5, -23.95, 0.3, z, false);
  label("TRẠM ĐIỆN / P3", -28, 2, 6.04, 0.35);
  for (const x of [-30, -27, -24]) {
    cyl(dark, 0.18, 0.8, x, 3.5, 2, 10);
    cyl(snow, 0.25, 0.09, x, 4.3, 2, 10);
  }
  for (const z of [-9, -7.2]) beam([-28, 0.1, z], [-10, 0.1, z], 0.08, dark);

  // Observatory: a geodesic cap with ribbed seams and a viewing slit.
  cyl(white, 5.2, 0.6, 18, 0, -5, 24);
  const slit = Math.PI / 2;
  add(
    new T.SphereGeometry(
      5.2,
      48,
      24,
      slit + 0.085,
      Math.PI * 2 - 0.17,
      0,
      Math.PI / 2,
    ),
    white,
    18,
    0.6,
    -5,
  );
  add(
    new T.SphereGeometry(5.16, 8, 24, slit - 0.085, 0.17, 0, Math.PI / 2),
    dark,
    18,
    0.6,
    -5,
  );
  for (let n = 0; n < 12; n++) {
    const phi = (n * Math.PI) / 6,
      points = [];
    for (let k = 0; k <= 24; k++) {
      const theta = ((k / 24) * Math.PI) / 2;
      points.push(
        new T.Vector3(
          -5.22 * Math.cos(phi) * Math.sin(theta),
          5.22 * Math.cos(theta),
          5.22 * Math.sin(phi) * Math.sin(theta),
        ),
      );
    }
    add(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, 0.025, 5, false),
      ribMat,
      18,
      0.6,
      -5,
    );
  }
  for (const theta of [0.52, 1.04, 1.55]) {
    const ring = add(
      new T.TorusGeometry(5.22 * Math.sin(theta), 0.026, 5, 72),
      ribMat,
      18,
      0.6 + 5.22 * Math.cos(theta),
      -5,
    );
    ring.rotation.x = Math.PI / 2;
  }
  G.physics.addBox([12.8, 0, -10.2], [23.2, 4.9, 0.2], {
    surface: "metal",
  });
  label("ĐÀI QUAN SÁT", 18, 1.2, 0.23, 0.33);

  // Communications array: lattice tower, parabolic dish, orange beacons.
  const tx = 43,
    tz = -43;
  for (const x of [-1.2, 1.2])
    for (const z of [-1.2, 1.2]) {
      box(dark, 0.6, 0.35, 0.6, tx + x, 0, tz + z);
      beam(
        [tx + x, 0.3, tz + z],
        [tx + x * 0.45, 7.5, tz + z * 0.45],
        0.11,
        orange,
      );
    }
  for (let y = 0.8; y < 7; y += 1.25)
    for (const side of [-1, 1]) {
      const spread = 1.2 - y * 0.095;
      beam(
        [tx - spread, y, tz + side * spread],
        [tx + spread * 0.87, y + 1.1, tz + side * spread * 0.87],
        0.038,
        white,
      );
      beam(
        [tx + side * spread, y, tz - spread],
        [tx + side * spread * 0.87, y + 1.1, tz + spread * 0.87],
        0.038,
        white,
      );
    }
  const dish = new T.Group();
  dish.position.set(tx, 8.7, tz);
  dish.rotation.x = 1.05;
  dish.rotation.z = -0.2;
  dynamic.add(dish);
  const profile = [];
  for (let n = 0; n <= 20; n++) {
    const r = (n / 20) * 4.4;
    profile.push(new T.Vector2(r, r * r * 0.085));
  }
  const dishMat = white.clone();
  dishMat.side = T.DoubleSide;
  add(new T.LatheGeometry(profile, 48), dishMat, 0, 0, 0, dish);
  const ring = add(
    new T.TorusGeometry(4.4, 0.055, 8, 48),
    dark,
    0,
    1.65,
    0,
    dish,
  );
  ring.rotation.x = Math.PI / 2;
  for (let n = 0; n < 3; n++) {
    const a = (n * Math.PI * 2) / 3;
    const arm = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 4.8, 8), dark);
    const aPos = new T.Vector3(Math.cos(a) * 4.2, 1.5, Math.sin(a) * 4.2),
      bPos = new T.Vector3(0, 3.8, 0);
    arm.position.copy(aPos).add(bPos).multiplyScalar(0.5);
    const direction = bPos.clone().sub(aPos);
    arm.scale.y = direction.length() / 4.8;
    arm.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      direction.normalize(),
    );
    dish.add(arm);
  }
  add(new T.SphereGeometry(0.22, 10, 8), orange, 0, 3.8, 0, dish);
  const beacon = add(
    new T.SphereGeometry(0.14, 10, 8),
    warmGlow,
    tx,
    7.8,
    tz,
    dynamic,
  );
  updaters.push((dt) => {
    beacon.material = Math.sin(G.time.t * 4) > 0 ? warmGlow : orange;
  });
  G.physics.addBox([tx - 1.5, 0, tz - 1.5], [tx + 1.5, 7.5, tz + 1.5], {
    surface: "metal",
  });

  // Cargo is scientific equipment in insulated cases, not shipping containers.
  function equipment(x, z, w = 1.8, h = 1.05, mat = blue) {
    return prefabs.create("insulated-case", {
      x,
      z,
      w,
      h,
      mat,
    });
  }
  for (const args of [
    [-18, 15, 2.3, 1.1],
    [-16, 13.5, 1.5, 0.8],
    [-11, 18, 2.4, 1.2],
    [11, 15, 2.2, 1],
    [14, 18, 1.8, 0.9],
    [-10, -14, 1.6, 0.95],
    [9, -16, 2.6, 1.2],
    [23, -15, 1.6, 1],
    [-31, -5, 1.8, 1.1],
  ])
    equipment(...args);
  // Tracked field vehicle: separate belt shoes, road wheels, glazed cab and cargo rack.
  // Dimensions follow a compact expedition snowcat, rather than an oversized crate.
  prefabs.create("snowcat", {
    x: -25,
    z: 12,
  });
  for (const args of [
    [-18, 6, 3.8, 1.5, 2.8],
    [-11, 2, 2.5, 1.8, 3.2],
    [4, 18, 3, 1.4, 2.2],
    [12, -23, 3.5, 1.7, 3],
    [-3, -15, 4, 1.2, 2.5],
    [26, 7, 2.4, 1.6, 3.1],
  ])
    rock(...args);
  for (const [x, z] of [
    [-32, 14],
    [-12, 13],
    [-10, -7],
    [10, 12],
    [25, -12],
    [-16, -25],
  ])
    lamp(x, z);
  // Expedition poles and a striped windsock establish scale and arctic identity.
  for (const [x, z] of [
    [-31, 20],
    [-23, 16],
    [-14, 20],
    [12, 20],
    [26, 14],
    [-11, -12],
    [12, -16],
  ]) {
    cyl(orange, 0.045, 2.3, x, 0, z, 8);
    cyl(white, 0.05, 0.55, x, 0.7, z, 8);
    const flag = add(
      new T.PlaneGeometry(0.6, 0.38, 5, 2),
      orange,
      x + 0.3,
      2.05,
      z,
      dynamic,
    );
    flag.name = "polar-expedition-flag";
    flag.material = orange.clone();
    flag.material.side = T.DoubleSide;
    const positions = flag.geometry.attributes.position;
    const base = Float32Array.from(positions.array);
    updaters.push(() => {
      for (let n = 0; n < positions.count; n++)
        positions.setZ(
          n,
          Math.sin(G.time.t * 3 + base[n * 3] * 5) * 0.09 * (base[n * 3] + 0.3),
        );
      positions.needsUpdate = true;
    });
  }
  cyl(dark, 0.06, 6, -33, 0, 23, 8);
  beam([-33, 5.7, 23], [-31, 5.7, 23], 0.025, white);
  const windsock = add(
    new T.CylinderGeometry(0.22, 0.12, 1.8, 12, 1, true),
    orange,
    -30.2,
    5.5,
    23,
  );
  windsock.rotation.z = Math.PI / 2 - 0.15;

  // Helipad and a procedural rescue helicopter replace the boat extraction.
  const ex = 23,
    ez = 43;
  prefabs.create("rescue-helipad", {
    x: ex,
    z: ez,
  });
  const expansion = buildPolarExpansion(G, {
    ...kit,
    lab,
    prefabs,
  });
  const specs = [
    {
      id: "relay_a",
      label: "Trạm A — Trạm điện",
      zone: "power",
      pos: new T.Vector3(-54, 0, -39),
    },
    {
      id: "relay_b",
      label: "Trạm B — Phòng điều khiển",
      zone: "control",
      pos: new T.Vector3(2, 0, 4),
    },
    {
      id: "relay_c",
      label: "Trạm C — Liên lạc vệ tinh",
      zone: "array",
      pos: new T.Vector3(45, 0, -50),
    },
  ];
  for (let n = 0; n < specs.length; n++) {
    const spec = specs[n];
    spec.object = t.place(
      "relay_node",
      spec.pos.x,
      spec.pos.z,
      0,
      {
        seed: 300 + n,
      },
      0,
      {
        dynamic: true,
      },
    );
    label("0" + (n + 1) + " / LIÊN LẠC", spec.pos.x, 2.9, spec.pos.z, 0.29);
  }
  t.staticRoot.updateMatrixWorld(true);
  const animated = [];
  t.staticRoot.traverse((o) => {
    if (o.userData?.noMerge && !hasNoMergeAncestor(o.parent, t.staticRoot))
      animated.push(o);
  });
  for (const object of animated) t.dynRoot.attach(object);
  geometryRoot.add(t.staticRoot);
  dynamic.add(t.dynRoot);
  const labels = createLabelAtlas(geometryRoot);
  const merged = mergeStaticMeshes(geometryRoot);
  root.remove(geometryRoot);
  root.add(merged);
  G.physics.build();
  function safe(x, z) {
    const nav = G.physics.nav;
    if (nav.isWalkable(x, z)) return new T.Vector3(x, 0, z);
    for (let r = 0.5; r <= 4; r += 0.5)
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const px = x + Math.cos(a) * r,
          pz = z + Math.sin(a) * r;
        if (nav.isWalkable(px, pz)) return new T.Vector3(px, 0, pz);
      }
    throw Error("Blocked polar position: " + x + "," + z);
  }
  const ground = [
    [-32, 10],
    [-18, 19],
    [-12, 23],
    [-14, 5],
    [-10, -6],
    [-23, -7],
    [-24, -19],
    [-9, -24],
    [1, -8],
    [7, 14],
    [11, -16],
    [25, -24],
    [26, 2],
    [26, 12],
    [-64, 30],
    [-44, 31],
    [-38, 3],
    [-60, -26],
    [-53, -39],
    [-36, -49],
    [-18, -30],
    [5, -30],
    [26, -48],
    [47, -52],
    [53, -27],
    [41, -20],
    [54, 8],
    [43, 39],
    [10, 42],
    [-18, 47],
  ];
  const air = [
    [-26, 9, -18],
    [-15, 10, 6],
    [2, 11, 18],
    [3, 10, -16],
    [19, 12, -18],
    [25, 10, 8],
    [-54, 12, 31],
    [-46, 13, -30],
    [24, 15, -43],
    [48, 14, 4],
    [20, 12, 39],
  ];
  const cover = [
    [-19, 14],
    [-16, 12],
    [-11, 17],
    [10, 14],
    [14, 17],
    [-10, -13],
    [9, -15],
    [-17, 7],
    [12, -23],
    ...expansion.cover,
  ];
  G.render.tune.volSigma = 0.0032;
  G.render.tune.volInteriorDust = 0.7;
  G.render.tune.volSunScale = 0.7;
  G.render.tune.key = 0.13;
  G.render.tune.flare = 0.08;
  G.render.tune.grain = 0.012;
  G.render.exposure = 1;
  G.scene.environmentIntensity = 1.2;
  const ambient = new T.HemisphereLight(0xb3c7df, 0x77716b, 0.2);
  root.add(ambient);
  let triangles = 0;
  merged.traverse((o) => {
    if (o.isMesh)
      triangles +=
        (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
  });
  return {
    id: "polar",
    root,
    mission: {
      tag: "P3",
      name: "Tiền Đồn Băng Giá",
      unit: "Đội cứu hộ Bắc Cực",
      location: "Trạm nghiên cứu Bắc Cực · Khu số 3 · 07:15",
      premise:
        "Băng qua căn cứ Bắc Cực. Ngắt liên lạc tại trạm điện, phòng điều khiển và trạm vệ tinh. Rút lui ở bãi đáp phía nam.",
      intro:
        "Sở chỉ huy gọi đặc nhiệm. Tiến vào từ khu hậu cần. Ngắt các trạm liên lạc ở trạm điện, phòng điều khiển và trạm vệ tinh. Trực thăng chờ ở bãi đáp phía nam.",
      all: "Đã ngắt cả ba trạm. Đến trực thăng ở bãi đáp phía đông nam để rút lui.",
      extractionLabel: "Trực thăng",
      extractionObjective: "Đến trực thăng cứu hộ",
      extractionHint: "Hãy ngắt cả ba trạm liên lạc trước khi lên trực thăng.",
      done: "Đặc nhiệm đã lên trực thăng. Tiền đồn đã an toàn. Trở về căn cứ.",
      result: "Đã kiểm soát tiền đồn",
    },
    playerStart: {
      pos: new T.Vector3(-64, 0, 46),
      yaw: -0.45,
    },
    objectives: specs,
    extraction: {
      pos: new T.Vector3(ex, 0, ez),
      radius: 3.1,
    },
    enemySpawns: [
      ...ground.map(([x, z]) => ({
        type: "ground",
        zone: "station",
        pos: safe(x, z),
      })),
      ...air.map(([x, y, z]) => ({
        type: "air",
        zone: "station",
        pos: new T.Vector3(x, y, z),
      })),
    ],
    coverPoints: cover.map(([x, z]) => safe(x, z)),
    interiorBoxes: interiors,
    skylights: [],
    shedLights: [],
    zones: [
      {
        name: "research",
        min: [-32, -26],
        max: [26, 14],
      },
      {
        name: "logistics",
        min: [-68, 3],
        max: [-38, 41],
      },
      {
        name: "power",
        min: [-67, -52],
        max: [-35, -28],
      },
      {
        name: "habitation",
        min: [-33, -53],
        max: [17, -33],
      },
      {
        name: "field",
        min: [35, -23],
        max: [59, 9],
      },
      {
        name: "array",
        min: [31, -56],
        max: [58, -31],
      },
      {
        name: "helipad",
        min: [12, 15],
        max: [58, 53],
      },
    ],
    cinematicPath: [
      {
        pos: [-66, 8, 43],
        look: [-52, 3, 14],
      },
      {
        pos: [-36, 13, 35],
        look: [-5, 3, 0],
      },
      {
        pos: [-37, 12, 4],
        look: [-54, 3, 12],
      },
      {
        pos: [-37, 13, -27],
        look: [-54, 3, -39],
      },
      {
        pos: [-10, 14, -29],
        look: [-9, 3, -42],
      },
      {
        pos: [27, 15, -28],
        look: [43, 8, -43],
      },
      {
        pos: [31, 15, 8],
        look: [47, 5, -8],
      },
      {
        pos: [11, 12, 35],
        look: [30, 3, 41],
      },
    ],
    exploration: expansion.waypoints,
    stats: {
      buildings: 8,
      districts: 7,
      containers: 0,
      props: t.placed.length,
      siteSize: [134, 116],
      area: 15544,
      tris: Math.round(triangles),
      meshes: countMeshes(root),
      theme: "polar",
    },
    groundSurfaceAt: () => "concrete",
    update(dt) {
      labels.update(dt);
      for (const update of t.updaters) update(dt);
      for (const update of updaters) update(dt);
    },
  };
}

// Snow uses the original rain system's instanced-quad, world-wrap and roof-mask
// approach, with slow fluttering flakes instead of fast rain streaks.

export { POLAR_SITE, configurePolarWorld, createPolarLevel };
