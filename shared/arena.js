/** One layout is consumed by the renderer and by server collision/ballistics. */
export const ARENA_PHYSICS = {
  nav: { minX: -35, maxX: 35, minZ: -25, maxZ: 25 },
  bounds: { min: [-34, 0, -24], max: [34, 20, 24] },
  coastlineX: 1000000,
  pathBudget: 18000,
};
export const ARENA_BOXES = [];
const box = (x, y, z, w, h, d, kind = "cover") =>
  ARENA_BOXES.push({
    min: [x - w / 2, y, z - d / 2],
    max: [x + w / 2, y + h, z + d / 2],
    kind,
  });
box(0, 0, -24, 68, 4, 0.5, "wall");
box(0, 0, 24, 68, 4, 0.5, "wall");
box(-34, 0, 0, 0.5, 4, 48, "wall");
box(34, 0, 0, 0.5, 4, 48, "wall");
for (const side of [-1, 1]) {
  for (const z of [-15, 15])
    box(side * 14, 0, z, 12.19, 2.59, 2.44, "container");
  for (const z of [-6.5, 6.5]) box(side * 22, 0, z, 4, 2.7, 3, "utility");
  for (const z of [-9, 9]) box(side * 8, 0, z, 4, 1.1, 0.8, "barrier");
  box(side * 4, 0, 0, 1, 2.8, 5, "concrete");
  for (const z of [-20, 20]) box(side * 27, 0, z, 4, 1.1, 0.8, "barrier");
  box(side * 17, 0, 0, 2, 1.1, 2, "crate");
}
export const TEAM_SPAWNS = {
  blue: [-16, -8, 0, 8, 16].map((z) => ({
    pos: [-29, 0, z],
    yaw: -Math.PI / 2,
  })),
  orange: [-16, -8, 0, 8, 16].map((z) => ({
    pos: [29, 0, -z],
    yaw: Math.PI / 2,
  })),
};
export const MATCH_RULES = Object.freeze({
  players: 10,
  teamSize: 5,
  seconds: 360,
  scoreLimit: 40,
  countdown: 5,
  respawn: 5,
  protection: 2,
  loadingTimeout: 150,
  disconnectGrace: 25,
  tickRate: 20,
});

/** Mirrored supply bays use these exact broad-phase hulls on client and server. */
export const ARENA_DRESSING = [];
for (const side of [-1, 1])
  for (const lane of [-1, 1]) {
    ARENA_DRESSING.push(
      { prop: "barrel", x: side * 24, z: lane * 13, size: [0.6, 0.9, 0.6] },
      {
        prop: "barrel",
        x: side * 24.75,
        z: lane * 13.3,
        size: [0.6, 0.9, 0.6],
      },
      { prop: "crate_wood", x: side * 23.3, z: lane * 15, size: [1.1, 1, 0.9] },
      {
        prop: "pallet_stack",
        x: side * 21.3,
        z: lane * 20,
        size: [1.2, 1.15, 1],
      },
      {
        prop: "cable_reel",
        x: side * 19.5,
        z: lane * 20.2,
        size: [1.3, 1.3, 0.8],
      },
    );
  }
for (const p of ARENA_DRESSING) box(p.x, 0, p.z, ...p.size, "dressing");
for (const side of [-1, 1])
  for (const z of [-15, 15])
    box(side * 14, 2.59, z, 12.19, 2.59, 2.44, "container");
