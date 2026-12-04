import {
  AnimationClip,
  Box3,
  Group,
  MeshStandardMaterial,
  Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { buildWeaponModel } from "../../weapons/models/buildWeaponModel.js";
import { SOLDIER_ARCHETYPES, SOLDIER_ROLE_ORDER } from "./archetypes.js";
import { addSoldierEquipment } from "./createSoldierEquipment.js";
import { Color } from "three";
import { mergeStaticMeshes } from "../../core/math.js";

export const SOLDIER_ASSET_URL = "assets/characters/soldier.glb";

/** Load once per session; all actors share mesh/texture/clip data, never skeletons. */
export async function loadSoldierModel(context) {
  const url = `${import.meta.env.BASE_URL}${SOLDIER_ASSET_URL}`;
  const gltf = await new GLTFLoader().loadAsync(url);
  const definition = createSoldierDefinition(gltf, context.polar);
  const resources = new Group();
  resources.name = "soldier-shared-resources";
  resources.visible = false;
  definition.variants = Object.fromEntries(
    SOLDIER_ROLE_ORDER.map((id) => {
      const variant = createSoldierVariant(definition, id, context.polar);
      resources.add(variant.template, variant.weapon);
      return [id, variant];
    }),
  );
  resources.add(definition.template, definition.weapon);
  // Keep even the unused template in scene ownership for cancellation/disposal.
  context.scene.add(resources);
  return definition;
}

function makeWeapon(kind = "smg", accent = 0x65e7ff) {
  const black = new MeshStandardMaterial({
    color: 0x343f47,
    roughness: 0.49,
    metalness: 0.5,
  });
  const steel = new MeshStandardMaterial({
    color: 0x84949e,
    roughness: 0.32,
    metalness: 0.78,
  });
  const olive = new MeshStandardMaterial({
    color: 0x485347,
    roughness: 0.7,
    metalness: 0.08,
  });
  const p = {
    black,
    steel,
    olive,
    dark: black,
    polymer: olive,
    tan: olive,
    rubber: black,
    brass: steel,
    copper: steel,
    glass: steel,
    reticle: steel,
    cyan: new MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.4,
    }),
  };
  const original = buildWeaponModel({ id: "npc-carbine", kind }, p);
  const mag = original.moving.magazine;
  if (mag) original.root.remove(mag);
  const magazine = mag ? mergeStaticMeshes(mag) : new Group();
  magazine.name = "npc-magazine";
  // Preserve moving parts separately so merging cannot bake a hidden reload shell into the gun.
  const shell = original.moving.reloadShell;
  shell?.removeFromParent();
  const pumpSource = original.moving.pump;
  pumpSource?.removeFromParent();
  const pump = pumpSource ? mergeStaticMeshes(pumpSource) : null;
  if (pump) pump.name = "npc-pump";
  const root = mergeStaticMeshes(original.root);
  root.name = "npc-carbine";
  root.add(magazine);
  if (pump) root.add(pump);
  if (shell) {
    shell.name = "npc-shell";
    root.add(shell);
  }
  original.root.traverse((o) => o.geometry?.dispose());
  mag?.traverse((o) => o.geometry?.dispose());
  pumpSource?.traverse((o) => o.geometry?.dispose());
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  root.userData = {
    muzzle: original.muzzle,
    support: original.support,
    grip: original.moving.gripContact,
  };
  return root;
}

/** Preserve mocap vertical motion; remove horizontal root drift owned by physics. */
export function prepareLocomotionClips(clips) {
  const idle = clips.find((c) => c.name === "Idle");
  if (!idle) throw Error("Soldier asset is missing Idle");
  const hips = idle.tracks.find((t) => /Hips\.position$/.test(t.name));
  return ["Idle", "Walk", "Run"].map((name) => {
    const source = clips.find((c) => c.name === name);
    if (!source) throw Error(`Soldier asset is missing ${name}`);
    const tracks = source.tracks.map((track) => {
      const t = track.clone();
      if (/Hips\.position$/.test(t.name))
        for (let i = 0; i < t.values.length; i += 3) {
          t.values[i] = hips.values[0];
          t.values[i + 1] = hips.values[1];
        }
      return t;
    });
    return new AnimationClip(name, source.duration, tracks);
  });
}

