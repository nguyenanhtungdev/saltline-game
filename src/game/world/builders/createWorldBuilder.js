import * as THREE from "three";
import { createBeveledBoxGeometry } from "../../core/math.js";

/** Geometry, shading and collisions use the same dimensions and world units. */
export function createWorldBuilder(
  context,
  { geometryRoot, dynamic, palette },
) {
  const { dark, blue, glow } = palette;
  function add(geometry, material, x, y, z, parent = geometryRoot) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function box(material, w, h, d, x, y, z, collide = true) {
    const mesh = add(
      createBeveledBoxGeometry(w, h, d, Math.min(0.045, w / 8, h / 8, d / 8)),
      material,
      x,
      y + h / 2,
      z,
    );
    if (collide)
      context.physics.addBox(
        [x - w / 2, y, z - d / 2],
        [x + w / 2, y + h, z + d / 2],
        {
          surface: "metal",
        },
      );
    return mesh;
  }
  function cyl(material, r, h, x, y, z, segments = 20) {
    return add(
      new THREE.CylinderGeometry(r, r, h, segments),
      material,
      x,
      y + h / 2,
      z,
    );
  }
  function beam(a, b, r = 0.04, material = dark) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b);
    const mesh = add(
      new THREE.CylinderGeometry(r, r, start.distanceTo(end), 8),
      material,
      0,
      0,
      0,
    );
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    );
    return mesh;
  }
  function label(text, x, y, z, height = 0.35, facing = "z+", color = "white") {
    const result = context.mats.label(text, {
      color,
      font: "stencil",
      distress: 0.08,
    });
    const mesh = add(
      new THREE.PlaneGeometry(height * (result.aspect || 4), height),
      result.material,
      x,
      y,
      z,
    );
    mesh.castShadow = false;
    if (facing === "x-") mesh.rotation.y = -Math.PI / 2;
    if (facing === "x+") mesh.rotation.y = Math.PI / 2;
    if (facing === "y+") mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }
  function lamp(x, z, h = 3.5) {
    box(dark, 0.12, h, 0.12, x, 0, z);
    box(blue, 0.55, 0.15, 0.45, x, h, z, false);
    add(new THREE.BoxGeometry(0.45, 0.035, 0.32), glow, x, h - 0.03, z);
    const light = new THREE.PointLight(0x8bdcff, 8, 7, 2);
    light.position.set(x, h - 0.15, z);
    dynamic.add(light);
  }
  return {
    add,
    box,
    cyl,
    beam,
    label,
    lamp,
    createBox({ material, size, position, collision = true }) {
      return box(material, ...size, ...position, collision);
    },
    createBeam({ from, to, radius = 0.04, material = dark }) {
      return beam(from, to, radius, material);
    },
  };
}
