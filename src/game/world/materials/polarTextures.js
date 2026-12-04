import * as THREE from "three";
import { createRandom } from "../../core/random.js";
function polarNoiseTexture(kind) {
  const T = THREE,
    size = 256,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d"),
    data = c.createImageData(size, size),
    rng = createRandom(1361);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const wave = Math.sin(x * 0.11 + Math.sin(y * 0.04) * 3) * 0.5 + 0.5;
      const noise = rng();
      if (kind === "normal") {
        data.data[index] = 128 + (noise - 0.5) * 18;
        data.data[index + 1] =
          128 + Math.cos(x * 0.11 + Math.sin(y * 0.04) * 3) * 8;
        data.data[index + 2] = 254;
      } else {
        const value = 218 + noise * 24 + wave * 12;
        data.data[index] = value * 0.94;
        data.data[index + 1] = value * 0.97;
        data.data[index + 2] = value;
      }
      data.data[index + 3] = 255;
    }
  c.putImageData(data, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(30, 30);
  texture.colorSpace = kind === "normal" ? T.NoColorSpace : T.SRGBColorSpace;
  return texture;
}
function polarPanelTexture() {
  const T = THREE,
    size = 512,
    rng = createRandom(419),
    height = new Float32Array(size * size);
  const color = new Uint8Array(size * size * 4),
    rough = new Uint8Array(color.length),
    normal = new Uint8Array(color.length);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x,
        i = pixel * 4,
        n = rng(),
        seam = Math.min(x, y, size - 1 - x, size - 1 - y);
      const screw =
        [18, size - 19].some((v) => Math.abs(x - v) < 3) &&
        [18, size - 19].some((v) => Math.abs(y - v) < 3);
      const stain =
        (Math.sin(x * 0.03 + 4) * 0.5 + 0.5) * Math.exp(-y / 70) * 0.05;
      const value =
        (seam < 2 ? 90 : seam < 5 ? 214 : 239) +
        (n - 0.5) * 6 -
        stain * 255 -
        (screw ? 95 : 0);
      color[i] = value * 0.98;
      color[i + 1] = value * 0.99;
      color[i + 2] = value;
      color[i + 3] = 255;
      const r = 185 + n * 40 + stain * 80;
      rough[i] = rough[i + 1] = rough[i + 2] = r;
      rough[i + 3] = 255;
      height[pixel] =
        (seam < 2 ? -0.9 : seam < 5 ? -0.15 : 0) +
        (n - 0.5) * 0.028 -
        (screw ? 0.6 : 0);
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4,
        dx =
          (height[y * size + ((x + 1) % size)] -
            height[y * size + ((x + size - 1) % size)]) *
          0.8,
        dy =
          (height[((y + 1) % size) * size + x] -
            height[((y + size - 1) % size) * size + x]) *
          0.8,
        len = Math.hypot(dx, dy, 1);
      normal[i] = 128 - (dx / len) * 127;
      normal[i + 1] = 128 - (dy / len) * 127;
      normal[i + 2] = 128 + 127 / len;
      normal[i + 3] = 255;
    }
  const texture = (data, space) => {
    const t = new T.DataTexture(data, size, size);
    t.colorSpace = space;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(1 / 1.65, 1 / 2.8);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  return {
    color: texture(color, T.SRGBColorSpace),
    roughness: texture(rough, T.NoColorSpace),
    normal: texture(normal, T.NoColorSpace),
  };
}
export { polarNoiseTexture, polarPanelTexture };
