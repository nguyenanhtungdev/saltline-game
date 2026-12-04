import { DirectionalLight, Group, HemisphereLight } from "three";
import { WEAPON_LAYER } from "../core/config.js";

/** Gentle camera-relative fill for the separate viewmodel render pass.
 * World lights use WORLD_LAYER; without this the weapons get only the sky probe.
 * Keep shadows/environment from the world and add highlights that reveal bevels.
 */
export function createWeaponLighting(camera) {
  const rig = new Group();
  rig.name = "viewmodel-soft-light";
  const fill = new HemisphereLight(0xdbeaff, 0x6b6054, 0.55);
  fill.layers.set(WEAPON_LAYER);
  rig.add(fill);
  for (const [name, color, intensity, position] of [
    ["key", 0xffeee0, 2.6, [-1.5, 2, 0.8]],
    ["edge", 0xb8d9ff, 1.15, [1.4, 0.7, -1.2]],
  ]) {
    const light = new DirectionalLight(color, intensity);
    light.name = `viewmodel-${name}`;
    light.layers.set(WEAPON_LAYER);
    light.position.fromArray(position);
    light.target.position.set(0, -0.05, -0.4);
    rig.add(light, light.target);
  }
  camera.add(rig);
  return rig;
}
