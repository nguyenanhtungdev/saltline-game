import * as THREE from "three";
import { polarNoiseTexture, polarPanelTexture } from "./polarTextures.js";
export function createPolarPalette(G) {
  const T = THREE;
  const white = new T.MeshStandardMaterial({
    color: 0xb9c4c3,
    roughness: 0.66,
    metalness: 0.04,
  });
  const dark = G.mats.get("steel_dark", {
    triplanar: true,
    scale: 2,
  });
  const orange = new T.MeshStandardMaterial({
    color: 0xa73720,
    roughness: 0.64,
    metalness: 0.03,
  });
  const blue = new T.MeshStandardMaterial({
    color: 0x08617f,
    roughness: 0.62,
    metalness: 0.03,
  });
  const snow = new T.MeshStandardMaterial({
    color: 0xbfc6c6,
    roughness: 0.92,
    normalMap: polarNoiseTexture("normal"),
    normalScale: new T.Vector2(0.15, 0.15),
  });
  const ice = G.mats.get("concrete", {
    triplanar: true,
    vertexColors: true,
    scale: 0.7,
    color: 0xe4e9ec,
  });
  ice.name = "frost-weathered-rock";
  ice.roughness = 0.93;
  ice.metalness = 0;
  const glow = new T.MeshBasicMaterial({
    color: 0x86e4ff,
  });
  const warmGlow = new T.MeshBasicMaterial({
    color: 0xffbd74,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x19333c,
    roughness: 0.13,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const panels = polarPanelTexture();
  for (const mat of [white, blue, orange]) {
    mat.map = panels.color;
    mat.roughnessMap = panels.roughness;
    mat.normalMap = panels.normal;
    mat.normalScale.set(0.65, 0.65);
  }
  if (G.mats.uniforms?.wet) G.mats.uniforms.wet.value = 0.03;
  const ribMat = G.mats.get("steel_galv", {
    triplanar: true,
    scale: 2,
  });
  return {
    white,
    dark,
    orange,
    blue,
    snow,
    ice,
    glow,
    warmGlow,
    glass,
    ribMat,
  };
}
