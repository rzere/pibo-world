/**
 * Bright-island layout. x grows to the right of the picture, z grows down.
 * Keep-outs come from the alpha of Paria's layers. The rock ledge and the
 * two small stones are jumpable: they block a walk, and a jump can land
 * on them.
 *
 * Houses, the grocery stall, the arcade and the lighthouse are solid across
 * the whole footprint a character can stand on, including the open space
 * under the stall. The front lip is flat, so nobody can stand in a pocket
 * under the art. `exitFront` sends anyone who is inside out through the
 * front, never out the back under the roof.
 */
import { COLLIDERS, LAYOUT } from "../data/pariaIsland.js";

export { LAYOUT };

export const PLACEMENTS = [];

export const GROUND_Y = 0;
export const WATER_Y = 0;

/**
 * Footprints traced from the opaque pixels that sit on walkable grass, with
 * the front squared off to the foremost pixel of the art. The roof that hangs
 * over the sea is not a wall. The grass beside each islet stays open.
 */
const SOLID_BUILDINGS = {
  library: {
    id: "library",
    type: "poly",
    exitFront: true,
    points: [
      { x: -3.275, z: -5.825 },
      { x: -3.212, z: -7.013 },
      { x: -3.15, z: -7.325 },
      { x: -2.712, z: -8.575 },
      { x: -2.525, z: -8.7 },
      { x: -1.025, z: -9.45 },
      { x: -0.838, z: -9.45 },
      { x: -0.025, z: -9.075 },
      { x: 0.225, z: -8.887 },
      { x: 0.912, z: -7.45 },
      { x: 1.225, z: -4.95 },
      { x: 1.225, z: -4.013 },
      { x: -3.212, z: -4.013 },
      { x: -3.275, z: -4.888 },
    ],
  },
  "house-puzzle-roof": {
    id: "house-puzzle-roof",
    type: "poly",
    exitFront: true,
    points: [
      { x: 1.975, z: -5.263 },
      { x: 2.1, z: -6.575 },
      { x: 3.163, z: -8.2 },
      { x: 4.662, z: -8.512 },
      { x: 7.6, z: -6.513 },
      { x: 7.725, z: -5.388 },
      { x: 7.725, z: -4.95 },
      { x: 5.225, z: -3.7 },
      { x: 2.35, z: -3.7 },
    ],
  },
  "mushroom-house": {
    id: "mushroom-house",
    type: "poly",
    exitFront: true,
    points: [
      { x: -2.725, z: -1.225 },
      { x: -2.475, z: -1.538 },
      { x: -1.788, z: -2.1 },
      { x: -1.6, z: -2.225 },
      { x: -1.413, z: -2.288 },
      { x: -1.163, z: -2.35 },
      { x: -0.725, z: -2.288 },
      { x: -0.35, z: -2.1 },
      { x: 0.463, z: -1.288 },
      { x: 0.588, z: -1.038 },
      { x: 0.65, z: -0.787 },
      { x: 0.275, z: 1.525 },
      { x: -2.538, z: 1.525 },
      { x: -2.725, z: -1.038 },
    ],
  },
  "market-stall": {
    id: "market-stall",
    type: "poly",
    exitFront: true,
    points: [
      { x: 6.825, z: -3.712 },
      { x: 6.888, z: -4.838 },
      { x: 7.45, z: -5.838 },
      { x: 7.825, z: -5.838 },
      { x: 8.7, z: -5.588 },
      { x: 9.887, z: -5.213 },
      { x: 10.075, z: -5.15 },
      { x: 10.762, z: -4.525 },
      { x: 10.825, z: -3.837 },
      { x: 10.887, z: -3.025 },
      { x: 10.887, z: -1.837 },
      { x: 7.075, z: -1.837 },
    ],
  },
  "arcade-machine": {
    id: "arcade-machine",
    type: "poly",
    exitFront: true,
    points: [
      { x: -14.375, z: -8.65 },
      { x: -14.25, z: -8.9 },
      { x: -14.062, z: -9.088 },
      { x: -12.688, z: -9.463 },
      { x: -12.125, z: -9.213 },
      { x: -11.75, z: -8.275 },
      { x: -11.5, z: -7.588 },
      { x: -11.375, z: -7.213 },
      { x: -11.375, z: -6.588 },
      { x: -14.312, z: -6.588 },
      { x: -14.375, z: -7.463 },
    ],
  },
  lighthouse: {
    id: "lighthouse",
    type: "poly",
    exitFront: true,
    points: [
      { x: 11.075, z: -7.775 },
      { x: 11.325, z: -9.9 },
      { x: 11.387, z: -10.088 },
      { x: 11.575, z: -10.213 },
      { x: 12.762, z: -9.9 },
      { x: 12.887, z: -9.713 },
      { x: 13.075, z: -7.775 },
      { x: 13.075, z: -7.4 },
      { x: 11.075, z: -7.4 },
    ],
  },
};

const SMALL_ROCKS = [
  // The grey stone painted on the grass in front of the mushroom house.
  { id: "rock-small-front", type: "box", x: -1.25, z: 3.05, halfW: 0.62, halfD: 0.42, jumpable: true },
  // The loose stone on the right of the main island.
  { id: "rock-small-right", type: "box", x: 8.8, z: 0.05, halfW: 0.58, halfD: 0.38, jumpable: true },
];

const REPLACED = new Set(Object.keys(SOLID_BUILDINGS));

export function collidersFromPlacements() {
  const out = [];
  for (const shape of COLLIDERS) {
    if (REPLACED.has(shape.id)) continue;
    if (shape.id === "rock-wall") {
      out.push({ ...shape, jumpable: true });
      continue;
    }
    out.push(shape);
  }
  out.push(...Object.values(SOLID_BUILDINGS));
  out.push(...SMALL_ROCKS);
  return out;
}
