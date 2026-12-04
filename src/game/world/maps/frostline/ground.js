import * as THREE from "three";
import { polarNoiseTexture } from "../../materials/polarTextures.js";
import { createPolarSnowfall } from "../../../systems/snow.js";
async function createPolarGround(G) {
  const T = THREE,
    root = new T.Group();
  root.name = "polar-snowfield";
  const snow = new T.MeshStandardMaterial({
    color: 0xcbd0cd,
    map: polarNoiseTexture("snow"),
    normalMap: polarNoiseTexture("normal"),
    normalScale: new T.Vector2(0.17, 0.17),
    roughness: 0.84,
    metalness: 0,
  });
  const tracks = createPolarTracks();
  snow.name = "wind-packed-snow";
  snow.onBeforeCompile = (shader) => {
    shader.uniforms.uPolarTracks = {
      value: tracks,
    };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vSnowWorld;",
      )
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvSnowWorld=(modelMatrix*vec4(transformed,1.0)).xyz;",
      );
    const noise = `
      varying vec3 vSnowWorld; uniform sampler2D uPolarTracks;
      float snHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float snNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(snHash(i),snHash(i+vec2(1,0)),f.x),mix(snHash(i+vec2(0,1)),snHash(i+vec2(1,1)),f.x),f.y);}
      float snTrack(vec2 p){vec2 uv=(p+vec2(76,64))/vec2(144,124);if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return 0.;return texture2D(uPolarTracks,uv).r;}
      float snHeight(vec2 p){float warp=snNoise(p*.22)*2.;float ripple=sin(p.x*5.3+p.y*2.2+warp)*.5+.5;return ripple*ripple*.019+snNoise(p*2.4)*.009-snTrack(p)*.038;}
    `;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + noise)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float snowTrack=snTrack(vSnowWorld.xz);
        float snowPatch=snNoise(vSnowWorld.xz*.42)*.6+snNoise(vSnowWorld.xz*2.8)*.4;
        diffuseColor.rgb*=mix(.77,1.07,snowPatch)*(1.-snowTrack*.13);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec2 sp=vSnowWorld.xz;float e=.035;
        vec2 dh=vec2(snHeight(sp+vec2(e,0))-snHeight(sp-vec2(e,0)),snHeight(sp+vec2(0,e))-snHeight(sp-vec2(0,e)))/(2.*e);
        vec3 snowN=normalize((viewMatrix*vec4(normalize(vec3(-dh.x,1.,-dh.y)),0.)).xyz);
        normal=normalize(mix(normal,snowN,.85));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor=clamp(.72+snowPatch*.2-snowTrack*.12,.48,.97);`,
      );
  };
  snow.customProgramCacheKey = () => "frostline-wind-snow-v2";
  const geometry = new T.PlaneGeometry(650, 650, 96, 96).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let n = 0; n < p.count; n++) {
    const x = p.getX(n),
      z = p.getZ(n),
      distance = Math.hypot(x, z);
    const edge = Math.max(0, Math.min(1, (distance - 105) / 55));
    p.setY(
      n,
      -0.03 +
        edge *
          (Math.sin(x * 0.06) * Math.cos(z * 0.05) * 3 +
            Math.sin(z * 0.11 + x * 0.03) * 1.4),
    );
  }
  geometry.computeVertexNormals();
  const surface = new T.Mesh(geometry, snow);
  surface.receiveShadow = true;
  root.add(surface);
  const weather = createPolarSnowfall(G, root);
  G.scene.add(root);
  return {
    root,
    dispose() {
      tracks.dispose();
    },
    isPuddle: () => false,
    wetnessAt: () => 0.01,
    puddleDepth: () => -0.2,
    rainLevel: 0,
    setRain() {},
    snow: weather,
    get snowLevel() {
      return weather.level;
    },
    setSnow(value, immediate = false) {
      weather.setIntensity(value, immediate);
    },
    update(dt) {
      weather.update(dt);
    },
  };
}
function createPolarTracks() {
  const T = THREE,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d");
  c.fillStyle = "#000";
  c.fillRect(0, 0, 2048, 2048);
  c.setTransform(
    2048 / 144,
    0,
    0,
    2048 / 124,
    (76 * 2048) / 144,
    (64 * 2048) / 124,
  );
  const routes = [
    [
      [-64, 48],
      [-54, 31],
      [-35, 27],
      [-25, 12],
      [-15, 14],
      [-10, 9],
      [-10, -7],
      [-23, -8],
    ],
    [
      [-54, 31],
      [-36, 24],
      [-36, -25],
      [-42, -28],
      [-54, -28],
    ],
    [
      [-36, -25],
      [-35, -31],
      [24, -31],
      [32, -33],
      [40, -47],
    ],
    [
      [-35, 27],
      [-14, 24],
      [7, 26],
      [23, 30],
      [29, 42],
    ],
    [
      [29, 42],
      [31, 16],
      [30, -16],
      [32, -33],
    ],
    [
      [31, 16],
      [45, 11],
      [48, -3],
    ],
  ];
  for (const vehicle of routes)
    for (let n = 0; n < vehicle.length - 1; n++) {
      const a = vehicle[n],
        b = vehicle[n + 1],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz),
        angle = Math.atan2(dz, dx);
      c.save();
      c.translate(a[0], a[1]);
      c.rotate(angle);
      for (const side of [-0.87, 0.87]) {
        c.fillStyle = "rgb(70,70,70)";
        c.fillRect(0, side - 0.24, len, 0.48);
        c.fillStyle = "rgb(180,180,180)";
        for (let x = 0; x < len; x += 0.28) {
          c.save();
          c.translate(x, side);
          c.rotate(0.15);
          c.fillRect(-0.065, -0.23, 0.13, 0.46);
          c.restore();
        }
      }
      c.restore();
    }
  for (const [a, b] of [
    [
      [-24, -9],
      [-21, -16],
    ],
    [
      [10, 4],
      [21, 18],
    ],
    [
      [-14, 16],
      [-8, 4],
    ],
  ]) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz),
      angle = Math.atan2(dz, dx);
    for (let d = 0, n = 0; d < len; d += 0.58, n++) {
      const f = d / len;
      c.save();
      c.translate(
        a[0] + dx * f - Math.sin(angle) * (n % 2 ? 0.13 : -0.13),
        a[1] + dz * f + Math.cos(angle) * (n % 2 ? 0.13 : -0.13),
      );
      c.rotate(angle);
      c.fillStyle = "rgb(135,135,135)";
      c.beginPath();
      c.ellipse(0, 0, 0.16, 0.065, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgb(200,200,200)";
      for (let x = -0.1; x < 0.1; x += 0.065)
        c.fillRect(x, -0.045, 0.024, 0.09);
      c.restore();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.NoColorSpace;
  texture.flipY = false;
  return texture;
}
export { createPolarGround, createPolarTracks };
