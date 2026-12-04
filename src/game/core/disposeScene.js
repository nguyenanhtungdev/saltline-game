/** Deduplicate shared GPU assets; handle standard maps and shader uniforms. */
export function disposeScene(scene) {
  if (!scene) return;
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set(),
    skeletons = new Set();
  const texture = (value) => {
    if (value?.isTexture) textures.add(value);
    else if (Array.isArray(value)) value.forEach(texture);
  };
  scene.traverse((object) => {
    if (object.skeleton) skeletons.add(object.skeleton);
    if (object.geometry) geometries.add(object.geometry);
    for (const mat of Array.isArray(object.material)
      ? object.material
      : object.material
        ? [object.material]
        : []) {
      materials.add(mat);
      for (const value of Object.values(mat)) texture(value);
      for (const uniform of Object.values(mat.uniforms || {}))
        texture(uniform.value);
    }
    if (object.shadow?.map) object.shadow.map.dispose();
  });
  texture(scene.environment);
  texture(scene.background);
  for (const skeleton of skeletons) skeleton.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  const images = new Set();
  for (const tex of textures) {
    tex.dispose();
    if (tex.image?.close) images.add(tex.image);
  }
  for (const image of images) image.close();
  scene.clear();
  return {
    geometries: geometries.size,
    materials: materials.size,
    textures: textures.size,
  };
}
