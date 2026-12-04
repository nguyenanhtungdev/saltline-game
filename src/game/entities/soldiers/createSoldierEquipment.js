import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Fit equipment in metre-space, then bind it to the existing animated skeleton. */
export function addSoldierEquipment(template, profile) {
  const bones = {};
  template.traverse((o) => {
    if (o.isBone) bones[o.name.replace("mixamorig", "")] = o;
  });
  const armor = new MeshStandardMaterial({
    color: profile.color,
    roughness: 0.55,
    metalness: 0.3,
  });
  const dark = new MeshStandardMaterial({
    color: 0x283238,
    roughness: 0.85,
    metalness: 0.08,
  });
  const metal = new MeshStandardMaterial({
    color: 0x8d9ca3,
    roughness: 0.36,
    metalness: 0.72,
  });
  const glow = new MeshStandardMaterial({
    color: profile.accent,
    emissive: profile.accent,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.35,
  });
  const cloth = new MeshStandardMaterial({
    color: profile.color,
    roughness: 0.97,
    side: DoubleSide,
  });
  const part = (geometry, material, pos, parent) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.fromArray(pos);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, material, size, pos, radius = 0.025) =>
    part(
      new RoundedBoxGeometry(
        ...size,
        2,
        Math.min(radius, ...size.map((x) => x / 3)),
      ),
      material,
      pos,
      parent,
    );
  const mounted = (boneName, name, build) => {
    const root = new Group();
    root.name = `equipment-${name}`;
    template.add(root);
    build(root);
    template.updateMatrixWorld(true);
    bones[boneName].attach(root);
  };
  const p = profile.id;
  if (p === "assault") {
    mounted("Spine2", "assault-radio", (r) => {
      box(r, dark, [0.18, 0.25, 0.09], [0.05, 1.35, -0.18]);
      const antenna = part(
        new CylinderGeometry(0.003, 0.004, 0.21, 6),
        metal,
        [0.1, 1.56, -0.2],
        r,
      );
      antenna.rotation.z = -0.08;
    });
  }
  if (p === "scout") {
    mounted("Head", "scout-optics", (r) => {
      box(r, dark, [0.25, 0.075, 0.065], [0, 1.7, 0.098], 0.02);
      for (const x of [-0.065, 0.065]) {
        const lens = part(
          new CylinderGeometry(0.029, 0.033, 0.045, 16),
          metal,
          [x, 1.7, 0.147],
          r,
        );
        lens.rotation.x = Math.PI / 2;
        const glass = part(
          new CylinderGeometry(0.023, 0.023, 0.003, 16),
          glow,
          [x, 1.7, 0.172],
          r,
        );
        glass.rotation.x = Math.PI / 2;
      }
    });
    mounted("Spine2", "scout-recon-pack", (r) => {
      box(r, dark, [0.22, 0.28, 0.12], [0, 1.34, -0.2]);
      box(r, armor, [0.18, 0.16, 0.035], [0, 1.35, -0.276]);
      for (const x of [-0.085, 0.085])
        part(
          new CylinderGeometry(0.003, 0.005, 0.32, 6),
          metal,
          [x, 1.63, -0.23],
          r,
        );
    });
  }
  if (p === "breacher" || p === "heavy") {
    const heavy = p === "heavy";
    mounted("Spine2", `${p}-chest-armor`, (r) => {
      box(r, dark, [heavy ? 0.44 : 0.38, 0.3, 0.11], [0, 1.32, 0.075]);
      box(r, armor, [heavy ? 0.4 : 0.34, 0.22, 0.065], [0, 1.36, 0.15]);
      box(r, glow, [0.1, 0.012, 0.008], [0, 1.42, 0.186], 0.002);
      if (!heavy)
        for (let n = 0; n < 6; n++) {
          const shell = part(
            new CylinderGeometry(0.012, 0.012, 0.073, 10),
            armor,
            [-0.12 + n * 0.046, 1.25, 0.158],
            r,
          );
          part(
            new CylinderGeometry(0.0125, 0.0125, 0.012, 10),
            metal,
            [shell.position.x, 1.285, 0.158],
            r,
          );
        }
    });
    for (const [side, sign] of [
      ["Left", 1],
      ["Right", -1],
    ]) {
      mounted(`${side}Arm`, `${p}-${side}-pauldron`, (r) => {
        const pad = box(
          r,
          armor,
          [heavy ? 0.2 : 0.15, heavy ? 0.17 : 0.12, 0.21],
          [sign * 0.255, 1.49, -0.025],
          0.045,
        );
        pad.rotation.z = sign * -0.22;
        box(r, dark, [0.13, 0.045, 0.17], [sign * 0.27, 1.4, -0.02]);
      });
      if (heavy)
        mounted(`${side}Leg`, `heavy-${side}-knee`, (r) => {
          box(r, armor, [0.15, 0.2, 0.095], [sign * 0.13, 0.55, 0.08], 0.035);
          box(
            r,
            metal,
            [0.09, 0.035, 0.015],
            [sign * 0.13, 0.57, 0.135],
            0.008,
          );
        });
    }
    mounted("Head", `${p}-face-guard`, (r) => {
      box(
        r,
        armor,
        [heavy ? 0.29 : 0.26, 0.048, 0.095],
        [0, 1.765, 0.06],
        0.02,
      );
      for (const x of [-0.12, 0.12])
        box(r, armor, [0.045, 0.14, 0.08], [x, 1.65, 0.07], 0.018);
      box(r, dark, [0.21, 0.06, 0.065], [0, 1.61, 0.085], 0.018);
    });
    if (heavy)
      mounted("Spine2", "heavy-power-pack", (r) => {
        box(r, dark, [0.32, 0.38, 0.15], [0, 1.31, -0.21]);
        for (const x of [-0.105, 0.105]) {
          part(
            new CylinderGeometry(0.049, 0.049, 0.29, 16),
            metal,
            [x, 1.33, -0.29],
            r,
          );
          for (const y of [1.23, 1.3, 1.37, 1.44])
            box(r, glow, [0.052, 0.014, 0.015], [x, y, -0.34], 0.004);
        }
      });
  }
  if (p === "marksman") {
    mounted("Head", "marksman-hood", (r) => {
      const hood = part(
        new SphereGeometry(0.175, 24, 16, Math.PI, Math.PI),
        cloth,
        [0, 1.68, -0.035],
        r,
      );
      hood.scale.set(1, 1.06, 1.05);
      box(r, dark, [0.12, 0.03, 0.04], [-0.055, 1.71, 0.122], 0.009);
      box(r, glow, [0.04, 0.015, 0.004], [-0.055, 1.71, 0.145], 0.003);
    });
    mounted("Spine2", "marksman-shoulder-cape", (r) => {
      const positions = [],
        indices = [],
        rows = 8,
        cols = 24;
      for (let y = 0; y <= rows; y++)
        for (let x = 0; x <= cols; x++) {
          const v = y / rows,
            a = Math.PI / 2 + (x / cols) * Math.PI;
          const radius =
            0.24 + 0.08 * Math.sin(v * Math.PI) + 0.015 * Math.cos(x * 1.4);
          positions.push(
            Math.sin(a) * radius,
            1.51 - v * (0.42 + 0.07 * Math.cos(a * 3)),
            Math.cos(a) * (radius * 0.72) - 0.065,
          );
          if (y < rows && x < cols) {
            const i = y * (cols + 1) + x;
            indices.push(
              i,
              i + cols + 1,
              i + 1,
              i + 1,
              i + cols + 1,
              i + cols + 2,
            );
          }
        }
      const geo = new BufferGeometry();
      geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      part(geo, cloth, [0, 0, 0], r);
      box(r, dark, [0.17, 0.2, 0.1], [0.04, 1.3, -0.21]);
    });
  }
  template.updateMatrixWorld(true);
}
