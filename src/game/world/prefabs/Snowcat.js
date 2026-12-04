export function createSnowcat(G, kit, options) {
  const {
    T,
    box,
    add,
    cyl,
    dark,
    orange,
    blue,
    white,
    glass,
    snow,
    glow,
    warmGlow,
    ribMat,
    dynamic,
    updaters,
  } = kit;
  const vx = options.x,
    vz = options.z;
  box(dark, 2.5, 0.5, 4.4, vx, 0.65, vz, false);
  for (const side of [-1, 1]) {
    const x = vx + side * 1.36;
    box(dark, 0.65, 0.68, 4.5, x, 0.24, vz, false);
    for (let z = -1.65; z < 1.9; z += 0.68) {
      const wheel = add(
        new T.CylinderGeometry(0.39, 0.39, 0.69, 16),
        dark,
        x,
        0.69,
        vz + z,
      );
      wheel.rotation.z = Math.PI / 2;
      const hub = add(
        new T.CylinderGeometry(0.16, 0.16, 0.72, 12),
        white,
        x,
        0.69,
        vz + z,
      );
      hub.rotation.z = Math.PI / 2;
    }
    for (let z = -2.12; z < 2.2; z += 0.23)
      for (const y of [0.2, 1.08])
        box(ribMat, 0.75, 0.075, 0.13, x, y, vz + z, false);
    for (const z of [-2.2, 2.2])
      for (let a = -Math.PI / 2; a <= Math.PI / 2; a += Math.PI / 6) {
        const tread = box(
          ribMat,
          0.75,
          0.09,
          0.16,
          x,
          0.64 + Math.sin(a) * 0.44,
          vz + z + Math.cos(a) * 0.25 * Math.sign(z),
          false,
        );
        tread.rotation.x = -a;
      }
  }
  box(orange, 2.32, 1.65, 2.2, vx, 1.12, vz - 1, false);
  box(dark, 2.1, 0.9, 0.06, vx, 1.74, vz - 2.13, false);
  box(glass, 1.9, 0.74, 0.07, vx, 1.81, vz - 2.17, false);
  box(white, 0.055, 0.82, 0.09, vx, 1.77, vz - 2.2, false);
  for (const side of [-1, 1]) {
    box(dark, 0.06, 0.84, 1.45, vx + side * 1.18, 1.76, vz - 1.1, false);
    box(glass, 0.075, 0.68, 1.28, vx + side * 1.2, 1.84, vz - 1.1, false);
    box(white, 0.09, 0.045, 0.32, vx + side * 1.22, 1.55, vz - 0.6, false);
    box(dark, 0.38, 0.09, 1.6, vx + side * 1.29, 1.08, vz - 0.8, false);
    const lamp = add(
      new T.CylinderGeometry(0.15, 0.15, 0.08, 12),
      warmGlow,
      vx + side * 0.85,
      1.47,
      vz - 2.2,
    );
    lamp.rotation.x = Math.PI / 2;
  }
  box(white, 2.5, 0.14, 2.4, vx, 2.77, vz - 1, false);
  box(dark, 2.3, 0.12, 1.75, vx, 1.15, vz + 1.15, false);
  for (const x of [vx - 1.1, vx + 1.1])
    box(dark, 0.07, 0.45, 1.7, x, 1.24, vz + 1.12, false);
  // Equipment sits on the bed, above the tracks.
  // Equipment sits on the bed, above the tracks.
  box(blue, 1.65, 0.72, 1.25, vx, 1.27, vz + 1.05, false);
  box(dark, 0.08, 0.75, 1.3, vx - 0.5, 1.25, vz + 1.05, false);
  box(dark, 0.08, 0.75, 1.3, vx + 0.5, 1.25, vz + 1.05, false);
  G.physics.addBox([vx - 1.75, 0, vz - 2.5], [vx + 1.75, 2.95, vz + 2.5], {
    surface: "metal",
  });
}
