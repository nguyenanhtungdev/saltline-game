import test from "node:test";
import assert from "node:assert/strict";
import { Box3, PerspectiveCamera } from "three";
import { buildWeaponModel } from "../../src/game/weapons/models/buildWeaponModel.js";
import { createWeaponPalette } from "../../src/game/weapons/models/createWeaponKit.js";
import { WEAPON_CATALOG } from "../../src/game/weapons/weaponCatalog.js";
import { createWeaponLighting } from "../../src/game/weapons/createWeaponLighting.js";
import { WEAPON_LAYER, WORLD_LAYER } from "../../src/game/core/config.js";
import { disposeScene } from "../../src/game/core/disposeScene.js";

test("all procedural weapon profiles produce finite, bounded renderable geometry", () => {
  const palette = createWeaponPalette();
  for (const definition of WEAPON_CATALOG.slice(1)) {
    const model = buildWeaponModel(definition, palette);
    const bounds = new Box3().setFromObject(model.root);
    assert.ok(bounds.min.z < -0.1 && bounds.min.z > -1.2, definition.id);
    assert.ok(bounds.max.x - bounds.min.x < 0.18, definition.id);
    model.root.traverse((object) => {
      if (!object.geometry) return;
      for (const key of ["position", "normal", "uv"])
        assert.ok(
          object.geometry.attributes[key].array.every(Number.isFinite),
          `${definition.id}: ${key}`,
        );
    });
    // Shared palette is disposed once, after the final actor below.
    model.root.traverse((object) => object.geometry?.dispose());
  }
  for (const value of Object.values(palette)) value?.dispose?.();
});

test("camera fill lights are isolated from world rendering and carry no shadow maps", () => {
  const camera = new PerspectiveCamera();
  const rig = createWeaponLighting(camera);
  let lights = 0;
  rig.traverse((object) => {
    if (!object.isLight) return;
    lights++;
    assert.equal(object.layers.isEnabled(WEAPON_LAYER), true);
    assert.equal(object.layers.isEnabled(WORLD_LAYER), false);
    assert.equal(object.castShadow, false);
  });
  assert.ok(lights > 0);
  disposeScene(camera);
});
