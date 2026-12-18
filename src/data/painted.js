/**
 * The bright island. Paria's layers are the outdoor world. The little
 * mascots are their own sprites. x grows right, z grows down.
 */
import { IMAGE_H, IMAGE_W, PLATE_H, PLATE_W, WALK_MASK } from "./pariaIsland.js";
import {
  CIRCLES,
  HOUSES,
  LAYOUT,
  LIBRARY_MASCOT,
  PAINTED_SPRITES,
} from "./layers.js";

export { CIRCLES, HOUSES, LAYOUT, LIBRARY_MASCOT, PAINTED_SPRITES };

export const PLATE_PIXELS = {
  pixelWidth: IMAGE_W,
  pixelHeight: IMAGE_H,
  worldW: PLATE_W,
  worldH: PLATE_H,
  pad: 0,
};
export const WALK_MASK_SRC = WALK_MASK.src;

export const PLACEMENTS = PAINTED_SPRITES.map((sprite) => ({
  id: sprite.id,
  asset: sprite.id,
  x: sprite.x,
  z: sprite.z,
  depthBias: sprite.depthBias || 0,
}));
