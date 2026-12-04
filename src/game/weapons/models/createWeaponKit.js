import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { applyWeaponFinish } from "../../entities/weapon.js";

/** One shared PBR palette and reusable component vocabulary for the whole loadout. */
export function createWeaponPalette() {
  const data = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4,
        n =
          ((Math.imul(x + 9, 374761393) ^ Math.imul(y + 11, 668265263)) >>> 0) %
          35;
      data[i] = data[i + 1] = data[i + 2] = 180 + n + (y % 9 === 0 ? 25 : 0);
      data[i + 3] = 255;
    }
  const roughness = new T.DataTexture(data, 128, 128);
  roughness.wrapS = roughness.wrapT = T.RepeatWrapping;
  roughness.repeat.set(3, 3);
  roughness.needsUpdate = true;
  const wetness = { value: 0.02 };
  const material = (color, metalness, rough) =>
    applyWeaponFinish(
      new T.MeshStandardMaterial({
        color,
        metalness,
        roughness: rough,
        roughnessMap: roughness,
      }),
      metalness > 0.5 ? 1 : 2,
      wetness,
    );
  return {
    black: material(0x555f68, 0.58, 0.38),
    steel: material(0xa9b5be, 0.82, 0.3),
    dark: material(0x283139, 0.55, 0.46),
    polymer: material(0x48504e, 0.02, 0.64),
    tan: material(0xbba17a, 0.04, 0.57),
    olive: material(0x87927a, 0.03, 0.59),
    copper: material(0xcb955d, 0.8, 0.3),
    rubber: material(0x292f31, 0, 0.82),
    brass: material(0xc7a358, 0.83, 0.3),
    glass: new T.MeshStandardMaterial({
      color: 0x6ba1b9,
      metalness: 0.05,
      roughness: 0.13,
      transparent: true,
      opacity: 0.12,
      envMapIntensity: 0.25,
      depthWrite: false,
    }),
    cyan: new T.MeshStandardMaterial({
      color: 0x53cfe2,
      emissive: 0x53deff,
      emissiveIntensity: 2.3,
      roughness: 0.3,
      metalness: 0.35,
    }),
    reticle: new T.MeshBasicMaterial({
      color: 0xff5c3b,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
    roughness,
    wetness,
  };
}
export function createWeaponKit(root, palette) {
  const moving = {};
  function mesh(geometry, material, x = 0, y = 0, z = 0, parent = root) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  }
  function box(material, w, h, d, x, y, z, parent = root) {
    return mesh(
      new RoundedBoxGeometry(
        w,
        h,
        d,
        Math.min(w, h, d) > 0.02 ? 3 : 1,
        Math.min(0.009, w * 0.22, h * 0.22, d * 0.22),
      ),
      material,
      x,
      y,
      z,
      parent,
    );
  }
  // Side outlines live in (z, y), extruded across x. Curved corners, bevels and
  // real through-holes give each receiver a silhouette rather than a box stack.
  function outline(points, radius = 0.008) {
    const shape = new T.Shape();
    const corners = points.map(([z, y], i) => {
      const p = new T.Vector2(-z, y);
      const prev = new T.Vector2(
        -points[(i + points.length - 1) % points.length][0],
        points[(i + points.length - 1) % points.length][1],
      );
      const next = new T.Vector2(
        -points[(i + 1) % points.length][0],
        points[(i + 1) % points.length][1],
      );
      const r = Math.min(
        radius,
        p.distanceTo(prev) * 0.28,
        p.distanceTo(next) * 0.28,
      );
      return {
        p,
        a: prev.sub(p).normalize().multiplyScalar(r).add(p),
        b: next.sub(p).normalize().multiplyScalar(r).add(p),
      };
    });
    shape.moveTo(corners[0].a.x, corners[0].a.y);
    for (const { p, a, b } of corners) {
      shape.lineTo(a.x, a.y);
      shape.quadraticCurveTo(p.x, p.y, b.x, b.y);
    }
    shape.closePath();
    return shape;
  }
  function profile(
    material,
    width,
    points,
    x = 0,
    y = 0,
    z = 0,
    parent = root,
    holes = [],
  ) {
    const shape = outline(points);
    for (const hole of holes) shape.holes.push(outline(hole, 0.004));
    const bevel = Math.min(0.005, width * 0.14);
    const geometry = new T.ExtrudeGeometry(shape, {
      depth: width - bevel * 2,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      steps: 1,
      curveSegments: 5,
    });
    geometry.rotateY(Math.PI / 2);
    geometry.translate(-(width - bevel * 2) / 2, 0, 0);
    return mesh(geometry, material, x, y, z, parent);
  }
  function turned(material, points, x, y, z, parent = root) {
    const geometry = new T.LatheGeometry(
      points.map(([r, depth]) => new T.Vector2(r, depth)),
      32,
    );
    const m = mesh(geometry, material, x, y, z, parent);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  function cylinder(material, r, length, x, y, z, parent = root, open = false) {
    const m = mesh(
      new T.CylinderGeometry(r, r, length, 32, 1, open),
      material,
      x,
      y,
      z,
      parent,
    );
    m.rotation.x = Math.PI / 2;
    return m;
  }
  function ring(material, r, tube, x, y, z, parent = root) {
    return mesh(new T.TorusGeometry(r, tube, 8, 32), material, x, y, z, parent);
  }
  function rail(z0, z1, y = 0.067, width = 0.031) {
    box(palette.dark, width, 0.006, z1 - z0, 0, y, (z0 + z1) / 2);
    for (let z = z0; z < z1; z += 0.016)
      box(palette.black, width + 0.004, 0.004, 0.006, 0, y + 0.004, z);
  }
  function barrel(z0, z1, y = 0, r = 0.014, material = palette.steel) {
    return cylinder(material, r, z1 - z0, 0, y, (z0 + z1) / 2);
  }
  function ventedShroud(z0, z1, material = palette.black, width = 0.085) {
    const holes = [];
    for (let z = z0 + 0.022; z < z1 - 0.012; z += 0.027) {
      holes.push([
        [z - 0.009, 0.006],
        [z + 0.009, 0.006],
        [z + 0.009, 0.021],
        [z - 0.009, 0.021],
      ]);
    }
    profile(
      material,
      width,
      [
        [z0, -0.015],
        [z0 + 0.012, -0.031],
        [z1 - 0.008, -0.034],
        [z1, -0.018],
        [z1, 0.036],
        [z0 + 0.01, 0.032],
        [z0, 0.021],
      ],
      0,
      0,
      0,
      root,
      holes,
    );
  }
  function grip(z = 0.092, material = palette.polymer) {
    moving.gripContact = [0, -0.1, z + 0.01];
    profile(
      material,
      0.038,
      [
        [-0.024, -0.025],
        [0.021, -0.033],
        [0.046, -0.136],
        [0.035, -0.148],
        [-0.004, -0.143],
        [-0.02, -0.097],
      ],
      0,
      0,
      z,
    );
    for (const side of [-1, 1]) {
      const panel = box(
        palette.rubber,
        0.003,
        0.068,
        0.033,
        side * 0.02,
        -0.095,
        z + 0.014,
      );
      panel.rotation.x = -0.19;
    }
    const trigger = ring(palette.black, 0.035, 0.004, 0, -0.068, z - 0.047);
    trigger.rotation.y = Math.PI / 2;
    trigger.scale.y = 1.08;
    box(palette.steel, 0.007, 0.032, 0.008, 0, -0.055, z - 0.055);
  }
  function stock(z = 0.22, material = palette.polymer) {
    cylinder(palette.black, 0.012, 0.15, 0, 0.002, z - 0.012);
    profile(
      material,
      0.044,
      [
        [-0.065, 0.018],
        [0.07, 0.025],
        [0.087, 0.01],
        [0.092, -0.085],
        [0.072, -0.092],
        [0.015, -0.045],
        [-0.064, -0.018],
      ],
      0,
      0,
      z,
      root,
      [
        [
          [-0.025, -0.009],
          [0.056, -0.006],
          [0.066, -0.052],
          [0.027, -0.03],
        ],
      ],
    );
    const pad = box(palette.rubber, 0.048, 0.107, 0.015, 0, -0.033, z + 0.094);
    pad.rotation.x = -0.05;
    box(material, 0.042, 0.018, 0.105, 0, 0.026, z + 0.008);
  }
  function magazine(z = -0.06, height = 0.15, material = palette.polymer) {
    const group = new T.Group();
    group.position.set(0, -0.035, z);
    root.add(group);
    profile(
      material,
      0.035,
      [
        [-0.031, 0],
        [0.029, 0],
        [0.025, -height * 0.6],
        [0.012, -height],
        [-0.042, -height],
        [-0.039, -height * 0.6],
      ],
      0,
      0,
      0,
      group,
    );
    box(palette.rubber, 0.04, 0.009, 0.061, 0, -height, -0.014, group);
    for (const side of [-1, 1])
      for (let zz = -0.023; zz <= 0.025; zz += 0.016)
        box(
          palette.black,
          0.0015,
          height * 0.72,
          0.004,
          side * 0.0185,
          -height * 0.52,
          zz,
          group,
        );
    moving.magazine = group;
    moving.magazineHeight = height;
    group.name = "reload-magazine";
    return group;
  }
  function screws(z0, z1, y = 0.008, x = 0.045) {
    for (const side of [-1, 1])
      for (const z of [z0, z1]) {
        const screw = cylinder(palette.steel, 0.005, 0.004, side * x, y, z);
        screw.rotation.set(0, 0, Math.PI / 2);
        box(palette.dark, 0.003, 0.003, 0.005, side * (x + 0.003), y, z);
      }
  }
  function bolt(z = 0.02, halfWidth = 0.024) {
    const group = new T.Group();
    root.add(group);
    box(palette.dark, 0.003, 0.028, 0.067, halfWidth + 0.0015, 0.013, z, group);
    box(
      palette.steel,
      0.005,
      0.017,
      0.043,
      halfWidth + 0.003,
      0.012,
      z - 0.004,
      group,
    );
    box(
      palette.black,
      0.026,
      0.009,
      0.009,
      halfWidth + 0.01,
      0.016,
      z + 0.025,
      group,
    );
    moving.bolt = group;
    group.name = "charging-handle";
  }
  function reflex(z = 0.015) {
    box(palette.dark, 0.039, 0.009, 0.045, 0, 0.081, z);
    // A single arched, open hood instead of three thick rectangular bars.
    const hood = new T.Shape();
    hood.moveTo(-0.024, 0.084);
    hood.lineTo(-0.024, 0.112);
    hood.quadraticCurveTo(-0.024, 0.127, -0.01, 0.127);
    hood.lineTo(0.01, 0.127);
    hood.quadraticCurveTo(0.024, 0.127, 0.024, 0.112);
    hood.lineTo(0.024, 0.084);
    hood.closePath();
    const opening = new T.Path();
    opening.moveTo(-0.0185, 0.089);
    opening.lineTo(0.0185, 0.089);
    opening.lineTo(0.0185, 0.111);
    opening.quadraticCurveTo(0.0185, 0.121, 0.008, 0.121);
    opening.lineTo(-0.008, 0.121);
    opening.quadraticCurveTo(-0.0185, 0.121, -0.0185, 0.111);
    opening.closePath();
    hood.holes.push(opening);
    const geometry = new T.ExtrudeGeometry(hood, {
      depth: 0.018,
      bevelEnabled: true,
      bevelSize: 0.001,
      bevelThickness: 0.001,
      bevelSegments: 3,
      curveSegments: 8,
    });
    mesh(geometry, palette.black, 0, 0, z - 0.009);
    const lens = mesh(
      new T.PlaneGeometry(0.036, 0.03),
      palette.glass,
      0,
      0.104,
      z,
    );
    lens.renderOrder = 2;
    const dot = mesh(
      new T.CircleGeometry(0.0008, 16),
      palette.reticle,
      0,
      0.104,
      z + 0.011,
    );
    dot.renderOrder = 3;
    dot.name = "optic-reticle";
    // Knurled side dial.
    const dial = cylinder(palette.dark, 0.006, 0.006, 0.026, 0.092, z);
    dial.rotation.set(0, 0, Math.PI / 2);
    moving.sightY = 0.104;
  }
  function scope(z = 0.014) {
    const existing = new Set(root.children);
    for (const zz of [z - 0.055, z + 0.055]) {
      box(palette.dark, 0.026, 0.026, 0.02, 0, 0.081, zz);
      ring(palette.black, 0.021, 0.003, 0, 0.105, zz);
    }
    turned(
      palette.black,
      [
        [0.024, -0.155],
        [0.029, -0.155],
        [0.031, -0.143],
        [0.031, -0.105],
        [0.022, -0.075],
        [0.019, 0.08],
        [0.026, 0.103],
        [0.027, 0.127],
        [0.024, 0.144],
        [0.02, 0.144],
        [0.018, 0.09],
        [0.016, -0.08],
        [0.024, -0.12],
        [0.024, -0.155],
      ],
      0,
      0.105,
      z,
    );
    const eyepiece = ring(palette.black, 0.023, 0.003, 0, 0.105, z + 0.146);
    for (const zz of [z + 0.103, z + 0.111, z + 0.119, z + 0.127])
      ring(palette.rubber, 0.027, 0.001, 0, 0.105, zz);
    const lens = mesh(
      new T.CircleGeometry(0.019, 32),
      palette.glass,
      0,
      0.105,
      z + 0.143,
    );
    const elevation = cylinder(palette.dark, 0.012, 0.016, 0, 0.132, z - 0.012);
    elevation.rotation.x = 0;
    const windage = cylinder(
      palette.dark,
      0.01,
      0.014,
      0.025,
      0.105,
      z - 0.012,
    );
    windage.rotation.set(0, 0, Math.PI / 2);
    const horizontal = box(
      palette.reticle,
      0.012,
      0.00035,
      0.0004,
      0,
      0.105,
      z + 0.148,
    );
    const vertical = box(
      palette.reticle,
      0.00035,
      0.012,
      0.0004,
      0,
      0.105,
      z + 0.149,
    );
    horizontal.name = "optic-reticle";
    horizontal.renderOrder = vertical.renderOrder = 3;
    const keep = new Set([eyepiece, lens, horizontal, vertical]);
    moving.scopeOccluders = root.children.filter(
      (child) => !existing.has(child) && !keep.has(child),
    );
    moving.sightY = 0.105;
  }
  return {
    T,
    root,
    palette,
    moving,
    mesh,
    box,
    profile,
    turned,
    cylinder,
    ring,
    rail,
    barrel,
    ventedShroud,
    grip,
    stock,
    magazine,
    screws,
    bolt,
    reflex,
    scope,
  };
}
