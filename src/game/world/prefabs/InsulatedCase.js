export function createInsulatedCase(G, kit, options) {
  const { box, label, dark, white, snow, blue } = kit;
  const { x, z, w = 1.8, h = 1.05, mat = blue } = options;
  box(mat, w, h, 1.2, x, 0, z);
  box(dark, w + 0.04, 0.09, 1.24, x, h - 0.09, z, false);
  for (const dx of [-w * 0.32, w * 0.32])
    box(white, 0.11, h, 1.22, x + dx, 0, z, false);
  label("P3", x, h * 0.5, z + 0.61, 0.21);
  box(snow, w * 0.85, 0.05, 1, x, h, z, false);
}
