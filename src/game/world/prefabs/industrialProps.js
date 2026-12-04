export function createIndustrialProps(G, kit) {
  const { T, box, cyl, beam, label, dark, ribMat, yellow, prop, cover } = kit;
  function sign(text, x, z, yaw = 0) {
    const board = box(dark, 3.3, 0.7, 0.09, x, 1.9, z, false);
    board.rotation.y = yaw;
    for (const dx of [-1.3, 1.3])
      cyl(
        ribMat,
        0.045,
        2.5,
        x + Math.cos(yaw) * dx,
        0,
        z - Math.sin(yaw) * dx,
        8,
      );
    const face = label(
      text,
      x + Math.sin(yaw) * 0.06,
      2.23,
      z + Math.cos(yaw) * 0.06,
      0.23,
    );
    face.rotation.y = yaw;
  }
  function rail(a, b) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      count = Math.ceil(len / 1.6);
    for (let i = 0; i <= count; i++) {
      const f = i / count;
      cyl(
        yellow,
        0.035,
        1.1,
        a[0] + (b[0] - a[0]) * f,
        0,
        a[1] + (b[1] - a[1]) * f,
        8,
      );
    }
    for (const y of [0.55, 1.05])
      beam([a[0], y, a[1]], [b[0], y, b[1]], 0.025, yellow);
  }
  function stack(x, z, n = 3) {
    prop("pallet_stack", x, z);
    prop("tarp_cargo", x + 2.1, z + 0.15);
    prop("crate_stack", x, z + 2.2);
    if (n > 2) prop("ibc_tote", x + 2.2, z + 2.1);
    cover.push([x - 1.2, z + 1]);
  }
  return {
    sign,
    rail,
    stack,
  };
}
