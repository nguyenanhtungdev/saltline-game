// Imported from the user-provided Saltline game; public systems have descriptive names.
import { BoxGeometry, Group, PointLight, TorusGeometry, Vector3 } from "three";
import { mergeStaticMeshes } from "../../../core/math.js";
import {
  Lr,
  Sf,
  countMeshes,
  createLabelAtlas,
  createLevelBuilder,
  hasNoMergeAncestor,
} from "../../builders/industrialLevelBuilder.js";
// Imported from the user-provided Saltline game; public systems have descriptive names.
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
} from "three";
import { createRandom } from "../../../core/random.js";

// The apron shader reads red as yellow paint, green as white paint and blue
// as rubber/oil. Give this berth its own lane markings instead of the B4 layout.
function createBreakwaterMarkings(size, anisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  c.fillStyle = "#000";
  c.fillRect(0, 0, size, size);
  c.setTransform(
    size / 70,
    0,
    0,
    size / 60,
    (40 * size) / 70,
    (30 * size) / 60,
  );
  c.globalCompositeOperation = "lighter";
  function line(x0, z0, x1, z1, color = "#f00", dash = []) {
    c.strokeStyle = color;
    c.lineWidth = 0.13;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(x0, z0);
    c.lineTo(x1, z1);
    c.stroke();
    c.setLineDash([]);
  }
  function text(label, x, z, height = 1, angle = 0, color = "#0f0") {
    c.save();
    c.translate(x, z);
    c.rotate(angle);
    c.font = `900 ${height}px "Big Shoulders Display", Impact, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(label, 0, 0);
    c.restore();
  }
  for (const x of [17.3, 27.6]) line(x, -27.5, x, 26);
  line(22.5, -26, 22.5, 16, "#0f0", [2.5, 3]);
  text("BẾN SỐ 7", 23, 9, 1.7);
  text("BẾN NHIÊN LIỆU", 23, -22.2, 1.25, Math.PI);
  text("ĐI CHẬM", -8, 17.8, 1.2);
  text("BÃI HÀNG 07", 2.5, 21, 0.85);
  for (const x of [-18.7, -9.1, 2.3, 13.7])
    line(x, -7.8, x, 19.5, "#f00", [1.2, 1.5]);
  for (let z = 16.5; z < 22; z += 0.85) {
    c.fillStyle = "#0f0";
    c.fillRect(-32, z, 4.7, 0.38);
  }
  line(-35.5, 15.9, -26.7, 15.9, "#0f0");
  line(-35.5, 22.4, -26.7, 22.4, "#0f0");
  line(-31, -10, -23.5, -10);
  line(-31, -7.5, -23.5, -7.5);
  for (let x = -31; x < -25; x += 0.9) line(x, -10, x + 2, -7.5);
  text("KHÔNG ĐỂ VẬT CẢN", -27.3, -6.6, 0.65, 0, "#f00");
  for (let x = -16; x < 14; x += 1.25) line(x, -15.8, x + 0.9, -14.4);
  line(-16, -15.8, 15, -15.8);
  line(-16, -14.4, 15, -14.4);
  text("CẤM HÚT THUỐC", -2, -13.6, 0.8, 0, "#f00");
  const rng = createRandom(707);
  for (let n = 0; n < 40; n++) {
    const x = 18 + rng() * 8,
      z = -26 + rng() * 50;
    line(x, z, x + (rng() - 0.5) * 2, z + 2 + rng() * 4, "rgba(0,0,255,.28)");
  }
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = NoColorSpace;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

// Frostline: a separate polar research station. All visuals are procedural.

export { createBreakwaterMarkings };
// Saltline: Breakwater expansion. Injected inside the original game's closure.
// Reuses its geometry, material, collider, navigation, audio and combat systems.

// Saltline: Breakwater expansion. Injected inside the original game's closure.
// Reuses its geometry, material, collider, navigation, audio and combat systems.
async function createBreakwaterLevel(G) {
  const t = createLevelBuilder(G);
  const root = new Group();
  root.name = "level-breakwater";
  G.scene.add(root);
  const halfPi = Math.PI / 2;
  const place = (name, x, z, yaw = 0, opts = {}, y = 0) =>
    t.place(
      name,
      x,
      z,
      yaw,
      {
        seed: 700 + t.placed.length,
        ...opts,
      },
      y,
    );
  const block = (mat, w, h, d, x, y, z, collision = true) => {
    const mesh = t.box(mat, w, h, d, x, y + h / 2, z, {
      bevel: Math.min(0.025, w / 8, h / 8, d / 8),
    });
    if (collision)
      t.col(
        x - w / 2,
        y,
        z - d / 2,
        x + w / 2,
        y + h,
        z + d / 2,
        mat.startsWith("concrete") ? "concrete" : "metal",
      );
    return mesh;
  };
  const sign = (text, x, y, z, facing = "z+", height = 0.35, color = "white") =>
    t.label(text, height, x, y, z, facing, {
      color,
      font: "stencil",
      distress: 0.32,
    });

  // Fence encloses the playable apron; the water stays on the engine's east edge.
  function fence(x0, z0, x1, z1) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.ceil(length / 3);
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let n = 0; n < count; n++) {
      const f = (n + 0.5) / count;
      const mesh = t.place(
        "fence_panel",
        x0 + (x1 - x0) * f,
        z0 + (z1 - z0) * f,
        alongX ? 0 : halfPi,
        {
          seed: 900 + n,
          posts: "left",
        },
        0,
        {
          noCol: true,
        },
      );
      mesh.scale.x = length / count / 3;
    }
    t.col(
      Math.min(x0, x1) - 0.12,
      0,
      Math.min(z0, z1) - 0.12,
      Math.max(x0, x1) + 0.12,
      2.4,
      Math.max(z0, z1) + 0.12,
      "metal",
    );
    t.col(
      Math.min(x0, x1) - 0.2,
      0,
      Math.min(z0, z1) - 0.2,
      Math.max(x0, x1) + 0.2,
      9,
      Math.max(z0, z1) + 0.2,
      "metal",
      {
        playerOnly: true,
      },
    );
  }
  fence(-38, -29, 29.8, -29);
  fence(-38, 27.8, 29.8, 27.8);
  fence(-38, -29, -38, 27.8);

  // Insertion checkpoint: a short protected approach into the new container lanes.
  place("guard_booth", -34.5, 24.7, Math.PI);
  place("gate_arm", -30, 19, halfPi);
  for (const z of [15.8, 22.2]) {
    block("paint_yellow", 0.32, 4.7, 0.32, -30, 0, z);
    block("hazard_stripes", 0.36, 1.1, 0.36, -30, 0, z, false);
    place("bollard_post", -31.4, z);
  }
  block("steel_dark", 0.4, 0.65, 7, -30, 4.65, 19, false);
  sign("B7 / ĐÊ CHẮN SÓNG", -30.23, 4.96, 19, "x-", 0.32, "yellow");
  place("jersey_barrier", -34, 15.3);
  place("pallet_stack", -35.5, 12.8, 0.1);
  place("traffic_cone", -31.2, 21.4);
  place("traffic_cone", -28.7, 16.8);

  // Cargo runs north/south here, unlike the east/west rows of Berth 4.
  const stacks = [
    [
      -23,
      14,
      0,
      [
        [20, "teal"],
        [20, "grey"],
      ],
    ],
    [
      -23,
      2,
      0,
      [
        [20, "orange"],
        [20, "blue"],
        [20, "grey"],
      ],
    ],
    [
      -14,
      14,
      halfPi,
      [
        [20, "red"],
        [20, "white"],
        [20, "teal"],
      ],
    ],
    [
      -14,
      -1,
      halfPi,
      [
        [40, "blue"],
        [40, "orange"],
      ],
    ],
    [
      -3,
      12,
      halfPi,
      [
        [40, "teal"],
        [40, "red"],
        [40, "white"],
      ],
    ],
    [
      -3,
      -4,
      halfPi,
      [
        [
          20,
          "yellow",
          {
            doors: 0.55,
          },
        ],
      ],
    ],
    [
      8,
      14,
      halfPi,
      [
        [40, "orange"],
        ["hc", "grey"],
      ],
    ],
    [
      8,
      -1,
      halfPi,
      [
        [40, "green"],
        [40, "white"],
        [20, "blue"],
      ],
    ],
    [
      -33,
      5,
      halfPi,
      [
        [20, "grey"],
        [20, "red"],
      ],
    ],
    [
      18.3,
      24.5,
      0,
      [
        [20, "blue"],
        [20, "teal"],
      ],
    ],
  ];
  for (const [x, z, yaw, layers] of stacks) t.stack(x, z, layers, yaw, 0);

  // A reachable overlook on the rear cargo row, with stairs and a bridging catwalk.
  t.stack(-6, 23.1, [[20, "yellow"]], 0, 0);
  t.stack(3, 23.1, [[20, "blue"]], 0, 0);
  t.stairs(-10.5, 23.1, 0, 0, {
    seed: 177,
  });
  t.catwalk(-1.5, 23.1, 0, 2.54, {
    seed: 178,
  });
  for (const x of [-2.8, -0.2])
    for (const z of [22.55, 23.65])
      t.rod("steel_galv", [x, 0, z], [x, 2.54, z], 0.035);
  place("sandbags", 3.2, 22.65, 0, {}, 2.59);
  place("crate_wood", -5, 23.3, 0.1, {}, 2.59);

  // Maintenance house, with a broad south door and a second east-side exit.
  const shed = {
    min: new Vector3(-35, 0, -26),
    max: new Vector3(-21, 6.3, -11),
  };
  block("floor_epoxy", 14, 0.06, 15, -28, -0.02, -18.5);
  block("corrugated_roof", 0.18, 5.5, 15, -35, 0, -18.5);
  block("corrugated_roof", 14, 5.5, 0.18, -28, 0, -26);
  for (const [x, width] of [
    [-32.5, 5],
    [-22.5, 3],
  ])
    block("corrugated_roof", width, 5.5, 0.18, x, 0, -11);
  block("corrugated_roof", 6, 1.3, 0.2, -27, 4.2, -11);
  block("corrugated_roof", 0.18, 5.5, 5, -21, 0, -23.5);
  block("corrugated_roof", 0.18, 5.5, 5, -21, 0, -13.5);
  block("corrugated_roof", 0.2, 1.3, 5, -21, 4.2, -18.5);
  // Two roof strips leave an actual skylight, which is also passed to rain masking.
  block("corrugated_roof", 5.8, 0.16, 15.5, -32.2, 5.5, -18.5);
  block("corrugated_roof", 5.8, 0.16, 15.5, -23.8, 5.5, -18.5);
  for (const z of [-25.7, -18.5, -11.3]) {
    t.ibeam("steel_galv", "x", 14, -28, 5.45, z, {
      depth: 0.3,
      width: 0.16,
    });
    for (const x of [-34.7, -21.3])
      block("steel_galv", 0.18, 5.5, 0.18, x, 0, z);
  }
  block("paint_teal", 9.4, 0.75, 0.08, -28, 4.35, -10.85, false);
  sign("B7 / XƯỞNG BẢO TRÌ", -28, 4.7, -10.8, "z+", 0.43);
  sign("KHÔNG ĐỂ VẬT CẢN", -27, 0.07, -9.3, "y+", 0.32, "yellow");
  place("shelf_rack", -33.2, -23.2);
  place("shelf_rack", -23.2, -24.2);
  place("toolbox_cart", -33.2, -15.1, halfPi);
  place("generator", -23.2, -13.1);
  place("gas_cylinders", -34, -19.5);
  place("crate_wood", -31.8, -23, 0.15);
  place("traffic_cone", -30.5, -10.1);
  place("traffic_cone", -23.7, -10.1);
  t.decal("oil_stain", 2.3, -31.8, 0.045, -16.5, "y+");
  const lamps = [];
  for (const z of [-22, -15]) {
    block("steel_dark", 1.5, 0.12, 0.22, -28, 5.25, z, false);
    const light = new PointLight(0xffdca5, 22, 10, 2);
    light.position.set(-28, 4.9, z);
    root.add(light);
    lamps.push(light);
    t.add(new BoxGeometry(1.3, 0.025, 0.14), G.mats.emissive(0xffdca5, 2), {
      p: [-28, 5.23, z],
      parent: t.dynRoot,
    });
  }

  // Three fuel silos: different silhouettes, ribs, hatches, pipework and bund walls.
  for (const [index, x] of [-11, -1, 9].entries()) {
    const z = -22,
      radius = 2.75,
      height = 6.7 + (index % 2) * 1.1;
    block("concrete_dirty", 7.4, 0.24, 7.4, x, 0, z);
    t.cyl(
      index === 1 ? "paint_white" : "steel_galv",
      radius,
      height,
      x,
      height / 2 + 0.24,
      z,
      {
        seg: 32,
      },
    );
    t.col(
      x - radius,
      0.2,
      z - radius,
      x + radius,
      height + 0.24,
      z + radius,
      "metal",
    );
    for (const y of [0.5, 2.2, 4.4, height])
      t.cyl("steel_dark", radius + 0.045, 0.08, x, y + 0.24, z, {
        seg: 32,
      });
    t.cyl("paint_grey", radius + 0.12, 0.15, x, height + 0.25, z, {
      seg: 32,
    });
    t.cyl("steel_dark", 0.6, 0.18, x + 0.75, height + 0.4, z, {
      seg: 16,
    });
    t.cyl("steel_galv", 0.09, 1.2, x - 0.8, height + 0.7, z, {
      seg: 8,
    });
    block("paint_yellow", 1.9, 1.05, 0.08, x, 2.7, z + radius + 0.04, false);
    sign(
      "NHIÊN LIỆU 0" + (index + 1),
      x,
      3.3,
      z + radius + 0.09,
      "z+",
      0.27,
      "black",
    );
    for (const side of [-1, 1])
      t.rod(
        "steel_galv",
        [x + side * 0.23, 0.3, z + radius + 0.15],
        [x + side * 0.23, height + 0.6, z + radius + 0.15],
        0.025,
      );
    for (let y = 0.5; y < height + 0.4; y += 0.32)
      t.rod(
        "steel_galv",
        [x - 0.23, y, z + radius + 0.15],
        [x + 0.23, y, z + radius + 0.15],
        0.018,
      );
    t.tube(
      "steel_rust",
      [
        [x, 0.65, z + radius],
        [x, 0.65, -17.4],
        [x + 1.5, 0.65, -17.4],
      ],
      0.12,
      {
        radial: 10,
      },
    );
    place("bollard_post", x - 1.8, -17.3);
    place("bollard_post", x + 1.8, -17.3);
    t.decal("rust_run", 1.3, x + 1, 2, z + radius + 0.05, "z+");
  }
  block("concrete", 29, 0.55, 0.24, -1, 0, -27);
  t.tube(
    "steel_galv",
    [
      [-17, 0.4, -22],
      [-17, 4.8, -22],
      [-17, 4.8, -15],
      [14, 4.8, -15],
      [14, 0.4, -15],
    ],
    0.16,
    {
      radial: 10,
      tension: 0.08,
    },
  );
  for (const x of [-16.9, -6, 4, 13.9])
    block("steel_dark", 0.18, 4.75, 0.18, x, 0, -15);

  // Landmark gantry over the service road, including hanging spreader and cables.
  for (const x of [-17.6, 16.4]) {
    block("concrete", 1.3, 0.35, 1.8, x, 0, -10.7);
    t.ibeam("paint_yellow", "y", 10.5, x, 5.6, -10.7, {
      depth: 0.6,
      width: 0.48,
    });
    t.col(x - 0.35, 0, -11.05, x + 0.35, 11, -10.35, "metal");
    block("hazard_stripes", 0.7, 1.3, 0.72, x, 0.35, -10.7, false);
  }
  t.ibeam("paint_yellow", "x", 35.5, -0.6, 10.9, -10.7, {
    depth: 0.95,
    width: 0.6,
  });
  block("paint_yellow", 5.4, 0.45, 1.5, 2, 10.2, -10.7, false);
  for (const x of [-0.5, 4.5])
    for (const z of [-11.3, -10.1])
      t.rod("steel_dark", [x, 10.2, z], [x, 7, z], 0.022);
  block("paint_yellow", 6.2, 0.3, 1.6, 2, 6.7, -10.7, false);
  sign("ĐÊ CHẮN SÓNG / 07", -0.6, 10.95, -10.36, "z+", 0.46, "black");

  // New cover distribution, with navigable lanes between all three objectives.
  const props = [
    ["forklift", -8.4, 4.5, 0.35],
    ["pallet", -6.7, 4],
    ["crate_stack", -20, 10.7],
    ["ibc_tote", -19.9, -1.2],
    ["cable_reel", -11, 7.2],
    ["pallet_stack", -5.4, 2],
    ["barrel", -5.5, 3.3],
    ["barrel", -4.7, 3.5],
    ["jersey_barrier", 2.1, 2.4, 0.12],
    ["sandbags", 4.2, -8.4],
    ["crate_wood", 11.5, 7.1],
    ["ibc_tote", 11.4, 8.5],
    ["tarp_cargo", 11, 22.8],
    ["pipe_stack", -33, -6.7],
    ["tire_stack", -35.5, -3.5],
    ["dumpster", -35.5, -8.7],
    ["jersey_barrier", 21.6, -12.3, 0.08],
    ["jersey_barrier", 22.7, 7, -0.15],
    ["crate_stack", 19.5, -24.5],
    ["generator", 25.5, -25.6, Math.PI],
    ["toolbox_cart", 26.4, -21.7],
    ["gas_cylinders", 26.5, -14.4],
    ["cable_reel", 19.4, -18.2],
    ["pallet_stack", 26.3, -8.4],
    ["barrel", 25.7, 2.7],
    ["barrel", 26.5, 3.1],
    ["sandbags", 20.1, 13.4, halfPi],
    ["crate_wood", 26.3, 13.1],
    ["traffic_cone", -25.8, 5.4],
    ["traffic_cone", -22, 8.7],
    ["traffic_cone", 21.1, -19.5],
    ["traffic_cone", 25, -16],
    ["traffic_cone", 28.3, 18.1],
    ["traffic_cone", 28.3, 21.9],
  ];
  for (const [name, x, z, yaw = 0] of props) place(name, x, z, yaw);
  for (const [x, z] of [
    [-29.5, 11],
    [-18, 25.5],
    [-18, -8],
    [13, 24.8],
    [25.7, -27],
    [27, 10],
  ])
    place("light_mast", x, z);
  Sf(t, -18.8, 18.3, "01 / CARGO", "x-");
  Sf(t, -19.4, -8.5, "02 / WORKSHOP", "z+");
  Sf(t, 17.8, -13.5, "03 / LIÊN LẠC", "z+");
  Sf(t, 27.2, 15.6, "THUYỀN / PHÍA NAM", "z-");

  // Shore, rescue ladder and mooring line up with the existing animated boat.
  for (const [a, b] of [
    [-29, 19.5],
    [20.5, 27.8],
  ]) {
    t.slab("concrete_dirty", 29.35, -4.2, a, 30, 0.025, b, {
      bevel: 0.02,
    });
    t.slab("paint_yellow", 29.35, 0.025, a, 29.52, 0.04, b, {
      cast: false,
    });
  }
  t.col(29.4, -4.2, -29, 30, 0.025, 27.8, "concrete", {
    noNav: true,
  });
  t.col(30.03, -5, -30, 30.7, 8, 29, "concrete", {
    playerOnly: true,
  });
  for (const z of [-26, -15, -4, 7, 15, 25]) {
    place("bollard_mooring", 29.05, z);
    t.add(new TorusGeometry(0.4, 0.16, 8, 16).rotateY(halfPi), t.M("tire"), {
      p: [30.14, -0.95, z + 1.7],
    });
  }
  for (const z of [19.73, 20.27])
    t.tube(
      "paint_yellow",
      [
        [29.3, 0.03, z],
        [29.3, 1.05, z],
        [29.85, 1.05, z],
        [29.85, -3.5, z],
      ],
      0.025,
      {
        radial: 8,
        tension: 0.15,
      },
    );
  for (let y = -3.3; y < 0; y += 0.3)
    t.rod("steel_galv", [29.85, y, 19.73], [29.85, y, 20.27], 0.018);
  sign("ĐIỂM RÚT LUI / B7", 28.25, 0.045, 20, "y+", 0.24, "yellow");
  for (const z of [-17, -5, 7, 18]) {
    t.decal("arrow", 1.5, 17.5, 0.008, z, "y+", Math.PI);
  }
  for (const [x, z] of [
    [-9, 10],
    [2, 16],
    [13.8, -7],
    [-25, 5],
  ])
    t.decal("oil_stain", 1.8, x, 0.006, z, "y+", 0.3);
  const relaySpecs = [
    {
      id: "relay_a",
      label: "Trạm A — Bãi công-ten-nơ",
      zone: "cargo",
      x: -23.8,
      z: 7.2,
      yaw: Math.PI,
    },
    {
      id: "relay_b",
      label: "Trạm B — Xưởng bảo trì",
      zone: "maintenance",
      x: -28,
      z: -20,
      yaw: 0,
    },
    {
      id: "relay_c",
      label: "Trạm C — Bến nhiên liệu",
      zone: "quay",
      x: 23,
      z: -18,
      yaw: 0.2,
    },
  ];
  const objectives = relaySpecs.map(({ x, z, yaw, ...spec }, index) => {
    const object = t.place(
      "relay_node",
      x,
      z,
      yaw,
      {
        seed: 710 + index,
      },
      0,
      {
        dynamic: true,
      },
    );
    return {
      ...spec,
      pos: new Vector3(x, 0, z),
      object,
    };
  });
  Lr(
    t,
    [
      [-28, -23.5],
      [-28, -22.5],
      [-28, -20.5],
    ],
    0.03,
  );
  Lr(
    t,
    [
      [25.5, -25],
      [25.1, -23.1],
      [24.8, -20],
      [23.4, -18.4],
    ],
    0.026,
  );
  Lr(
    t,
    [
      [-23.8, 2.8],
      [-25.2, 4.3],
      [-24.8, 6.2],
      [-24.1, 7.2],
    ],
    0.025,
  );

  // Keep animated prop subtrees out of static geometry merging.
  t.staticRoot.updateMatrixWorld(true);
  const animated = [];
  t.staticRoot.traverse((object) => {
    if (
      object.userData?.noMerge &&
      !hasNoMergeAncestor(object.parent, t.staticRoot)
    )
      animated.push(object);
  });
  for (const object of animated) t.dynRoot.attach(object);
  let labels = {
    count: 0,
    update() {},
  };
  labels = createLabelAtlas(t.staticRoot);
  const merged = mergeStaticMeshes(t.staticRoot);
  merged.name = "breakwater-merged";
  root.add(merged, t.dynRoot);
  G.physics.build();

  // Snap valid enemy and cover locations to the walkable grid after all colliders exist.
  const nav = G.physics.nav;
  function safePosition(x, z) {
    if (nav.isWalkable(x, z)) return new Vector3(x, 0, z);
    for (let radius = 0.5; radius <= 4; radius += 0.5) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
        const px = x + Math.cos(angle) * radius,
          pz = z + Math.sin(angle) * radius;
        if (nav.isWalkable(px, pz)) return new Vector3(px, 0, pz);
      }
    }
    throw new Error(`Breakwater spawn is blocked: ${x}, ${z}`);
  }
  const groundSpawns = [
    [-32, 8],
    [-29, -7],
    [-27, -17],
    [-24, -23],
    [-19, -19],
    [-18, 4],
    [-9, 15],
    [-8, -6],
    [2, 3],
    [2, 19],
    [13, 10],
    [14, -19],
    [21, -22],
    [25, -10],
    [24, 11],
    [26, 23],
  ];
  const airSpawns = [
    [-15, 9, -19],
    [-8, 10, 6],
    [4, 12, 21],
    [15, 10, -7],
    [25, 9, -24],
    [31, 10, 6],
    [-25, 10, 2],
    [21, 12, 20],
  ];
  let triangles = 0;
  merged.traverse((object) => {
    if (object.isMesh)
      triangles +=
        (object.geometry.index?.count ||
          object.geometry.attributes.position.count) / 3;
  });
  return {
    id: "breakwater",
    root,
    mission: {
      tag: "B7",
      name: "Đê Chắn Sóng",
      location: "Cảng phía bắc · Bến số 7 · 05:57",
      premise:
        "Xâm nhập bãi hàng ở bến số 7. Ngắt ba trạm liên lạc rồi đến thuyền để rút lui.",
      intro:
        "Sở chỉ huy gọi đặc nhiệm. Khu đê chắn sóng đã bị phong tỏa. Ngắt các trạm ở bãi hàng, xưởng bảo trì và bến nhiên liệu. Thuyền chờ ở cầu thang phía nam.",
      all: "Đã ngắt cả ba trạm. Đi dọc cầu cảng về phía nam để lên thuyền. Rút lui ngay!",
    },
    playerStart: {
      pos: new Vector3(-33, 0, 19),
      yaw: -halfPi,
    },
    objectives,
    extraction: {
      pos: new Vector3(29, 0, 20),
      radius: 2.2,
    },
    enemySpawns: [
      ...groundSpawns.map(([x, z]) => ({
        type: "ground",
        zone: x > 16 ? "quay" : "cargo",
        pos: safePosition(x, z),
      })),
      ...airSpawns.map(([x, y, z]) => ({
        type: "air",
        zone: "cargo",
        pos: new Vector3(x, y, z),
      })),
    ],
    coverPoints: [
      [-21, 10],
      [-20, -2],
      [-8, 4],
      [2, 1],
      [5, -8],
      [12, 9],
      [22, -13],
      [23, 8],
      [20, 13],
      [-31, -15],
    ].map(([x, z]) => safePosition(x, z)),
    zones: [
      {
        name: "cargo",
        min: [-38, -10],
        max: [16, 28],
      },
      {
        name: "maintenance",
        min: [-36, -27],
        max: [-20, -10],
      },
      {
        name: "fuel",
        min: [-19, -29],
        max: [16, -10],
      },
      {
        name: "quay",
        min: [16, -29],
        max: [30, 28],
      },
    ],
    interiorBoxes: [shed],
    skylights: [
      {
        x: -28,
        z: -18.5,
        w: 2.6,
        d: 15,
      },
    ],
    shedLights: lamps,
    vantage: {
      stairsFoot: new Vector3(-12.5, 0, 23.1),
      roof: new Vector3(3, 2.59, 23.1),
    },
    cinematicPath: [
      {
        pos: [-32, 2, 19],
        look: [-10, 4, 10],
      },
      {
        pos: [-19, 2.6, 19.5],
        look: [-3, 5, 3],
      },
      {
        pos: [-8.5, 2.6, 20],
        look: [-3, 5, 3],
      },
      {
        pos: [-8.5, 2.2, 9],
        look: [-8, 4, -12],
      },
      {
        pos: [-9, 3, -10],
        look: [-1, 4, -22],
      },
      {
        pos: [-19, 2.1, -9],
        look: [-28, 2.5, -19],
      },
      {
        pos: [-17, 3, -14],
        look: [5, 5, -22],
      },
      {
        pos: [15, 2.5, -13],
        look: [24, 2, -19],
      },
      {
        pos: [29.4, 2, -6.5],
        look: [22, 4, 16],
      },
      {
        pos: [29.4, 2, 12],
        look: [31.5, -0.5, 21],
      },
    ],
    stats: {
      containers: t.placed.filter((p) => p.name.startsWith("container")).length,
      props: t.placed.length,
      labelsAtlased: labels.count,
      tris: Math.round(triangles),
      meshes: countMeshes(root),
    },
    placed: t.placed,
    groundSurfaceAt(x, z) {
      return t.isMetal(x, z) ? "metal" : "concrete";
    },
    update(dt) {
      labels.update(dt);
      for (const update of t.updaters) update(dt);
    },
  };
}

// The apron shader reads red as yellow paint, green as white paint and blue
// as rubber/oil. Give this berth its own lane markings instead of the B4 layout.
export { createBreakwaterLevel };
