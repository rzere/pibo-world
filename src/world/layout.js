/**
 * Bright-island layout. x grows to the right of the picture, z grows down.
 * Keep-outs come from the alpha of Paria's layers. The rock ledge and the
 * two small stones are jumpable: they block a walk, and a jump can land
 * on them. Buildings, trunks, the bush, the stall, the arcade, and the
 * lighthouse stay solid.
 */
import { COLLIDERS, LAYOUT } from "../data/pariaIsland.js";

export { LAYOUT };

export const PLACEMENTS = [];

export const GROUND_Y = 0;
export const WATER_Y = 0;

/** The front of a tall sprite, so the roof does not swallow the grass behind it. */
function frontBox(poly, frontFrac = 0.5) {
  const zs = poly.points.map((p) => p.z);
  const zMin = Math.min(...zs);
  const zMax = Math.max(...zs);
  const cut = zMax - (zMax - zMin) * frontFrac;
  const kept = poly.points.filter((p) => p.z >= cut - 0.001);
  const xs = kept.map((p) => p.x);
  const zsk = kept.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zsk);
  const maxZ = Math.max(...zsk);
  return {
    id: poly.id,
    type: "box",
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    halfW: (maxX - minX) / 2,
    halfD: (maxZ - minZ) / 2,
  };
}

const SMALL_ROCKS = [
  // The grey stone painted on the grass in front of the mushroom house.
  { id: "rock-small-front", type: "box", x: -1.25, z: 3.05, halfW: 0.62, halfD: 0.42, jumpable: true },
  // The loose stone on the right of the main island.
  { id: "rock-small-right", type: "box", x: 8.8, z: 0.05, halfW: 0.58, halfD: 0.38, jumpable: true },
];

export function collidersFromPlacements() {
  const out = [];
  for (const shape of COLLIDERS) {
    if (shape.id === "rock-wall") {
      out.push({ ...shape, jumpable: true });
      continue;
    }
    // The full sprite of the arcade and the lighthouse covers the islet.
    // Keep only the base, so Pibo can walk around the machine and the tower.
    if ((shape.id === "arcade-machine" || shape.id === "lighthouse") && shape.type === "poly") {
      const box = frontBox(shape, 0.55);
      // The hull's front edge is a thin lip. Extend it up the sprite so the
      // cabinet and the tower stay solid, without covering the whole islet.
      box.halfD += shape.id === "lighthouse" ? 0.55 : 0.4;
      box.z -= shape.id === "lighthouse" ? 0.4 : 0.28;
      out.push(box);
      continue;
    }
    out.push(shape);
  }
  out.push(...SMALL_ROCKS);
  return out;
}
