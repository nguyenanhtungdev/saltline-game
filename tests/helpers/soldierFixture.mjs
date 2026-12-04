import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createSoldierDefinition } from "../../src/game/entities/soldiers/createSoldierModel.js";

// Node has no image decoder: retain the actual mesh, skeleton and clips while
// omitting image bindings. Browser tests load the unchanged textured GLB.
export async function loadTestSoldier() {
  const bytes = await readFile(
    new URL("../../public/assets/characters/soldier.glb", import.meta.url),
  );
  const jsonLength = bytes.readUInt32LE(12),
    json = JSON.parse(bytes.subarray(20, 20 + jsonLength));
  delete json.images;
  delete json.textures;
  for (const material of json.materials) {
    delete material.normalTexture;
    delete material.pbrMetallicRoughness.baseColorTexture;
  }
  const chunk = Buffer.from(JSON.stringify(json));
  const padded = Buffer.alloc(Math.ceil(chunk.length / 4) * 4, 32);
  chunk.copy(padded);
  const bin = bytes.subarray(20 + jsonLength);
  const out = Buffer.alloc(20 + padded.length + bin.length);
  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(padded.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  padded.copy(out, 20);
  bin.copy(out, 20 + padded.length);
  const gltf = await new GLTFLoader().parseAsync(
    out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength),
    "",
  );
  return createSoldierDefinition(gltf, true);
}
