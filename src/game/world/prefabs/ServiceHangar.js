export function createServiceHangar(G, kit, options) {
  const { T, box, add, beam, label, interiors, ribMat, dark, snow, warmGlow } =
    kit;
  const floor = G.mats.get("diamond_plate", {
      triplanar: true,
      scale: 2,
    }),
    yellow = G.mats.get("paint_yellow", {
      triplanar: true,
      scale: 2,
    });
  const { cx, cz, w, d, h, name, accent } = options;
  const x0 = cx - w / 2,
    x1 = cx + w / 2,
    z0 = cz - d / 2,
    z1 = cz + d / 2;
  box(floor, w, 0.1, d, cx, 0, cz);
  box(accent, 0.22, h, d, x0, 0.1, cz);
  box(accent, 0.22, h, d, x1, 0.1, cz);
  box(accent, w, h, 0.22, cx, 0.1, z0);
  for (const side of [-1, 1])
    box(accent, (w - 7) / 2, h, 0.22, cx + side * (w / 4 + 1.75), 0.1, z1);
  box(accent, 7, h - 4.1, 0.28, cx, 4.2, z1);
  for (const z of [z0, z1])
    for (const x of [x0 + 0.1, x1 - 0.1])
      box(dark, 0.2, h, 0.3, x, 0.1, z, false);
  const rise = 2,
    angle = Math.atan2(rise, w / 2),
    slope = Math.hypot(w / 2, rise);
  for (const side of [-1, 1]) {
    const roof = add(
      new T.BoxGeometry(slope + 0.45, 0.14, d + 0.8),
      ribMat,
      cx + (side * w) / 4,
      h + rise / 2 + 0.1,
      cz,
    );
    roof.rotation.z = -side * angle;
    const cap = add(
      new T.BoxGeometry(slope + 0.47, 0.1, d + 0.82),
      snow,
      cx + (side * w) / 4,
      h + rise / 2 + 0.23,
      cz,
    );
    cap.rotation.z = -side * angle;
  }
  // Gable faces close the space beneath the pitched roof.
  // Gable faces close the space beneath the pitched roof.
  const shape = new T.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  for (const z of [z0 - 0.01, z1 - 0.01])
    add(
      new T.ExtrudeGeometry(shape, {
        depth: 0.12,
        bevelEnabled: false,
      }),
      accent,
      cx,
      h + 0.1,
      z,
    );
  for (let z = z0 + 0.3; z <= z1; z += 3.2) {
    for (const side of [-1, 1]) {
      box(ribMat, 0.12, h, 0.14, cx + side * (w / 2 - 0.25), 0.1, z, false);
      beam(
        [cx + side * (w / 2 - 0.25), h, z],
        [cx, h + rise, z],
        0.065,
        ribMat,
      );
    }
  }
  // The roller door is rolled up; both visual geometry and collider leave 7m clear.
  // The roller door is rolled up; both visual geometry and collider leave 7m clear.
  const roller = add(
    new T.CylinderGeometry(0.25, 0.25, 7.4, 16),
    dark,
    cx,
    4.4,
    z1 + 0.2,
  );
  roller.rotation.z = Math.PI / 2;
  for (const x of [cx - 3.6, cx + 3.6])
    box(yellow, 0.15, 4.4, 0.3, x, 0, z1 + 0.15, false);
  label(name, cx, h - 0.55, z1 + 0.16, 0.43);
  add(new T.BoxGeometry(5, 0.08, 0.12), warmGlow, cx, 4.05, z1 + 0.17);
  for (const x of [x0 + 0.2, x1 - 0.2])
    for (let z = z0 + 0.6; z < z1 - 0.5; z += 2)
      box(accent, 0.045, h - 0.2, 0.06, x, 0.2, z, false);
  for (let x = x0 + 1; x < x1; x += 1.5)
    box(accent, 0.055, h - 0.3, 0.055, x, 0.2, z0 - 0.14, false);
  interiors.push({
    min: new T.Vector3(x0, 0, z0),
    max: new T.Vector3(x1, h + rise, z1),
  });
}
