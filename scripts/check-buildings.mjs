// Buildings stay solid, and a character inside one is pushed out the front.
// Run: node scripts/check-buildings.mjs
import assert from "node:assert/strict";
import { Collision } from "../src/core/Collision.js";
import { CRITTERS } from "../src/data/critters.js";
import { LAYOUT } from "../src/data/pariaIsland.js";
import { collidersFromPlacements } from "../src/world/layout.js";

const shapes = collidersFromPlacements();
const collision = new Collision(shapes);
const PIBO = 0.32 * 0.4;
const CRITTER = 0.34 * 0.7;

function frontZ(id) {
  const shape = shapes.find((s) => s.id === id && s.points);
  return Math.max(...shape.points.map((p) => p.z));
}

function backZ(id) {
  const shape = shapes.find((s) => s.id === id && s.points);
  return Math.min(...shape.points.map((p) => p.z));
}

function moved(x, z, skin = PIBO) {
  return collision.resolve(x, z, skin);
}

const stallFront = frontZ("market-stall");
for (const [x, z] of [[8.9, -3.2], [8.9, -2.4], [8.7, -1.95], [8.9, -5.2]]) {
  const p = moved(x, z);
  assert.ok(p.z > stallFront, `stall (${x},${z}) exits in front, got z ${p.z}`);
  assert.ok(p.z < stallFront + 0.4, `stall (${x},${z}) stays against the front, got z ${p.z}`);
  assert.ok(Math.abs(p.x - x) < 0.4, `stall (${x},${z}) does not fling sideways, got x ${p.x}`);
  const again = moved(p.x, p.z);
  assert.ok(Math.hypot(again.x - p.x, again.z - p.z) < 0.02, "stall exit is outside");
}

const libFront = frontZ("library");
for (const [x, z] of [[-1, -5.6], [-1, -7.4], [-0.4, -8.4]]) {
  const p = moved(x, z);
  assert.ok(p.z > libFront, `library (${x},${z}) exits in front, got z ${p.z} back is ${backZ("library")}`);
  assert.ok(p.z > -5, `library (${x},${z}) is not left behind the shelves, got z ${p.z}`);
}
// A spot nearer the right wall leaves by that side, still outside the shelves.
const libSide = moved(0.2, -6.2);
assert.ok(libSide.x > 1.05, `library side exit stays to the right, got x ${libSide.x}`);
assert.ok(libSide.z > backZ("library") + 1, `library side exit is not behind the roof, got z ${libSide.z}`);
const libSideAgain = moved(libSide.x, libSide.z);
assert.ok(Math.hypot(libSideAgain.x - libSide.x, libSideAgain.z - libSide.z) < 0.02);

const houseFront = frontZ("house-puzzle-roof");
const house = moved(5, -6);
assert.ok(house.z > houseFront, `house exits in front, got ${house.z}`);

const mushFront = frontZ("mushroom-house");
const mush = moved(-1, 0.2);
assert.ok(mush.z > mushFront, `mushroom exits in front, got ${mush.z}`);

const arcadeFront = frontZ("arcade-machine");
const arcade = moved(-12.85, -8.2);
assert.ok(arcade.z > arcadeFront, `arcade exits in front, got ${arcade.z}`);
assert.ok(arcade.x < -11.2 && arcade.x > -14.6, `arcade stays on the islet, got x ${arcade.x}`);

const lightFront = frontZ("lighthouse");
const light = moved(12, -9.6);
assert.ok(light.z > lightFront - 0.05, `lighthouse is not left behind the tower, got ${light.z}`);

// Brushing a side slides along it. It does not teleport to the door.
const side = moved(1.35, -6.2);
assert.ok(side.x > 1.2, `library side stays on the side, got x ${side.x}`);
assert.ok(Math.abs(side.z - -6.2) < 0.45, `library side keeps its depth, got z ${side.z}`);

// Standing just behind the art is already outside. Do not fling that spot to the door.
const behind = moved(8.9, -6.15);
assert.ok(behind.z < -5.5, `behind the stall stays behind, got z ${behind.z}`);

const doors = [
  ["library", LAYOUT.libraryDoor, 1.45],
  ["house", LAYOUT.cottageDoor, 1.45],
  ["mushroom", LAYOUT.mushroomDoor, 1.45],
  ["stall", LAYOUT.marketDoor, 1.6],
  ["arcade", LAYOUT.arcadeDoor, 2.15],
  ["lighthouse", LAYOUT.lighthousePad, 2.15],
];
for (const [name, spot, range] of doors) {
  const p = moved(spot.x, spot.z);
  const dist = Math.hypot(p.x - spot.x, p.z - spot.z);
  assert.ok(dist < range, `${name} door stays in reach, moved ${dist.toFixed(2)}`);
  assert.ok(dist < 0.35, `${name} door itself is outside the walls, moved ${dist.toFixed(2)}`);
}

for (const id of ["rock-wall", "rock-small-front", "rock-small-right"]) {
  assert.ok(shapes.some((s) => s.id === id && s.jumpable), `${id} stays jumpable`);
}
for (const id of ["tree-left-green", "tree-middle-green", "tree-right-autumn", "bush"]) {
  assert.ok(shapes.some((s) => s.id === id), `${id} collider remains`);
}
assert.equal(shapes.filter((s) => s.jumpable && s.id === "library").length, 0);

for (const critter of CRITTERS) {
  const p = moved(critter.x, critter.z, CRITTER);
  const dist = Math.hypot(p.x - critter.x, p.z - critter.z);
  assert.ok(dist < 0.05, `${critter.id} home is outside the walls, pushed ${dist.toFixed(2)} to (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
}

console.log("building colliders ok");
