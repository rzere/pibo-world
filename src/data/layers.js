/**
 * Outdoor layout for Paria's island. Positions, doors, and keep-outs are
 * generated into pariaIsland.js from her layers. The library room still
 * uses its own interior files.
 */
import { LAYOUT as PARIA_LAYOUT } from "./pariaIsland.js";

export const PAINTED_SPRITES = [];

export const LAYOUT = PARIA_LAYOUT;

export const HOUSES = {};

export const CIRCLES = [];

export const LIBRARY_MASCOT = {
  src: "assets/painted/layers/raccoon.png",
  background: "assets/painted/layers/library-hangout.png",
  left: "43.2%",
  top: "36.11%",
  width: "20.08%",
};
