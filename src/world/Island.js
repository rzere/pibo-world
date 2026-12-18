import * as THREE from "three";
import { PARIA_LAYERS, PLATE_H, PLATE_W } from "../data/pariaIsland.js";
import { DEPTH_PER_Z } from "./iso.js";

/**
 * Paria's island, stacked from her layers.
 *
 * Flat pieces (sky, sea, ground, islets, paths, flowers, the little rock)
 * sit behind every character. Tall pieces sort by the ground contact of
 * their art, the same line Pibo's feet use, so a character walks behind a
 * tree or a house and in front of it.
 *
 * Two orders are locked to her composite:
 * the three background trees stay behind the library and the customization
 * house, and the market stall stays in front of that house.
 */
export class Island {
  constructor(scene, textures) {
    this.group = new THREE.Group();
    this.group.name = "island";
    scene.add(this.group);

    const byId = new Map(PARIA_LAYERS.map((layer) => [layer.id, layer]));
    let skyTexture = null;

    for (const layer of PARIA_LAYERS) {
      // The rock ledge is already painted into the ground. A second copy
      // resamples a hair differently and leaves a bright seam on the stones.
      if (layer.id === "rock-wall") continue;
      const tex = textures.get(layer.src);
      if (!tex) continue;
      const ground = layer.kind !== "depth";
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: layer.id !== "sky-sea",
        alphaTest: ground ? 0.02 : 0.12,
        depthWrite: !ground,
        depthTest: !ground,
        side: THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(layer.w, layer.h), mat);
      const depth = ground ? -4 : depthOf(layer, byId);
      mesh.position.set(layer.x, -layer.z, depth);
      mesh.renderOrder = ground ? (layer.renderOrder ?? -20) : 2;
      mesh.name = layer.id;
      this.group.add(mesh);
      if (layer.id === "sky-sea") skyTexture = tex;
    }

    // A wide phone is wider than the painting. Continue the sky and sea
    // so the sides of the screen are not empty bars.
    if (skyTexture) this._addEdge(skyTexture, -1);
    if (skyTexture) this._addEdge(skyTexture, 1);
  }

  _addEdge(texture, side) {
    const img = texture.image;
    if (!img || !img.width) return;
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    const sx = side < 0 ? 0 : Math.max(0, img.width - 2);
    ctx.drawImage(img, sx, 0, 2, img.height, 0, 0, canvas.width, canvas.height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = texture.colorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearFilter;
    const width = 18;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, PLATE_H),
      new THREE.MeshBasicMaterial({ map, depthWrite: false, depthTest: false }),
    );
    mesh.position.set(side * (PLATE_W / 2 + width / 2 - 0.04), 0, -4.05);
    mesh.renderOrder = -40;
    this.group.add(mesh);
  }

  update() {}
}

/**
 * Camera depth for one tall layer. footZ is the ground contact.
 * `behind` / `inFrontOf` lock Paria's overlaps: trees under the library
 * and the customization house, market stall over that house. Feet already
 * put them there; the nudge keeps the order if two feet land on one line.
 */
function depthOf(layer, byId) {
  let z = layer.footZ ?? 0;
  for (const id of layer.behind || []) {
    const other = byId.get(id);
    if (other?.footZ != null) z = Math.min(z, other.footZ - 0.2);
  }
  for (const id of layer.inFrontOf || []) {
    const other = byId.get(id);
    if (other?.footZ != null) z = Math.max(z, other.footZ + 0.2);
  }
  return z * DEPTH_PER_Z;
}
