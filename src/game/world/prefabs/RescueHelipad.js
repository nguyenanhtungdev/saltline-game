export function createRescueHelipad(G, kit, options) {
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
  const ex = options.x,
    ez = options.z;
  const pad = cyl(dark, 6.1, 0.1, ex, 0, ez, 48);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, 512, 512);
  c.strokeStyle = "#92e1e8";
  c.lineWidth = 12;
  c.beginPath();
  c.arc(256, 256, 205, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = "#e7f6f9";
  c.font = "bold 210px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("H", 256, 267);
  c.font = "24px sans-serif";
  c.fillText("P3 / CỨU HỘ", 256, 420);
  const padTexture = new T.CanvasTexture(canvas);
  padTexture.colorSpace = T.SRGBColorSpace;
  const padMark = add(
    new T.PlaneGeometry(11.6, 11.6),
    new T.MeshBasicMaterial({
      map: padTexture,
      transparent: true,
      depthWrite: false,
    }),
    ex,
    0.111,
    ez,
  );
  padMark.rotation.x = -Math.PI / 2;
  padMark.castShadow = false;
  for (let n = 0; n < 8; n++) {
    const a = (n / 8) * Math.PI * 2;
    const light = add(
      new T.SphereGeometry(0.09, 8, 6),
      glow,
      ex + Math.cos(a) * 5.7,
      0.18,
      ez + Math.sin(a) * 5.7,
      dynamic,
    );
    light.castShadow = false;
  }
  const helicopter = new T.Group();
  helicopter.name = "rescue-helicopter";
  helicopter.position.set(ex, 0, ez + 0.3);
  dynamic.add(helicopter);
  const body = add(
    new T.SphereGeometry(1, 24, 16),
    white,
    0,
    2.1,
    0,
    helicopter,
  );
  body.scale.set(1.05, 1.05, 2.6);
  const cockpit = add(
    new T.SphereGeometry(1, 20, 12),
    glass,
    0,
    2.3,
    -1.9,
    helicopter,
  );
  cockpit.scale.set(0.91, 0.8, 1.1);
  const belly = add(
    new T.BoxGeometry(1.8, 0.15, 2.5),
    orange,
    0,
    1.3,
    -0.1,
    helicopter,
  );
  const tail = add(
    new T.ConeGeometry(0.4, 5.8, 12),
    white,
    0,
    2.45,
    4.15,
    helicopter,
  );
  tail.rotation.x = -Math.PI / 2;
  const fin = add(
    new T.BoxGeometry(0.12, 1.65, 1.25),
    orange,
    0,
    3.05,
    6.5,
    helicopter,
  );
  fin.rotation.x = 0.2;
  const stabilize = add(
    new T.BoxGeometry(3, 0.08, 0.65),
    dark,
    0,
    2.7,
    5.6,
    helicopter,
  );
  for (const x of [-1.1, 1.1]) {
    const ski = add(
      new T.CylinderGeometry(0.07, 0.07, 5.1, 10),
      dark,
      x,
      0.45,
      0,
      helicopter,
    );
    ski.rotation.x = Math.PI / 2;
    for (const z of [-1, 1.1]) {
      const strut = add(
        new T.CylinderGeometry(0.045, 0.045, 0.95, 8),
        dark,
        x * 0.85,
        0.9,
        z,
        helicopter,
      );
      strut.rotation.z = x * 0.25;
    }
    const door = add(
      new T.BoxGeometry(0.04, 1.25, 1.55),
      blue,
      x * 0.96,
      2.05,
      0.1,
      helicopter,
    );
    const window = add(
      new T.BoxGeometry(0.05, 0.57, 0.8),
      glass,
      x * 0.99,
      2.5,
      -0.1,
      helicopter,
    );
  }
  add(new T.CylinderGeometry(0.1, 0.1, 0.55, 12), dark, 0, 3.3, 0, helicopter);
  const rotor = new T.Group();
  rotor.position.set(0, 3.65, 0);
  helicopter.add(rotor);
  for (const a of [0, Math.PI / 2]) {
    const blade = add(
      new T.BoxGeometry(10.5, 0.045, 0.23),
      dark,
      0,
      0,
      0,
      rotor,
    );
    blade.rotation.y = a;
  }
  const tailRotor = new T.Group();
  tailRotor.position.set(0.25, 3, 6.5);
  helicopter.add(tailRotor);
  for (const a of [0, Math.PI / 2]) {
    const blade = add(
      new T.BoxGeometry(0.04, 1.7, 0.1),
      dark,
      0,
      0,
      0,
      tailRotor,
    );
    blade.rotation.x = a;
  }
  updaters.push((dt) => {
    rotor.rotation.y += dt * 11;
    tailRotor.rotation.x += dt * 18;
  });
  G.physics.addBox([ex - 1, 1.25, ez - 1.4], [ex + 1, 3.2, ez + 2.2], {
    surface: "metal",
  });
}
