import { createPhysics } from "../src/game/physics/physics.js";
import { ARENA_PHYSICS, ARENA_BOXES } from "../shared/arena.js";
export function createArenaPhysics() {
  const physics = createPhysics({ definition: { physics: ARENA_PHYSICS } });
  for (const b of ARENA_BOXES)
    physics.addBox(b.min, b.max, { surface: "metal" });
  physics.build();
  return physics;
}
