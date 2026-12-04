import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Metre-scaled reusable models; shared geometry/materials survive actor pooling. */
export function createEquipmentModels() {
  const materials = {
    steel: new T.MeshStandardMaterial({
      color: 0xbac7d0,
      metalness: 0.88,
      roughness: 0.25,
    }),
    edge: new T.MeshStandardMaterial({
      color: 0xf1f7ff,
      metalness: 0.94,
      roughness: 0.16,
    }),
    rubber: new T.MeshStandardMaterial({ color: 0x323d40, roughness: 0.84 }),
    olive: new T.MeshStandardMaterial({
      color: 0x7e8b58,
      metalness: 0.35,
      roughness: 0.58,
    }),
    smoke: new T.MeshStandardMaterial({
      color: 0xc6c8b7,
      metalness: 0.45,
      roughness: 0.48,
    }),
    yellow: new T.MeshStandardMaterial({
      color: 0xd8ba64,
      metalness: 0.25,
      roughness: 0.5,
    }),
    dark: new T.MeshStandardMaterial({
      color: 0x414b50,
      metalness: 0.7,
      roughness: 0.4,
    }),
  };
  const templates = {};
  function mesh(root, geometry, material, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geometry, materials[material]);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  }
  const knife = new T.Group();
  knife.name = "mora-field-knife";
  // Diamond cross-section: real cutting edges, central ridge and tapered point.
  const vertices = [],
    indices = [];
  for (const [y, w, depth] of [
    [0.025, 0.022, 0.0045],
    [0.13, 0.019, 0.004],
    [0.215, 0, 0.0001],
  ])
    vertices.push(-w, y, 0, 0, y, depth, w, y, 0, 0, y, -depth);
  for (let row = 0; row < 2; row++)
    for (let side = 0; side < 4; side++) {
      const a = row * 4 + side,
        b = row * 4 + ((side + 1) % 4);
      indices.push(a, b, a + 4, b, b + 4, a + 4);
    }
  const blade = new T.BufferGeometry();
  blade.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  blade.setIndex(indices);
  blade.computeVertexNormals();
  mesh(knife, blade, "steel");
  mesh(
    knife,
    new RoundedBoxGeometry(0.043, 0.108, 0.031, 3, 0.01),
    "rubber",
    0,
    -0.045,
  );
  for (let i = 0; i < 7; i++)
    mesh(
      knife,
      new T.TorusGeometry(0.021, 0.0015, 4, 14).rotateX(Math.PI / 2),
      "dark",
      0,
      -0.085 + i * 0.013,
    ).scale.z = 0.7;
  mesh(
    knife,
    new RoundedBoxGeometry(0.078, 0.012, 0.035, 3, 0.004),
    "dark",
    0,
    0.018,
  );
  mesh(
    knife,
    new T.CylinderGeometry(0.019, 0.017, 0.01, 16),
    "steel",
    0,
    -0.104,
  );
  templates.knife = knife;
  for (const kind of ["frag", "smoke"]) {
    const root = new T.Group();
    root.name = kind === "frag" ? "m67-fragmentation" : "m18-smoke-canister";
    if (kind === "frag") {
      mesh(root, new T.SphereGeometry(0.046, 24, 18), "olive").scale.y = 1.12;
      for (const y of [-0.022, 0, 0.022]) {
        const r = Math.sqrt(0.046 ** 2 - (y / 1.12) ** 2);
        mesh(
          root,
          new T.TorusGeometry(r, 0.0009, 4, 32).rotateX(Math.PI / 2),
          "dark",
          0,
          y,
        );
      }
      mesh(
        root,
        new T.TorusGeometry(0.037, 0.0028, 6, 28).rotateX(Math.PI / 2),
        "yellow",
        0,
        0.031,
      );
    } else {
      mesh(root, new T.CylinderGeometry(0.037, 0.037, 0.115, 24), "smoke");
      for (const y of [-0.052, 0.052])
        mesh(
          root,
          new T.TorusGeometry(0.037, 0.002, 6, 24).rotateX(Math.PI / 2),
          "steel",
          0,
          y,
        );
      mesh(
        root,
        new T.CylinderGeometry(0.0376, 0.0376, 0.022, 24),
        "yellow",
        0,
        -0.012,
      );
      for (let i = 0; i < 3; i++)
        mesh(
          root,
          new RoundedBoxGeometry(0.036, 0.002, 0.001, 1, 0.0004),
          "dark",
          0,
          0.01 + i * 0.007,
          0.0372,
        );
    }
    mesh(
      root,
      new T.CylinderGeometry(0.016, 0.021, 0.016, 16),
      "dark",
      0,
      0.061,
    );
    const lever = mesh(
      root,
      new RoundedBoxGeometry(0.017, 0.103, 0.006, 2, 0.002),
      "steel",
      0.037,
      0.022,
    );
    lever.rotation.z = 0.23;
    const pin = mesh(
      root,
      new T.TorusGeometry(0.018, 0.002, 6, 24),
      "steel",
      -0.025,
      0.064,
    );
    pin.name = "safety-ring";
    templates[kind] = root;
  }
  const resources = new T.Group();
  resources.name = "equipment-resources";
  resources.visible = false;
  resources.add(...Object.values(templates));
  return {
    resources,
    create(kind) {
      return templates[kind].clone(true);
    },
  };
}