export function createSoldierDefinition(gltf, polar = false) {
  const template = new Group();
  template.name = "soldier-skinned-template";
  const axis = new Group();
  axis.rotation.y = Math.PI;
  axis.add(gltf.scene);
  template.add(axis);
  template.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(template);
  const scale = 1.82 / (bounds.max.y - bounds.min.y);
  axis.scale.setScalar(scale);
  axis.position.y = -bounds.min.y * scale;
  const body = gltf.scene.getObjectByProperty("isSkinnedMesh", true);
  body.geometry.computeBoundingSphere();
  const animatedBounds = body.geometry.boundingSphere.clone();
  animatedBounds.radius *= 1.6;
  let tris = 0,
    weightedVertices = 0;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material,
      mat = old.clone();
    o.material = mat;
    old.dispose();
    mat.color.setRGB(0.96, 0.96, 0.96);
    mat.roughness = 0.72;
    mat.metalness = 0.18;
    if (/visor/i.test(o.name)) {
      mat.metalness = 0.62;
      mat.roughness = 0.2;
    } else if (polar) {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          float warm = smoothstep(0.02,0.12,diffuseColor.r-diffuseColor.b);
          float stripe = 1.0-smoothstep(1.8,3.0,diffuseColor.r/(diffuseColor.g+0.002));
          float luminance = dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
          vec3 winter = vec3(0.65,0.76,0.81) * (0.3+1.3*luminance);
          diffuseColor.rgb=mix(diffuseColor.rgb,winter,warm*stripe*0.92);`,
        );
      };
      mat.customProgramCacheKey = () => "saltline-winter-soldier-v1";
    }
    o.castShadow = o.receiveShadow = true;
    // A conservative static bound covers every clip without per-frame CPU vertex scans.
    o.boundingSphere = animatedBounds.clone();
    o.frustumCulled = true;
    tris +=
      (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    const weights = o.geometry.attributes.skinWeight;
    for (let i = 0; i < weights.count; i++)
      if (weights.getY(i) > 0.001) weightedVertices++;
  });
  template.updateMatrixWorld(true);
  return {
    template,
    weapon: makeWeapon(),
    clips: prepareLocomotionClips(gltf.animations),
    tris,
    weightedVertices,
    scale,
    profile: SOLDIER_ARCHETYPES.assault,
  };
}

/** Share skinned geometry and animation data; each role owns its materials/equipment. */
export function createSoldierVariant(base, id, polar = false, overrides = {}) {
  const source = SOLDIER_ARCHETYPES[id];
  if (!source) throw Error(`Unknown soldier archetype: ${id}`);
  const profile = { ...source, ...overrides };
  const template = SkeletonUtils.clone(base.template);
  template.name = `soldier-template-${id}`;
  const tint = new Color(profile.color);
  template.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    if (/visor/i.test(o.name)) {
      o.material.color.set(profile.accent);
      o.material.emissive.set(profile.accent).multiplyScalar(0.035);
      return;
    }
    // Recolour painted armour while retaining the authored fabric, dirt and red insignia.
    const recolor = id !== "assault" || polar || overrides.color !== undefined;
    if (recolor) {
      const rgb =
        id === "assault" && overrides.color === undefined
          ? [0.65, 0.76, 0.81]
          : tint.toArray();
      o.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          float warm = smoothstep(0.02,0.12,diffuseColor.r-diffuseColor.b);
          float stripe = 1.0-smoothstep(1.8,3.0,diffuseColor.r/(diffuseColor.g+0.002));
          float luminance = dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
          vec3 paint = vec3(${rgb.join(",")}) * (0.4+1.45*luminance);
          diffuseColor.rgb=mix(diffuseColor.rgb,paint,warm*stripe*0.95);`,
        );
      };
      o.material.customProgramCacheKey = () =>
        `saltline-role-${id}-${polar}-${profile.color}-v2`;
    }
  });
  addSoldierEquipment(template, profile);
  let tris = 0;
  template.traverse((o) => {
    if (o.isMesh)
      tris +=
        (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  return {
    ...base,
    template,
    profile,
    tris,
    weapon: makeWeapon(profile.weapon, profile.accent),
  };
}

export function createSoldierRig(definition) {
  const group = new Group(),
    model = SkeletonUtils.clone(definition.template);
  group.add(model);
  const bones = {};
  const skeletons = new Set();
  let mesh;
  model.traverse((o) => {
    if (o.isBone) bones[o.name.replace("mixamorig", "")] = o;
    if (o.isSkinnedMesh) {
      skeletons.add(o.skeleton);
      mesh ||= o;
    }
  });
  Object.assign(bones, {
    hips: bones.Hips,
    chest: bones.Spine2,
    head: bones.Head,
    thighL: bones.LeftUpLeg,
    thighR: bones.RightUpLeg,
    shinL: bones.LeftLeg,
    shinR: bones.RightLeg,
    footL: bones.LeftFoot,
    footR: bones.RightFoot,
    armL: bones.LeftArm,
    armR: bones.RightArm,
    forearmL: bones.LeftForeArm,
    forearmR: bones.RightForeArm,
    handL: bones.LeftHand,
    handR: bones.RightHand,
  });
  const rifle = new Group();
  rifle.name = "soldier-rifle";
  group.add(rifle);
  const weapon = definition.weapon.clone(true);
  weapon.rotation.y = Math.PI;
  rifle.add(weapon);
  const marker = (name, pos) => {
    const o = new Object3D();
    o.name = name;
    o.position.fromArray(pos);
    weapon.add(o);
    return o;
  };
  bones.muzzle = marker("npc-muzzle", definition.weapon.userData.muzzle);
  const rightPalm = marker(
    "npc-trigger-contact",
    definition.weapon.userData.grip,
  );
  const leftPalm = marker(
    "npc-support-contact",
    definition.weapon.userData.support,
  );
  bones.rifle = rifle;
  group.updateMatrixWorld(true);
  return {
    group,
    model,
    bones,
    mesh,
    skeleton: mesh.skeleton,
    skeletons,
    rifle,
    weapon,
    rightPalm,
    leftPalm,
    magazine: weapon.getObjectByName("npc-magazine"),
    pump: weapon.getObjectByName("npc-pump"),
    shell: weapon.getObjectByName("npc-shell"),
  };
}
