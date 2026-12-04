# Hit response and articulated death animation

## Result

All five humanoid NPC roles and remote 5v5 operators now use the same directional hit response and an articulated fall. The previous death rotated the entire standing character by about 90 degrees, leaving the arms and weapon locked in an aiming pose. A fall now starts from the current skeleton pose, loses support under gravity, contacts the existing map geometry, releases the weapon and settles. Living characters use a short additive reaction, then return to their current locomotion/aim blend.

## Research and implementation decisions

The existing [Three.js animation skill](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-animation/SKILL.md) remains applicable: mixer first, procedural overlays after it, a separate skeleton per character, shared clips and normal resource disposal. No new external model, death clip or runtime dependency is downloaded.

The solver follows the projection/constraint approach described in the original [Position Based Dynamics paper by Müller et al.](https://matthias-research.github.io/pages/publications/posBasedDyn.pdf), adapted to this metre-scaled skeleton. It is a small cosmetic articulated-body simulation, not a general-purpose rigid-body engine. World collision uses the same box/ground representation as gameplay. It does not change authoritative hitboxes, allow shooting corpses, or turn bodies into new player obstacles.

## Components

- `createHitReaction.js`: damped torso/head angular springs plus a small pelvis dip. Direction is transformed into the character frame; head/upper-body/leg impacts receive different weights. Repeated hits add bounded impulses rather than rewinding a canned clip. No bone scaling occurs.
- `createSoldierRagdoll.js`: captures the exact live pose and movement velocity; 22 joint particles with gravity, distance/volume constraints, limited limb folding, selected body self-contact, ground and nearby solid box contact. It advances at a fixed 90 Hz, then reconstructs bone rotations and uses two-bone IK for hands/feet. Segment lengths stay unchanged. Fingers partly relax. Contact friction removes sliding energy and the body sleeps after settling. Work and collider candidates are bounded per corpse.
- The weapon follows the right hand briefly, then detaches into a local drop group, falls and lies on its side. It remains in the actor's scene subtree and shares the existing meshes/materials. Reset restores its original parent and transform before the actor is reused.
- `createSoldierAnimation.js`: owns the living reaction and death solver. Death stops the mixer and captures the current pose; reset clears reaction/solver/drop state and restores the original animation layers.
- `createSoldier.js`: records actual impact location/direction/damage and forwards it once. A hit interrupts the NPC's current burst for the existing short hit delay. Death, kills, pools and reinforcement rules still use their existing events.
- `playerImpact.js`: a bounded directional camera impulse for local damage. Death roll depends on hit direction, and eye height lowers progressively. It never changes gameplay aim or moves the player capsule. Reset/respawn clears the camera state.

## Multiplayer

The server attaches an incrementing hit sequence, world hit point, shot direction, damage, body/head classification, timestamp and pre-death velocity to authoritative player snapshots. Clients cannot submit these values. Utility hits supply their direction and point as well. Repeated snapshots do not trigger the same hit again. The remote avatar uses this impact for its fall and clears its body/drop state when the next spawn arrives. Dead players cannot change their weapon to rebuild/reset a corpse model.

Existing local servers need a restart to load modified Node server code; Vite applies the client changes through its normal reload process. QA uses an isolated in-memory server so no saved user profile data is changed.

## Verification and limits

- Actual GLB/skeleton unit checks cover directional/body-region flinches, repeated hits and decay, unchanged segment lengths, different fall directions, sampled skin clearance, settling/sleep, a nearby wall, consistency at 10/50 ms frame times, weapon release, pool reset and first-person camera reset.
- A server test verifies that snapshots retain the authoritative impact, client impact injection is ignored, dead weapon changes are rejected, and respawn clears the previous impact.
- The new browser flow shoots the real NPC through combat raycasts, checks body/head flinches, kill/fall/drop/reset, and local death-camera recovery. The existing NPC patrol/combat/reinforcement test is also rerun.
- The 10-client online flow checks the remote fall, low head position, dropped-weapon reset at respawn and local death-camera lowering, alongside its prior weapons/equipment/results assertions.
- `tools/qa/impact-studio.html` and the capture/record/review helpers render the actual textured models in WebGL. Screenshots and a native canvas recording are saved under `artifacts/impact-*`; they are not generated images. Software GPU capture can run slower than the game simulation; the video is visual evidence, not a frame-rate benchmark.
- The collision hulls approximate the body and world: small local intersections of clothing or armour can still occur, especially at tight corners. This does not claim production cinematic ragdoll quality or full convex mesh/self-collision physics.
