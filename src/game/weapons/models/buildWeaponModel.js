import { Group } from "three";
import { createWeaponKit } from "./createWeaponKit.js";

/** Silhouettes are separate constructions; all details use the same component kit. */
export function buildWeaponModel(definition, palette) {
  const root = new Group();
  root.name = `model-${definition.id}`;
  const k = createWeaponKit(root, palette),
    {
      box,
      profile,
      turned,
      barrel,
      cylinder,
      rail,
      ventedShroud,
      grip,
      stock,
      magazine,
      screws,
      bolt,
      reflex,
      scope,
      ring,
      moving,
    } = k,
    p = palette;
  let muzzle = -0.55,
    support = [-0.015, -0.062, -0.25],
    sightY = 0.111;
  if (definition.kind === "smg") {
    profile(p.olive, 0.043, [
      [-0.14, 0.018],
      [-0.12, 0.047],
      [0.085, 0.047],
      [0.122, 0.025],
      [0.118, -0.028],
      [0.026, -0.043],
      [-0.11, -0.035],
    ]);
    box(p.black, 0.041, 0.022, 0.233, 0, 0.057, -0.025);
    ventedShroud(-0.31, -0.12, p.black, 0.045);
    barrel(-0.46, -0.23);
    turned(
      p.black,
      [
        [0.009, -0.075],
        [0.019, -0.075],
        [0.022, -0.068],
        [0.022, 0.06],
        [0.018, 0.075],
        [0.009, 0.075],
      ],
      0,
      0,
      -0.47,
    );
    for (const z of [-0.405, -0.44, -0.475, -0.51])
      ring(p.dark, 0.022, 0.001, 0, 0, z);
    rail(-0.25, 0.085, 0.076);
    grip(0.076);
    stock(0.2, p.olive);
    magazine(-0.044, 0.19, p.black);
    reflex(0.034);
    bolt(0.018, 0.022);
    screws(-0.09, 0.07, 0.021, 0.024);
    muzzle = -0.548;
    support = [-0.017, -0.065, -0.23];
  } else if (definition.kind === "shotgun") {
    profile(p.black, 0.047, [
      [-0.109, 0.027],
      [-0.085, 0.047],
      [0.115, 0.047],
      [0.139, 0.019],
      [0.13, -0.03],
      [-0.093, -0.032],
    ]);
    barrel(-0.66, -0.09, 0.027, 0.017);
    barrel(-0.57, -0.08, -0.027, 0.014, p.black);
    turned(
      p.tan,
      [
        [0.019, -0.085],
        [0.03, -0.085],
        [0.037, -0.068],
        [0.039, 0],
        [0.035, 0.069],
        [0.028, 0.085],
        [0.019, 0.085],
      ],
      0,
      -0.022,
      -0.32,
    );
    for (let z = -0.395; z < -0.24; z += 0.014)
      ring(p.rubber, 0.037, 0.0015, 0, -0.022, z);
    const pump = new Group();
    pump.name = "pump";
    root.add(pump);
    for (const child of [...root.children])
      if (
        child !== pump &&
        child.position.z < -0.235 &&
        child.position.z > -0.41 &&
        child.position.y < 0
      ) {
        pump.attach(child);
      }
    moving.pump = pump;
    grip(0.107, p.tan);
    stock(0.24, p.tan);
    rail(-0.09, 0.11, 0.068);
    bolt(0.04, 0.024);
    screws(-0.07, 0.1, 0.01, 0.026);
    for (let n = 0; n < 4; n++) {
      const z = -0.07 + n * 0.041;
      cylinder(p.rubber, 0.014, 0.058, -0.053, 0.002, z);
      cylinder(p.brass, 0.013, 0.014, -0.053, 0.002, z + 0.035);
    }
    const shell = new Group();
    shell.name = "reload-shell";
    root.add(shell);
    cylinder(p.copper, 0.0105, 0.045, 0, 0, -0.004, shell);
    cylinder(p.brass, 0.011, 0.009, 0, 0, 0.023, shell);
    shell.visible = false;
    moving.reloadShell = shell;
    const gate = box(p.dark, 0.027, 0.003, 0.055, 0, -0.035, -0.017);
    gate.name = "loading-gate";
    moving.loadingGate = gate;
    box(p.steel, 0.008, 0.023, 0.008, 0, 0.057, -0.62);
    box(p.reticle, 0.003, 0.006, 0.009, 0, 0.071, -0.62);
    muzzle = -0.675;
    support = [-0.014, -0.06, -0.275];
    sightY = 0.075;
  } else if (definition.kind === "dmr") {
    profile(p.tan, 0.046, [
      [-0.136, 0.024],
      [-0.116, 0.05],
      [0.119, 0.05],
      [0.15, 0.017],
      [0.136, -0.035],
      [0.029, -0.048],
      [-0.118, -0.041],
    ]);
    ventedShroud(-0.4, -0.11, p.tan, 0.047);
    barrel(-0.72, -0.1, 0.006, 0.016);
    turned(
      p.black,
      [
        [0.01, -0.04],
        [0.021, -0.04],
        [0.023, -0.035],
        [0.023, 0.027],
        [0.017, 0.04],
        [0.01, 0.04],
      ],
      0,
      0.006,
      -0.715,
    );
    for (const z of [-0.69, -0.71, -0.73])
      for (const side of [-1, 1])
        box(p.dark, 0.003, 0.012, 0.009, side * 0.025, 0.006, z);
    rail(-0.38, 0.126, 0.066);
    grip(0.1);
    stock(0.27, p.tan);
    magazine(-0.055, 0.11, p.black);
    scope(0.015);
    bolt(0.025, 0.024);
    screws(-0.1, 0.12, 0.026, 0.025);
    for (const side of [-1, 1]) {
      const leg = box(p.black, 0.012, 0.016, 0.22, side * 0.041, -0.068, -0.37);
      leg.rotation.y = side * 0.12;
    }
    muzzle = -0.758;
    support = [-0.015, -0.065, -0.27];
  } else if (definition.kind === "pistol") {
    profile(p.polymer, 0.032, [
      [-0.093, 0.01],
      [0.086, 0.01],
      [0.107, -0.012],
      [0.071, -0.035],
      [-0.078, -0.027],
    ]);
    const slide = new Group();
    root.add(slide);
    profile(
      p.steel,
      0.034,
      [
        [-0.118, 0.015],
        [-0.107, 0.052],
        [0.083, 0.052],
        [0.102, 0.036],
        [0.099, 0.013],
      ],
      0,
      0,
      0,
      slide,
    );
    for (const side of [-1, 1])
      for (let z = 0.035; z < 0.09; z += 0.008)
        box(p.dark, 0.0017, 0.033, 0.003, side * 0.0185, 0.033, z, slide);
    moving.bolt = slide;
    slide.name = "pistol-slide";
    barrel(-0.151, 0.06, 0.023, 0.009);
    cylinder(p.dark, 0.017, 0.028, 0, 0.023, -0.139);
    grip(0.068, p.polymer);
    magazine(0.09, 0.095, p.black);
    moving.magazine.position.y = -0.053;
    moving.magazine.rotation.x = -0.18;
    box(p.black, 0.043, 0.009, 0.02, 0, 0.059, 0.073, slide);
    box(p.black, 0.008, 0.014, 0.011, 0, 0.06, -0.101, slide);
    box(p.reticle, 0.003, 0.003, 0.005, 0, 0.067, -0.1, slide);
    muzzle = -0.158;
    support = [-0.031, -0.09, 0.044];
    sightY = 0.067;
  } else if (definition.kind === "energy") {
    const glow = p.cyan.clone();
    moving.coilMaterial = glow;
    profile(p.black, 0.052, [
      [-0.13, 0.027],
      [-0.101, 0.054],
      [0.12, 0.054],
      [0.155, 0.02],
      [0.132, -0.043],
      [0.045, -0.053],
      [-0.12, -0.032],
    ]);
    profile(p.polymer, 0.046, [
      [-0.09, -0.028],
      [0.12, -0.034],
      [0.09, -0.069],
      [-0.062, -0.065],
    ]);
    // An open cage exposes the copper windings and animated coil glow.
    for (const x of [-0.039, 0.039])
      for (const y of [-0.038, 0.038])
        box(p.black, 0.012, 0.012, 0.29, x, y, -0.255);
    barrel(-0.58, -0.12, 0, 0.018, p.copper);
    for (let n = 0; n < 7; n++) {
      const z = -0.17 - n * 0.047;
      ring(p.copper, 0.032, 0.006, 0, 0, z);
      ring(glow, 0.025, 0.0025, 0, 0, z - 0.009);
    }
    for (const side of [-1, 1]) {
      box(glow, 0.004, 0.009, 0.205, side * 0.048, 0.012, -0.235);
      box(p.steel, 0.01, 0.02, 0.17, side * 0.051, -0.011, -0.23);
    }
    turned(
      p.black,
      [
        [0.021, -0.031],
        [0.03, -0.031],
        [0.036, -0.023],
        [0.036, 0.016],
        [0.025, 0.03],
        [0.021, 0.03],
      ],
      0,
      0,
      -0.55,
    );
    ring(glow, 0.029, 0.004, 0, 0, -0.583);
    grip(0.099);
    stock(0.22);
    magazine(-0.04, 0.105, p.black);
    box(glow, 0.039, 0.014, 0.06, 0, -0.114, 0, moving.magazine);
    for (const x of [-0.012, 0.012])
      box(p.copper, 0.009, 0.014, 0.025, x, 0.002, 0, moving.magazine);
    moving.cellLatch = box(
      p.copper,
      0.012,
      0.014,
      0.025,
      -0.032,
      -0.048,
      -0.04,
    );
    moving.cellLatch.name = "cell-latch";
    rail(-0.1, 0.12, 0.075);
    reflex(0.02);
    bolt(0.03, 0.027);
    screws(-0.08, 0.1, 0.03, 0.028);
    muzzle = -0.59;
  }
  // Shallow machined panels, pins and a real selector break up the receiver.
  const halfWidth = {
    smg: 0.0215,
    shotgun: 0.0235,
    dmr: 0.023,
    pistol: 0.018,
    energy: 0.026,
  }[definition.kind];
  if (definition.kind !== "pistol") {
    for (const side of [-1, 1]) {
      const face = side * (halfWidth + 0.001);
      profile(
        p.dark,
        0.0015,
        [
          [-0.107, 0.016],
          [-0.092, 0.033],
          [0.103, 0.033],
          [0.108, 0.025],
          [0.079, 0.013],
        ],
        face,
        0,
        0,
      );
      profile(
        p.black,
        0.002,
        [
          [-0.093, 0.018],
          [-0.085, 0.03],
          [0.099, 0.03],
          [0.076, 0.018],
        ],
        side * (halfWidth + 0.002),
        0,
        0,
      );
      box(p.dark, 0.002, 0.0015, 0.105, face, -0.018, -0.03);
      for (const z of [-0.079, -0.051, 0.076]) {
        const pin = cylinder(p.steel, 0.0028, 0.003, face, -0.013, z);
        pin.rotation.set(0, 0, Math.PI / 2);
      }
      const selector = cylinder(p.dark, 0.006, 0.003, face, -0.014, 0.066);
      selector.rotation.set(0, 0, Math.PI / 2);
      const lever = box(
        p.black,
        0.004,
        0.004,
        0.021,
        side * (halfWidth + 0.004),
        -0.017,
        0.074,
      );
      lever.rotation.x = 0.25;
      // Short lower reinforcement ribs follow the magazine well, not the optic rail.
      for (let z = -0.094; z < -0.025; z += 0.018)
        box(p.black, 0.0025, 0.012, 0.0025, face, -0.027, z);
    }
  }
  root.userData.weaponId = definition.id;
  return {
    root,
    moving,
    muzzle: [
      0,
      definition.kind === "shotgun"
        ? 0.027
        : definition.kind === "pistol"
          ? 0.023
          : 0,
      muzzle,
    ],
    support,
    halfWidth,
    sightY: moving.sightY || sightY,
  };
}
