/**
 * Named places on Paria's island, plus the map math the teacher desk uses.
 * World origin is the center of the painting. x grows right, z grows down.
 */
import { PLATE_H, PLATE_W } from "../data/pariaIsland.js";

export const PLACE_LABELS = {
  "home-island": "Home island",
  library: "Library",
  "art-room": "Art room",
  "my-room": "My room",
  market: "Pibo Market",
  arcade: "Arcade",
  lighthouse: "Lighthouse",
  "arcade-islet": "Arcade islet",
  "lighthouse-islet": "Lighthouse islet",
  sea: "Sea",
};

export const PLACE_IDS = Object.keys(PLACE_LABELS);

export const ANIMALS = ["Cat", "Dog", "Bunny", "Panda", "Frog", "Penguin", "Unicorn", "Fox"];

export function placeLabel(id) {
  return PLACE_LABELS[id] || "Island";
}

export function cleanPlace(value) {
  const id = String(value || "").trim();
  return PLACE_IDS.includes(id) ? id : "home-island";
}

export function cleanAnimal(value) {
  const name = String(value || "").trim();
  return ANIMALS.find((item) => item.toLowerCase() === name.toLowerCase()) || "";
}

export function cleanCoord(value, half) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const limit = Number(half) || 0;
  return Math.round(Math.max(-limit, Math.min(limit, n)) * 100) / 100;
}

export function cleanPoint(x, z) {
  return {
    x: cleanCoord(x, PLATE_W / 2),
    z: cleanCoord(z, PLATE_H / 2),
  };
}

/** Percent position on the island painting. */
export function mapPercent(x, z) {
  const point = cleanPoint(x, z);
  return {
    left: ((point.x / PLATE_W) + 0.5) * 100,
    top: ((point.z / PLATE_H) + 0.5) * 100,
  };
}

export { PLATE_H, PLATE_W };
