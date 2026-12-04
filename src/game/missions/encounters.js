import { Vector3 } from "three";

const PRESETS = {
  berth4: { soldiers: 10, maxAlive: 18 },
  breakwater: { soldiers: 14, maxAlive: 22 },
  polar: { soldiers: 24, maxAlive: 32 },
};

export function createEncounterConfig(mapId) {
  const preset = PRESETS[mapId] || PRESETS.berth4;
  return {
    patrol: { soldier: preset.soldiers, gull: 2, hound: 1 },
    waves: [
      { soldier: 4, gull: 2, hound: 1 },
      { soldier: 6, gull: 3, hound: 1 },
      { soldier: 8, gull: 3, hound: 2 },
    ],
    maxAlive: preset.maxAlive,
    spawnStagger: 0.9,
    spawnFar: 18,
    pursuitEvery: 7,
    pursuitMinAlive: 8,
    pursuitExtra: 8,
  };
}

/** Spread patrols over authored ground anchors, keeping the entry area clear. */
export function selectPatrolPositions(
  context,
  count,
  { minDistance = 14, spacing = 4, from = context.level.playerStart.pos } = {},
) {
  const start = from;
  const candidates = [];
  const add = (x, z, y = 0) => {
    if (Math.hypot(x - start.x, z - start.z) < minDistance) return;
    if (!context.physics.nav.isWalkable(x, z)) return;
    if (candidates.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) return;
    candidates.push(
      new Vector3(x, context.physics.groundHeight(x, z, y + 0.6), z),
    );
  };
  for (const spawn of context.level.enemySpawns) {
    if (spawn.type !== "ground") continue;
    const { x, y, z } = spawn.pos;
    add(x, z, y);
    // Some original harbour anchors sit inside props: snap to nearby free cells.
    if (!context.physics.nav.isWalkable(x, z))
      for (let r = 1; r <= 3; r++)
        for (let a = 0; a < 8; a++)
          add(
            x + Math.cos((a * Math.PI) / 4) * r,
            z + Math.sin((a * Math.PI) / 4) * r,
            y,
          );
  }
  if (candidates.length < count) {
    const bounds = context.definition.physics.nav;
    for (let x = bounds.minX + 2; x < bounds.maxX - 2; x += 5)
      for (let z = bounds.minZ + 2; z < bounds.maxZ - 2; z += 5) add(x, z);
  }
  const selected = [];
  while (selected.length < count && candidates.length) {
    let best = -1,
      score = -Infinity;
    for (let n = 0; n < candidates.length; n++) {
      const p = candidates[n];
      const gap = selected.length
        ? Math.min(...selected.map((s) => Math.hypot(p.x - s.x, p.z - s.z)))
        : Infinity;
      if (gap < spacing) continue;
      // Begin with a reachable nearby patrol, then fill the whole map evenly.
      const value = selected.length ? gap : -p.distanceTo(start);
      if (value > score) {
        score = value;
        best = n;
      }
    }
    if (best < 0) break;
    selected.push(candidates.splice(best, 1)[0]);
  }
  return selected;
}
