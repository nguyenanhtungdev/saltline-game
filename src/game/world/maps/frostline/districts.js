import { createIndustrialProps } from "../../prefabs/industrialProps.js";
// Imported from the user-provided Saltline game; public systems have descriptive names.

// Districts share the established panel/steel/snow palette and physical scale.
function buildPolarExpansion(G, c) {
  const {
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
    lab,
    equipment,
    white,
    dark,
    orange,
    blue,
    snow,
    glass,
    glow,
    warmGlow,
    ribMat,
    interiors,
    updaters,
  } = c;
  const concrete = G.mats.get("concrete_dirty", {
    triplanar: true,
    scale: 1,
  });
  const floor = G.mats.get("diamond_plate", {
    triplanar: true,
    scale: 2,
  });
  const yellow = G.mats.get("paint_yellow", {
    triplanar: true,
    scale: 2,
  });
  const rubber = G.mats.get("rubber", {
    triplanar: true,
    scale: 2,
  });
  const prop = (name, x, z, yaw = 0, options = {}) =>
    t.place(
      name,
      x,
      z,
      yaw,
      {
        seed: 5100 + t.placed.length,
        ...options,
      },
      0,
    );
  const cover = [],
    waypoints = [];
  const prefabs = c.prefabs;
  const { sign, rail, stack } = createIndustrialProps(G, {
    ...c,
    yellow,
    prop,
    cover,
  });
  const warehouse = (cx, cz, w, d, h, name, accent) =>
    prefabs.create("service-hangar", {
      cx,
      cz,
      w,
      d,
      h,
      name,
      accent,
    });
  function point(id, x, z) {
    waypoints.push({
      id,
      pos: new T.Vector3(x, 0, z),
    });
  }
  // Southwest logistics: the player's insertion passes through a supplied yard.
  warehouse(-54, 13, 22, 16, 5.8, "04 / LOGISTICS", blue);
  for (const [x, z] of [
    [-63, 9],
    [-63, 15],
    [-45, 8],
    [-45, 15],
  ]) {
    prop("shelf_rack", x, z, Math.PI / 2);
    prop("crate_wood", x + 1, z);
    prop("cardboard_boxes", x + 1, z + 1.2);
  }
  prop("forklift", -53, 16, Math.PI);
  prop("toolbox_cart", -49, 10);
  prop("cable_reel", -58, 17);
  prop("gas_cylinders", -61, 5.7);
  stack(-64, 27);
  stack(-48, 29);
  stack(-41, 13);
  prop("pallet", -57, 27);
  prop("crate_stack", -57, 27);
  prop("tire_stack", -43, 23);
  prop("dumpster", -66, 22, Math.PI / 2);
  for (const x of [-67, -64, -61, -48, -45, -42]) prop("fence_panel", x, 39, 0);
  for (const z of [25, 28, 31, 34, 37])
    prop("fence_panel", -68, z, Math.PI / 2);
  for (const x of [-59, -51]) prop("bollard_post", x, 39);
  sign("HẬU CẦN / P3", -55, 40);
  sign("ĐIỆN < / THÍ NGHIỆM >", -36, 26);
  lamp(-62, 35, 4.2);
  lamp(-41, 25, 4.2);
  point("logistics-entry", -55, 35);
  point("warehouse-interior", -54, 12);

  // Northwest power district, a new mission destination with an enterable module.
  lab({
    x0: -64,
    x1: -44,
    z0: -46,
    z1: -33,
    h: 4.8,
    name: "03 / TRẠM ĐIỆN",
    accent: orange,
  });
  for (const x of [-65, -60, -55]) {
    prop("generator", x, -28, Math.PI / 2);
    prop("jerry_can", x + 1, -26.8);
  }
  for (const z of [-44, -39]) {
    box(concrete, 6, 0.2, 3.2, -37, 0, z);
    const tank = add(
      new T.CylinderGeometry(1.15, 1.15, 5.3, 24),
      white,
      -37,
      1.5,
      z,
    );
    tank.rotation.z = Math.PI / 2;
    for (const x of [-39, -35]) {
      box(dark, 0.25, 0.8, 2.4, x, 0.1, z, false);
      const strap = add(
        new T.TorusGeometry(1.19, 0.045, 6, 32),
        dark,
        x,
        1.5,
        z,
      );
      strap.rotation.y = Math.PI / 2;
    }
    const end = add(
      new T.CylinderGeometry(0.22, 0.22, 0.5, 12),
      dark,
      -34.1,
      1.5,
      z,
    );
    end.rotation.z = Math.PI / 2;
    beam([-34, 1.3, z], [-33, 0.15, z], 0.08, ribMat);
  }
  rail([-41, -48], [-33, -48]);
  rail([-33, -48], [-33, -36]);
  prop("gas_cylinders", -46, -30);
  prop("toolbox_cart", -48, -31);
  prop("cable_reel", -42, -30);
  stack(-62, -51);
  sign("TRẠM ĐIỆN / KHU CẤM", -51, -30);
  for (const z of [-25, -23.8])
    beam([-57, 0.14, z], [-35, 0.14, z], 0.09, dark);
  // Pipe gantry over the service road, with clear player/enemy height beneath.
  for (const x of [-43, -30]) box(ribMat, 0.16, 4.8, 0.16, x, 0, -25);
  for (const z of [-25.2, -24.8])
    beam([-43, 4.65, z], [-30, 4.65, z], 0.13, ribMat);
  point("power-forecourt", -54, -29);
  point("power-interior", -52, -39);

  // A north street of occupied-looking residential and communal modules.
  lab({
    x0: -30,
    x1: -14,
    z0: -49,
    z1: -36,
    h: 4.2,
    name: "05 / KHU LƯU TRÚ",
    accent: blue,
    through: true,
    furnish: false,
  });
  lab({
    x0: -5,
    x1: 14,
    z0: -49,
    z1: -36,
    h: 4.4,
    name: "06 / NHÀ ĂN",
    accent: white,
    through: true,
    furnish: false,
  });
  const fabric = G.mats.get("tarp", {
    triplanar: true,
    scale: 2,
  });
  for (const x of [-27, -23, -19])
    for (const z of [-47, -38]) {
      for (const y of [0.45, 1.75]) {
        box(dark, 2.7, 0.1, 1.45, x, y, z, false);
        box(fabric, 2.55, 0.18, 1.35, x, y + 0.1, z, false);
        box(white, 0.55, 0.17, 1.1, x - 0.8, y + 0.28, z, false);
      }
      for (const dx of [-1.3, 1.3])
        for (const dz of [-0.67, 0.67])
          box(ribMat, 0.055, 2.5, 0.055, x + dx, 0.1, z + dz, false);
      G.physics.addBox([x - 1.4, 0, z - 0.8], [x + 1.4, 2.7, z + 0.8], {
        surface: "metal",
      });
    }
  for (const x of [-27, -23, -19]) box(orange, 0.7, 1.8, 0.6, x, 0.1, -48.5);
  for (const x of [-1, 5, 10]) {
    box(ribMat, 0.1, 0.9, 0.1, x, 0.1, -42);
    box(white, 2.8, 0.1, 1.4, x, 1, -42);
    for (const z of [-43.3, -40.7]) {
      box(blue, 2.5, 0.15, 0.55, x, 0.5, z);
      for (const dx of [-0.95, 0.95])
        box(ribMat, 0.06, 0.5, 0.45, x + dx, 0, z, false);
    }
  }
  box(dark, 14, 0.9, 1.1, 4, 0.1, -47.8);
  box(white, 14, 0.1, 1.25, 4, 1, -47.8, false);
  for (const x of [-1, 2, 5, 8]) {
    cyl(dark, 0.25, 0.25, x, 1.1, -47.8, 12);
    cyl(ribMat, 0.26, 0.04, x, 1.35, -47.8, 12);
  }
  box(ribMat, 7, 0.4, 1.5, 3, 2.4, -47.8, false);
  prop("dumpster", 11, -51);
  prop("gas_cylinders", 14, -51);
  sign("LƯU TRÚ < / VỆ TINH >", -8, -32);
  point("habitat-hall", -22, -42.5);
  point("mess-hall", 4, -39);

  // Wind power is a moving skyline landmark rather than another building.
  for (const [x, z] of [
    [-67, -14],
    [-67, -1],
    [-67, -53],
  ]) {
    prefabs.create("wind-turbine", {
      x,
      z,
    });
  }

  // Eastern survey camp: a drill rig, sample racks, tents and work sleds.
  const dx = 47,
    dz = -10;
  box(floor, 7, 0.12, 7, dx, 0, dz);
  for (const x of [-1.2, 1.2])
    for (const z of [-1.2, 1.2]) {
      beam(
        [dx + x, 0, dz + z],
        [dx + x * 0.35, 11, dz + z * 0.35],
        0.09,
        orange,
      );
    }
  for (let y = 0.5; y < 10; y += 1.25)
    for (const side of [-1, 1]) {
      const w = 1.2 - y * 0.075;
      beam(
        [dx - w, y, dz + side * w],
        [dx + w * 0.9, y + 1.1, dz + side * w * 0.9],
        0.035,
        ribMat,
      );
    }
  cyl(dark, 0.12, 9.5, dx, 0.1, dz, 12);
  box(blue, 2.2, 1.5, 1.4, dx, 5, dz, false);
  G.physics.addBox([dx - 1.5, 0, dz - 1.5], [dx + 1.5, 11, dz + 1.5], {
    surface: "metal",
  });
  for (const z of [-18, -2]) {
    const tentGeometry = new T.CylinderGeometry(
      2.8,
      2.8,
      7,
      20,
      1,
      false,
      -Math.PI / 2,
      Math.PI,
    ).rotateX(-Math.PI / 2);
    add(tentGeometry, orange, 54, 0, z);
    G.physics.addBox([51.2, 0, z - 3.5], [56.8, 2.7, z + 3.5], {
      surface: "dirt",
    });
    box(dark, 1.1, 1.8, 0.08, 54, 0, z + 3.53, false);
    label("KHẢO SÁT", 54, 2.2, z + 3.55, 0.24);
  }
  for (const x of [39, 42]) {
    prop("shelf_rack", x, -17, Math.PI / 2);
    prop("gas_cylinders", x, -12);
    prop("cable_reel", x, -8);
    prop("crate_wood", x, -3);
    prop("jerry_can", x, 0);
  }
  box(blue, 3, 1.3, 1.8, 44, 0, 3);
  for (const x of [42.8, 45.2]) {
    const ski = add(
      new T.CylinderGeometry(0.07, 0.07, 3.5, 8),
      dark,
      x,
      0.15,
      3,
    );
    ski.rotation.x = Math.PI / 2;
  }
  sign("LÕI BĂNG / KHU 07", 43, 8);
  lamp(39, 4, 4.5);
  point("drill-camp", 43, -10);
  point("survey-shelters", 49, -2);

  // Weather science between the research blocks and northern street.
  for (const [x, z] of [
    [3, -23],
    [12, -24],
    [22, -19],
  ]) {
    cyl(ribMat, 0.06, 4.8, x, 0, z, 8);
    for (let n = 0; n < 4; n++)
      cyl(white, 0.22, 0.055, x, 2.6 + n * 0.1, z, 12);
    beam([x - 0.7, 4.2, z], [x + 0.7, 4.2, z], 0.025, dark);
    for (const side of [-1, 1])
      add(new T.SphereGeometry(0.11, 8, 6), dark, x + side * 0.65, 4.2, z);
    for (const [ox, oz] of [
      [1, 1],
      [-1, 1],
      [0, -1],
    ])
      beam([x, 3.7, z], [x + ox * 1.8, 0.1, z + oz * 1.8], 0.012, ribMat);
  }
  for (const x of [4, 8, 12]) {
    box(dark, 2.5, 0.1, 1.6, x, 0.8, -17, false);
    const panel = box(blue, 2.4, 0.045, 1.5, x, 1, -17, false);
    panel.rotation.x = -0.35;
    for (let n = 0; n < 5; n++)
      box(ribMat, 0.015, 0.025, 1.45, x - 1 + n * 0.5, 1.08, -17, false);
  }

  // Southern maintenance hangar and flight operations, with a clear apron.
  warehouse(45, 25, 20, 16, 5.8, "08 / ĐIỀU HÀNH BAY", white);
  prop("generator", 39, 19);
  prop("toolbox_cart", 51, 21);
  prop("gas_cylinders", 52, 19);
  prop("shelf_rack", 52, 25, Math.PI / 2);
  prop("tire_stack", 51, 28);
  prop("cable_reel", 39, 28);
  stack(39, 40);
  prop("floodlight_stand", 16, 39);
  prop("floodlight_stand", 30, 48);
  for (const x of [34, 37, 40, 43, 46, 49, 52, 55]) prop("traffic_cone", x, 36);
  prop("toolbox_cart", 15, 45);
  prop("jerry_can", 32, 43);
  prop("gas_cylinders", 33, 45);
  sign("BÃI ĐÁP / CỨU HỘ", 13, 35);
  point("maintenance-hangar", 45, 25);
  point("flight-apron", 33, 39);

  // Southern service yard, fuel installation and scattered expedition equipment.
  for (const x of [-25, -19]) {
    box(concrete, 4, 0.15, 7, x, 0, 36);
    const tank = add(
      new T.CylinderGeometry(1.25, 1.25, 5.2, 20),
      white,
      x,
      1.6,
      36,
    );
    tank.rotation.x = Math.PI / 2;
    for (const z of [34.5, 37.5]) box(dark, 2.2, 0.6, 0.25, x, 0.1, z, false);
    cyl(orange, 0.12, 0.5, x, 2.7, 35, 8);
    prop("barrel", x - 1.9, 40);
    prop("jerry_can", x + 1.7, 40);
  }
  rail([-29, 32], [-29, 41]);
  rail([-29, 41], [-15, 41]);
  stack(-11, 39);
  prop("pipe_stack", -7, 33);
  prop("cable_reel", -4, 39);
  prop("tarp_cargo", 1, 32);
  prop("pallet_stack", 4, 36);
  prop("crate_stack", 6, 33);
  sign("NHIÊN LIỆU / CẤM LỬA", -22, 43);
  point("fuel-yard", -16, 35);

  // Route markers and service cables stitch the districts into one working base.
  for (const [x, z] of [
    [-34, 17],
    [-34, 5],
    [-34, -9],
    [-34, -19],
    [-26, -31],
    [-13, -31],
    [0, -31],
    [14, -31],
    [28, -29],
    [31, -17],
    [31, -3],
    [31, 12],
    [29, 28],
    [-20, 25],
    [-4, 25],
    [9, 28],
  ]) {
    cyl(orange, 0.035, 1.6, x, 0, z, 8);
    cyl(white, 0.04, 0.35, x, 0.7, z, 8);
  }
  for (const [x, z] of [
    [-36, 17],
    [-36, -15],
    [-7, -30],
    [27, -27],
    [32, 8],
    [6, 28],
  ])
    lamp(x, z, 4.5);
  const cablePoints = [
    [-65, 6, -20],
    [-43, 6, -25],
    [-31, 5.7, -23],
    [-8, 6, -23],
    [16, 6, -28],
  ];
  for (let i = 0; i < cablePoints.length - 1; i++) {
    const a = new T.Vector3(...cablePoints[i]),
      b = new T.Vector3(...cablePoints[i + 1]);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y -= 1.2;
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3([a, mid, b]),
        14,
        0.025,
        5,
        false,
      ),
      rubber,
      0,
      0,
      0,
    );
  }
  for (const [x, y, z] of cablePoints) cyl(dark, 0.07, y, x, 0, z, 8);
  for (const [x, z, w, h, d] of [
    [-43, -12, 7, 2.4, 4],
    [-46, 44, 8, 2.5, 4],
    [-9, 49, 7, 1.4, 4],
    [28, -54, 8, 2.4, 5],
    [57, 13, 5, 2.5, 5],
    [-7, -55, 8, 2.1, 4],
  ])
    rock(x, z, w, h, d, true, 2);
  return {
    cover,
    waypoints,
  };
}
export { buildPolarExpansion };
