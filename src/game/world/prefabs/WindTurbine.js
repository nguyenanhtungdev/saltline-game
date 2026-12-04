export function createWindTurbine(G, kit, options) {
  const { T, box, cyl, add, white, orange, ribMat, dynamic, updaters } = kit;
  const concrete = G.mats.get("concrete_dirty", {
    triplanar: true,
    scale: 1,
  });
  const { x, z } = options;
  box(concrete, 3, 0.3, 3, x, 0, z);
  cyl(ribMat, 0.2, 15, x, 0.3, z, 12);
  const nacelle = add(new T.SphereGeometry(1, 12, 8), white, x, 15.3, z);
  nacelle.scale.set(0.65, 0.65, 1.5);
  const rotor = new T.Group();
  rotor.name = "polar-wind-turbine";
  rotor.position.set(x, 15.3, z + 1.5);
  dynamic.add(rotor);
  for (let n = 0; n < 3; n++) {
    const shape = new T.Shape();
    shape.moveTo(-0.13, 0.35);
    shape.lineTo(0.27, 1.1);
    shape.lineTo(0.12, 5.1);
    shape.lineTo(-0.05, 5.25);
    shape.closePath();
    const blade = new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth: 0.07,
        bevelEnabled: false,
      }),
      white,
    );
    blade.rotation.z = (n * Math.PI * 2) / 3;
    blade.castShadow = true;
    rotor.add(blade);
  }
  add(new T.SphereGeometry(0.25, 12, 8), orange, 0, 0, 0.12, rotor);
  updaters.push((dt) => (rotor.rotation.z += dt * 0.52));
  G.physics.addBox([x - 0.4, 0, z - 0.4], [x + 0.4, 15, z + 0.4], {
    surface: "metal",
  });
}
