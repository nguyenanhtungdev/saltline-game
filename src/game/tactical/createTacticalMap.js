import { Vector3 } from "three";
import { smokeRadius } from "../../../shared/equipment.js";
export function mapViewport(bounds, player, expanded) {
  if (expanded) {
    const size =
      Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + 6;
    return {
      x: (bounds.minX + bounds.maxX - size) / 2,
      z: (bounds.minZ + bounds.maxZ - size) / 2,
      size,
    };
  }
  return { x: player[0] - 22, z: player[1] - 22, size: 44 };
}
/** Keep only floorplan rectangles around the small map, cached until a tile boundary changes. */
export function createObstacleView(obstacles, tile = 8) {
  let key = "",
    cached = obstacles;
  return (viewport, expanded) => {
    if (expanded) return obstacles;
    const minX = Math.floor(viewport.x / tile) * tile;
    const minZ = Math.floor(viewport.z / tile) * tile;
    const maxX = Math.ceil((viewport.x + viewport.size) / tile) * tile;
    const maxZ = Math.ceil((viewport.z + viewport.size) / tile) * tile;
    const next = `${minX}/${minZ}/${maxX}/${maxZ}`;
    if (next !== key) {
      key = next;
      cached = obstacles.filter(
        (b) =>
          b.x <= maxX && b.x + b.w >= minX && b.z <= maxZ && b.z + b.d >= minZ,
      );
    }
    return cached;
  };
}
export function createTacticalMap(G) {
  const nav = G.definition.physics.nav;
  const bounds = {
    minX: nav.minX,
    maxX: nav.maxX,
    minZ: nav.minZ,
    maxZ: nav.maxZ,
  };
  const obstacles = G.physics.boxes
    .filter(
      (b) =>
        !b.bulletOnly &&
        !b.playerOnly &&
        b.max.y - b.min.y > 0.35 &&
        b.min.y < 2.5,
    )
    .map((b) => ({
      x: b.min.x,
      z: b.min.z,
      w: b.max.x - b.min.x,
      d: b.max.z - b.min.z,
      metal: b.surface === "metal",
    }));
  const obstacleView = createObstacleView(obstacles);
  const projected = new Vector3();
  const point = new Vector3(),
    forward = new Vector3(),
    offset = new Vector3();
  function visible(pos) {
    point.copy(pos).y += 1;
    offset.subVectors(point, G.player.eye);
    if (offset.lengthSq() > 26 * 26) return false;
    G.camera.getWorldDirection(forward);
    if (offset.normalize().dot(forward) <= 0) return false;
    if (G.camera.projectionMatrix) {
      G.camera.updateMatrixWorld();
      projected.copy(point).project(G.camera);
      if (
        Math.abs(projected.x) > 1 ||
        Math.abs(projected.y) > 1 ||
        projected.z < -1 ||
        projected.z > 1
      )
        return false;
    } else if (offset.dot(forward) < 0.5) return false;
    return (
      G.physics.lineOfSight(G.player.eye, point) &&
      !G.equipment.blocksSight(G.player.eye, point)
    );
  }
  return {
    snapshot(objectives = []) {
      const contacts = [];
      if (G.network) {
        const { match, self } = G.network.state;
        for (const p of match?.players || []) {
          if (p.id === self?.id || !p.alive || p.left) continue;
          const friend = p.team === self?.team;
          if (!friend && !visible(point.fromArray(p.pos))) continue;
          contacts.push({ id: p.id, x: p.pos[0], z: p.pos[2], friend });
        }
      } else
        for (const e of G.enemies.list) {
          if (e.alive && visible(e.pos))
            contacts.push({
              id: String(e.id),
              x: e.pos.x,
              z: e.pos.z,
              friend: false,
            });
        }
      const player = [G.player.pos.x, G.player.pos.z];
      const viewport = mapViewport(bounds, player, G.equipment.expanded);
      return {
        name: G.definition.tag + " / " + G.definition.name,
        bounds,
        obstacles: obstacleView(viewport, G.equipment.expanded),
        player,
        yaw: G.player.yaw,
        expanded: G.equipment.expanded,
        viewport,
        contacts,
        supplies:
          G.supplies?.stations.map((s) => ({
            id: s.id,
            x: s.pos.x,
            z: s.pos.z,
            ready: s.stock.remaining <= 0,
          })) || [],
        objectives: objectives.map((o) => ({
          id: o.id,
          short: o.short,
          x: o.pos.x,
          z: o.pos.z,
        })),
        smokes: G.equipment.clouds.map((c) => ({
          id: c.id,
          x: c.pos.x,
          z: c.pos.z,
          radius: smokeRadius(c),
        })),
      };
    },
  };
}
