export function createOutcrop(G, kit, options) {
  const { T, add, ice, rng } = kit;
  const { x, z, w, h, d, collide = true, detail = 3 } = options;
  const geo = new T.IcosahedronGeometry(1, detail),
    p = geo.attributes.position,
    colors = new Float32Array(p.count * 3);
  for (let n = 0; n < p.count; n++) {
    const xx = p.getX(n),
      yy = p.getY(n),
      zz = p.getZ(n),
      warp =
        1 +
        0.07 * Math.sin(xx * 13 + zz * 8) +
        0.035 * Math.cos(yy * 17 + xx * 9);
    p.setXYZ(n, xx * warp, yy * warp, zz * warp);
    const cap = Math.max(0, Math.min(1, (yy - 0.05) * 2.6));
    colors[n * 3] = 0.48 + cap * 0.46;
    colors[n * 3 + 1] = 0.57 + cap * 0.39;
    colors[n * 3 + 2] = 0.65 + cap * 0.31;
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // Icosahedra duplicate vertices at face boundaries. Weld their shading normals
  // after displacement so these are weathered outcrops rather than flat polygons.
  // Icosahedra duplicate vertices at face boundaries. Weld their shading normals
  // after displacement so these are weathered outcrops rather than flat polygons.
  const normals = geo.attributes.normal,
    sums = new Map(),
    keys = [];
  for (let n = 0; n < p.count; n++) {
    const key = [p.getX(n), p.getY(n), p.getZ(n)]
      .map((v) => Math.round(v * 1e5))
      .join(",");
    keys.push(key);
    const v = sums.get(key) || new T.Vector3();
    v.x += normals.getX(n);
    v.y += normals.getY(n);
    v.z += normals.getZ(n);
    sums.set(key, v);
  }
  for (const v of sums.values()) v.normalize();
  for (let n = 0; n < p.count; n++) {
    const v = sums.get(keys[n]);
    normals.setXYZ(n, v.x, v.y, v.z);
  }
  const m = add(geo, ice, x, h * 0.37, z);
  m.scale.set(w / 2, h / 1.5, d / 2);
  m.rotation.y = rng() * Math.PI;
  if (collide)
    G.physics.addBox(
      [x - w * 0.36, 0, z - d * 0.36],
      [x + w * 0.36, h * 0.8, z + d * 0.36],
      {
        surface: "concrete",
      },
    );
}
