export function createResearchModule(G, kit, options) {
  const {
    T,
    box,
    add,
    label,
    white,
    dark,
    blue,
    snow,
    glass,
    glow,
    interiors,
    dynamic,
  } = kit;
  const {
    x0,
    x1,
    z0,
    z1,
    h,
    name,
    accent,
    through = false,
    furnish = true,
  } = options;
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    w = x1 - x0,
    d = z1 - z0;
  box(dark, w, 0.08, d, cx, 0, cz);
  function wallX(x, zStart, zEnd) {
    const length = zEnd - zStart,
      center = (zStart + zEnd) / 2;
    box(accent, 0.24, 1.3, length, x, 0.08, center);
    box(accent, 0.24, h - 3.1, length, x, 3.1, center);
    box(glass, 0.12, 1.7, length - 0.12, x, 1.35, center);
    for (let z = zStart + 0.1; z < zEnd; z += 2)
      box(dark, 0.35, 1.8, 0.09, x, 1.3, z);
    // Window collision includes the panes but preserves all door openings.
    G.physics.addBox([x - 0.15, 0, zStart], [x + 0.15, h, zEnd], {
      surface: "metal",
    });
    for (const y of [1.25, 3.06])
      box(white, 0.42, 0.12, length + 0.18, x, y, center, false);
    for (const z of [zStart, zEnd])
      box(white, 0.42, 1.9, 0.13, x, 1.25, z, false);
  }
  function wallZ(z, start, end) {
    const length = end - start,
      mid = (start + end) / 2;
    box(accent, length, 1.55, 0.24, mid, 0.08, z);
    box(accent, length, h - 3.18, 0.24, mid, 3.18, z);
    box(glass, length - 0.12, 1.5, 0.1, mid, 1.63, z);
    for (const y of [1.53, 3.13])
      box(white, length + 0.12, 0.11, 0.42, mid, y, z, false);
    for (let x = start + 0.05; x < end; x += 1.8)
      box(dark, 0.12, 1.62, 0.36, x, 1.56, z, false);
    box(dark, 0.12, 1.62, 0.36, end - 0.05, 1.56, z, false);
    G.physics.addBox([start, 0, z - 0.16], [end, h, z + 0.16], {
      surface: "metal",
    });
  }
  wallX(x0, z0, through ? cz - 2 : z1);
  if (through) wallX(x0, cz + 2, z1);
  wallX(x1, z0, cz - 2);
  wallX(x1, cz + 2, z1);
  if (through) {
    wallZ(z0, x0, x1);
    wallZ(z1, x0, x1);
  } else {
    wallZ(z0, x0, x1);
    wallZ(z1, x0, cx - 2.3);
    wallZ(z1, cx + 2.3, x1);
    box(accent, 4.6, h - 3.4, 0.26, cx, 3.48, z1);
  }
  for (const x of [x0 + 0.12, x1 - 0.12])
    for (const z of [z0 + 0.12, z1 - 0.12])
      box(accent, 0.45, h, 0.45, x, 0.08, z);
  for (const z of [z0, z1]) {
    box(dark, w + 0.3, 0.27, 0.45, cx, 0.08, z, false);
    for (let x = x0 + 0.5; x < x1; x += 3.1) {
      box(dark, 0.48, 0.36, 0.8, x, 0, z, false);
      for (const dz of [-0.28, 0.28])
        add(new T.SphereGeometry(0.045, 6, 4), white, x, 0.39, z + dz);
    }
  }
  // Panel joints, structural rails and fasteners keep large white walls readable.
  // Panel joints, structural rails and fasteners keep large white walls readable.
  for (const z of [z0 - 0.14, z1 + 0.14]) {
    box(dark, w, 0.12, 0.09, cx, 0.35, z, false);
    box(dark, w, 0.1, 0.09, cx, h - 0.18, z, false);
    for (let x = x0 + 1; x < x1 - 0.5; x += 2) {
      if (z > cz && !through && x > cx - 2.5 && x < cx + 2.5) continue;
      box(accent, 0.055, h - 0.7, 0.055, x, 0.55, z, false);
      for (const y of [0.7, h - 0.5])
        add(new T.SphereGeometry(0.035, 6, 4), dark, x, y, z + 0.035);
    }
  }
  box(dark, w + 0.7, 0.2, d + 0.7, cx, h + 0.08, cz);
  box(snow, w + 0.8, 0.18, d + 0.8, cx, h + 0.28, cz, false);
  for (let n = 0; n < 2; n++) {
    box(dark, 1.5, 0.55, 1.1, cx - 3 + n * 5, h + 0.45, cz);
    box(snow, 1.6, 0.08, 1.2, cx - 3 + n * 5, h + 1, cz, false);
    for (let vent = 0; vent < 7; vent++)
      box(
        white,
        1.2,
        0.035,
        0.025,
        cx - 3 + n * 5,
        h + 0.53 + vent * 0.055,
        cz + 0.56,
        false,
      );
  }
  if (through) {
    for (const x of [x0 - 0.18, x1 + 0.18]) {
      box(accent, 0.18, 3.6, 0.25, x, 0.08, cz - 2);
      box(accent, 0.18, 3.6, 0.25, x, 0.08, cz + 2);
      box(accent, 0.18, 0.26, 4.5, x, 3.65, cz, false);
      add(new T.BoxGeometry(0.04, 0.08, 3.8), glow, x, 3.45, cz);
    }
    label(name, cx, 3.55, z1 + 0.14, 0.42);
  } else {
    for (const x of [cx - 2.3, cx + 2.3])
      box(accent, 0.25, 3.55, 0.3, x, 0.08, z1 + 0.1);
    box(accent, 5.2, 0.6, 0.35, cx, 3.6, z1 + 0.1, false);
    label(name, cx, 3.9, z1 + 0.29, 0.39);
    add(new T.BoxGeometry(3.8, 0.06, 0.06), glow, cx, 3.4, z1 + 0.22);
  }
  if (furnish)
    for (const x of [cx - 4, cx + 4]) {
      box(blue, 2.2, 1.1, 0.65, x, 0.08, z0 + 1);
      box(dark, 2.3, 0.09, 0.8, x, 1.18, z0 + 1, false);
      box(dark, 1, 0.65, 0.08, x, 1.3, z0 + 1.15, false);
      add(new T.PlaneGeometry(0.87, 0.51), glow, x, 1.63, z0 + 1.2);
    }
  if (furnish) box(white, 2.5, 0.95, 1.3, cx - 4, 0.08, cz + 2);
  label("NGHIÊN CỨU / P3", cx, h - 0.7, z0 - 0.14, 0.28);
  // Wind-built snow banks collect against the foundations.
  // Wind-built snow banks collect against the foundations.
  for (const x of [x0 + 1, x1 - 1])
    for (const z of [z0 + 1, z1 - 1]) {
      const bank = add(new T.SphereGeometry(1, 16, 8), snow, x, 0.04, z);
      bank.scale.set(1.5, 0.23, 1.2);
    }
  const light = new T.PointLight(0x92dfff, 26, 12, 2);
  light.position.set(cx, h - 0.5, cz);
  dynamic.add(light);
  add(new T.BoxGeometry(3, 0.045, 0.3), glow, cx, h - 0.12, cz);
  interiors.push({
    min: new T.Vector3(x0, 0, z0),
    max: new T.Vector3(x1, h + 0.5, z1),
  });
}
