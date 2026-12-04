import * as THREE from "three";
import { createRandom } from "../../../core/random.js";
import { polarNoiseTexture } from "../../materials/polarTextures.js";
function createPolarBackdrop(G) {
  const T = THREE,
    root = new T.Group(),
    rng = createRandom(1279);
  root.name = "polar-mountain-range";
  const detail = polarNoiseTexture("snow");
  detail.repeat.set(5, 5);
  const material = new T.MeshStandardMaterial({
    map: detail,
    roughness: 0.96,
    vertexColors: true,
  });
  for (let n = 0; n < 22; n++) {
    const angle = (n / 22) * Math.PI * 2,
      radius = 160 + rng() * 120,
      height = 19 + rng() * 43;
    const width = 90 + rng() * 65,
      depth = 85 + rng() * 50,
      phase = rng() * 6;
    const geo = new T.PlaneGeometry(width, depth, 30, 26).rotateX(-Math.PI / 2),
      p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        z = p.getZ(k),
        nx = x / (width * 0.5),
        nz = z / (depth * 0.5);
      const warpedX = nx + Math.sin(nz * 4 + phase) * 0.16;
      const base = Math.max(0, 1 - Math.sqrt(warpedX * warpedX + nz * nz));
      const ridge =
        Math.sin(x * 0.14 + phase) * Math.cos(z * 0.13) * 3 +
        Math.sin(x * 0.37 - z * 0.11) * 1.2;
      p.setY(k, Math.pow(base, 0.9) * height + ridge * base);
    }
    geo.computeVertexNormals();
    const normals = geo.attributes.normal,
      colors = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const snowCover = Math.min(
        1,
        Math.max(
          0,
          (normals.getY(k) - 0.42) * 2.8 + (p.getY(k) / height) * 0.35,
        ),
      );
      colors[k * 3] = 0.39 + snowCover * 0.56;
      colors[k * 3 + 1] = 0.46 + snowCover * 0.51;
      colors[k * 3 + 2] = 0.54 + snowCover * 0.45;
    }
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(Math.cos(angle) * radius, -0.1, Math.sin(angle) * radius);
    mesh.rotation.y = angle + phase;
    root.add(mesh);
  }
  G.scene.add(root);
  return {
    root,
    update() {},
    stats: {
      mountains: 22,
    },
    colliders: [],
  };
}
export { createPolarBackdrop };
