/**
 * Bright-island layout. x grows to the right of the picture, z grows down.
 * Keep-outs come from the alpha of Paria's layers: trunks, walls, the rock
 * ledge, the bush, and the stall. Grass and paths stay open.
 */
import { COLLIDERS, LAYOUT } from "../data/pariaIsland.js";

export { LAYOUT };

export const PLACEMENTS = [];

export const GROUND_Y = 0;
export const WATER_Y = 0;

export function collidersFromPlacements() {
  return COLLIDERS;
}
