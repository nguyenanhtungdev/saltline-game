# Tactical equipment, minimap and environment detail

This extension keeps the six persistent firearm actors and introduces a separate quick-action equipment controller. It works in all three solo maps and the authoritative 5v5 arena. No additional downloaded art, dependency or cloud service was needed.

## Guidance read before implementation

- Local [Sites skill](/home/nguyenanhtung/.codex/plugins/cache/openai-curated-remote/sites/1.1.7/skills/sites/SKILL.md) and its local preview reference: extend the existing local checkout, verify real UI and game behavior, preserve the visual direction, and stop owned QA previews afterward.
- [Three.js Geometry skill](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-geometry/SKILL.md): tapered/custom geometry, rounded profiles, shared resources, batching static scenery and instancing repeated effects.
- [Three.js Materials skill](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-materials/SKILL.md): distinct metal/rubber/paint roughness, lit PBR equipment, transparent smoke with depth testing and without depth writes.
- [Three.js Animation skill](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-animation/SKILL.md): delta-time action phases and procedural posing after locomotion animation, with hands following their equipment.

The remote skills currently target r186. Only compatible WebGL APIs are used; Saltline remains on its existing Three.js r180. Their example scripts are not installed or executed.

## Controls and rules

| Input                 | Action                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| F / V                 | Quick knife draw, forward strike, recovery; 65 damage within 2.15 m, blocked by solid cover                    |
| G                     | Draw M67 frag and remove the pin, then hold it ready; 2 per life, 2.4 s fuse after release, 6.5 m blast radius |
| H                     | Draw M18 smoke and remove the pin, then hold it ready; 2 per life, 1.65 s fuse after release, 16 s smoke life  |
| Left mouse / Ném      | Explicitly throw the held item; an early click waits until the pin-removal animation finishes                  |
| R / Cất bom           | Cancel a prepared, unthrown item and return it to inventory; does not reload the gun with the same press       |
| M                     | Toggle player-centred 44 m minimap / full-map overview                                                         |
| HUD equipment buttons | Same actions on click/touch; inventory, action progress and empty state are visible                            |

Throwables follow swept ballistic segments with gravity, surface bounce and floor settling. Pin removal, holding and throwing are separate phases. Holding has no timeout and keeps the lever depressed: elapsed time alone never throws or starts the fuse. Throwing requires a new fire press or the HUD Ném button; holding fire through recovery cannot also fire the gun. Inventory reserves one item when drawn, restores it when explicitly put away, and does not refund a committed throw. Guns cannot fire, reload or switch while the action occupies the hands. Starting an action while reloading or switching is rejected. A thrown grenade continues after its owner dies. An unthrown action is cancelled on death/disconnect. Solo retry and multiplayer respawn reset inventory; merely changing firearms does not.

Frag self-damage is enabled. Multiplayer friendly damage is disabled; enemy eliminations update the existing match score/profile result pipeline. Knife strikes do not affect firearm accuracy statistics. Smoke blocks AI visual acquisition and minimap spotting, obscures the screen from inside, and does not stop bullets or explosion rays. AI may still search its last known location or react to sound.

## Modules and lifecycle

- `shared/equipment.js`: one rule set and action clock for solo/server, projectile integrator, smoke visibility volume and blast falloff.
- `src/game/equipment/createEquipmentModels.js`: metre-scaled knife with a diamond blade ridge and rubber grip; rounded frag body, smoke canister, lever, seams and safety ring.
- `createEquipment.js`: reuses the established operator gloves/sleeves, sequences draw/pin pull/throw/strike/recovery, owns solo simulation and network reconciliation, pools world projectile models, and resets with the arsenal.
- `createSmokeVolume.js`: a fixed 480-puff instanced billboard buffer, one smoke draw call, bounded to 20 clouds. Existing explosion, debris, light-pool and sound effects handle frag detonation. Resources remain under the session scene and are disposed with it; instanced renderer state is explicitly released.
- `src/game/tactical/createTacticalMap.js`: caches solid obstacle footprints once, follows player position/heading, shows active mission markers and friendly positions. Hostile icons require proximity, forward visibility, solid line of sight and an unobstructed smoke volume. Hidden enemies are not tracked on the radar.
- `src/ui/hud/TacticalKit.tsx`: shared responsive minimap and equipment controls. A north-up arrow indicates facing; smoke volumes appear as translucent circles. M reveals the full site, not all hostile positions.
- `server/matchmaker.js`: validates increasing command sequences and a prepare-action ID for throw/cancel, counts, cadence, life/phase and hand occupancy. Duplicate/stale commands cannot throw a new item or refund inventory twice. The server owns throw origin, trajectory, release, damage, smoke state and inventory. Snapshots include action phase, pin/throw progress and released state for remote hands. Clients cannot submit damage, grenade positions or inventory. Snapshot state restores clouds/projectiles on reconnect; receipt does not apply client damage a second time.

## Added map details

`src/game/world/addWorldDetails.js` adds a reusable scenery pass after map creation. Solo service clusters include generators/work carts, cylinders, cans, cones, marked work pads and service signs, with placement checks against existing solids, spawn and objectives. Existing facade faces receive conduit, brackets and junction boxes; clear routes receive drain grates and paint markings. Static additions are merged by material.

Crosswind adds mirrored supply bays, a second tier of four freight containers, overhead pipe gantries, louvres/fan covers, danger signs, conduit, team lane stencils and wall-mounted warning lamps. Concrete barriers use the existing sloped jersey prefab rather than plain boxes. Shared `ARENA_BOXES` and `ARENA_DRESSING` feed both rendering and server collision, including new cover; small surface hardware is cosmetic.

## Verification

- Unit coverage includes projectile sweep/bounce/fuse consistency, close-wall throws, blast occlusion/falloff, smoke growth/ceiling/dissipation, server knife reach/walls/gun lockout, inventory replay/exhaustion/refill, kill scoring/friendly/self damage and minimap visibility/bounds.
- Real-browser equipment flow uses physical keys F/G/H/M, checks gun suppression, thrown objects, smoke inventory/volume/inside opacity, retry-style reset, mobile layout and session disposal. It renders/saves actual WebGL frames before screenshots. Deterministic manual stepping avoids software-rendering clock skew.
- The real 10-client matchmaking browser flow also exercises a knife strike, frag/smoke inventory and server projectiles, client cloud replication and minimap toggle. Protocol clients are QA fixtures only. Full rendering is parked during timed network checks as documented in `multiplayer.md`.
- QA port environment overrides (`SALTLINE_TEST_PORT`, `SALTLINE_SERVER_PORT`) permit isolated test servers without stopping an existing user preview.
