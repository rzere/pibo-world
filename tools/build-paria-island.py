#!/usr/bin/env python3
"""Build the walk mask, collision, and web-sized layers for Paria's island.

Originals stay in assets/paria-island/layers/*.png (2732×2048, stacked at 0,0).
This writes:
  assets/paria-island/webp/*.webp
  assets/paria-island/walk-mask.png
  src/data/pariaIsland.js

Depth rules from Paria:
  the three background trees stay behind the library and the customization house
  the market stall stays in front of the customization house
Characters are sorted by their feet against every depth layer.
"""

from __future__ import annotations

import os
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "paria-island" / "layers"
WEBP = ROOT / "assets" / "paria-island" / "webp"
MASK_PATH = ROOT / "assets" / "paria-island" / "walk-mask.png"
JS_PATH = ROOT / "src" / "data" / "pariaIsland.js"
DEBUG = Path("/tmp/paria-island-debug")

IMAGE_W = 2732
IMAGE_H = 2048
PX = 80.0
# Half the source. 1366×1024 is enough for shores and still light to ship.
MASK_SCALE = 2
MASK_W = IMAGE_W // MASK_SCALE
MASK_H = IMAGE_H // MASK_SCALE
# Display textures. Full canvases would be heavy on a phone; 3/4 keeps edges.
TEX_SCALE = 0.75

# Bottom fraction of each sprite that is solid. The roof stays visual so
# Pibo can walk behind it. Trees use a trunk circle instead.
BASE_FRAC = {
    "library": 0.50,
    "house-puzzle-roof": 0.48,
    "mushroom-house": 0.55,
    "market-stall": 0.70,
    "arcade-machine": 0.78,
    "lighthouse": 0.55,
    "bush": 0.82,
}

# Trees are locked behind these two buildings. The stall is locked in front
# of the customization house. Feet already do this; the bias keeps it if a
# picture shifts by a few pixels.
BEHIND = {
    "tree-left-green": ["library", "house-puzzle-roof"],
    "tree-middle-green": ["library", "house-puzzle-roof"],
    "tree-right-autumn": ["library", "house-puzzle-roof"],
}
IN_FRONT = {
    "market-stall": ["house-puzzle-roof"],
}

GROUND_ORDER = [
    "sky-sea",
    "clouds",
    "main-island-ground",
    "islet-left-arcade",
    "islet-right-lighthouse",
    "path-main",
    "path-small",
    "flowers",
    "rock-small-right",
]

DEPTH_IDS = [
    "bush",
    "rock-wall",
    "mushroom-house",
    "library",
    "house-puzzle-roof",
    "market-stall",
    "arcade-machine",
    "lighthouse",
    "tree-left-green",
    "tree-middle-green",
    "tree-right-autumn",
]


def world_x(px):
    return (px - IMAGE_W / 2) / PX


def world_z(py):
    return (py - IMAGE_H / 2) / PX


def load_rgba(name):
    im = Image.open(SRC / name).convert("RGBA")
    if im.size != (IMAGE_W, IMAGE_H):
        raise SystemExit(f"{name} is {im.size}, expected {(IMAGE_W, IMAGE_H)}")
    return np.asarray(im)


def half(arr):
    im = Image.fromarray(arr, "RGBA") if arr.ndim == 3 else Image.fromarray(arr, "L")
    im = im.resize((MASK_W, MASK_H), Image.Resampling.BOX)
    return np.asarray(im)


def grass_mask(rgba_half):
    r = rgba_half[:, :, 0].astype(np.int16)
    g = rgba_half[:, :, 1].astype(np.int16)
    b = rgba_half[:, :, 2].astype(np.int16)
    a = rgba_half[:, :, 3].astype(np.int16)
    opaque = a > 28
    water = (b > r + 28) & (b > 130) & (g > 90) & (r < 170)
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    grey = (chroma < 30) & (r > 55) & (r < 195) & (g < 185)
    brown = (r > 85) & (r > g + 6) & (r > b + 22) & (g < 175)
    green = (g > 68) & (g + 28 >= r) & (g + 8 >= b) & (g >= b - 6)
    return opaque & green & ~water & ~grey & ~brown


def close_binary(mask, radius):
    im = Image.fromarray(mask.astype(np.uint8) * 255, "L")
    size = radius * 2 + 1
    im = im.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size))
    return np.asarray(im) > 127


def flood_outside(blocked):
    """True where a non-blocked pixel can reach the image border."""
    h, w = blocked.shape
    seen = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not blocked[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not blocked[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if nx < 0 or ny < 0 or nx >= w or ny >= h:
                continue
            if seen[ny, nx] or blocked[ny, nx]:
                continue
            seen[ny, nx] = True
            q.append((nx, ny))
    return seen


def components(mask, min_cells):
    h, w = mask.shape
    seen = np.zeros((h, w), dtype=bool)
    out = []
    ys, xs = np.where(mask)
    for y0, x0 in zip(ys.tolist(), xs.tolist()):
        if seen[y0, x0]:
            continue
        q = deque([(x0, y0)])
        seen[y0, x0] = True
        cells = []
        while q:
            x, y = q.popleft()
            cells.append((x, y))
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if nx < 0 or ny < 0 or nx >= w or ny >= h:
                    continue
                if seen[ny, nx] or not mask[ny, nx]:
                    continue
                seen[ny, nx] = True
                q.append((nx, ny))
        if len(cells) >= min_cells:
            out.append(cells)
    return out


def largest_component_bbox(alpha, thresh=40, min_px=400):
    """Bounding box of the largest opaque blob, ignoring specks."""
    a = alpha > thresh
    # Work at 4px so specks drop out.
    small = a[::4, ::4]
    comps = components(small, max(8, min_px // 16))
    if not comps:
        ys, xs = np.where(a)
        if len(xs) == 0:
            return None
        return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    best = max(comps, key=len)
    xs = np.array([c[0] for c in best]) * 4
    ys = np.array([c[1] for c in best]) * 4
    return int(xs.min()), int(ys.min()), int(xs.max()) + 4, int(ys.max()) + 4


def alpha_bbox(alpha, thresh=12):
    ys, xs = np.where(alpha > thresh)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def convex_hull(points):
    pts = sorted(set((float(x), float(y)) for x, y in points))
    if len(pts) <= 2:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower = []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    upper = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def simplify_loop(points, min_dist=16):
    """Drop hull points that sit on top of the previous kept corner."""
    if len(points) <= 4:
        return points
    kept = [points[0]]
    for p in points[1:]:
        if (p[0] - kept[-1][0]) ** 2 + (p[1] - kept[-1][1]) ** 2 >= min_dist ** 2:
            kept.append(p)
    if len(kept) > 3:
        if (kept[-1][0] - kept[0][0]) ** 2 + (kept[-1][1] - kept[0][1]) ** 2 < min_dist ** 2:
            kept.pop()
    return kept


def poly_world(points):
    hull = simplify_loop(convex_hull(points))
    if len(hull) < 3:
        return []
    return [{"x": round(world_x(x), 3), "z": round(world_z(y), 3)} for x, y in hull]


def point_in_poly(x, z, points):
    inside = False
    n = len(points)
    j = n - 1
    for i in range(n):
        xi, zi = points[i]["x"], points[i]["z"]
        xj, zj = points[j]["x"], points[j]["z"]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / ((zj - zi) or 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def hits_collider(x, z, colliders, pad=0.12):
    for c in colliders:
        if c["type"] == "circle":
            if (x - c["x"]) ** 2 + (z - c["z"]) ** 2 <= (c["radius"] + pad) ** 2:
                return True
        elif c["type"] == "poly":
            if point_in_poly(x, z, c["points"]):
                return True
            # Skin: near an edge counts too.
            for i, p in enumerate(c["points"]):
                q = c["points"][(i + 1) % len(c["points"])]
                if dist_to_seg(x, z, p["x"], p["z"], q["x"], q["z"]) <= pad:
                    return True
        elif c["type"] == "box":
            if abs(x - c["x"]) <= c["halfW"] + pad and abs(z - c["z"]) <= c["halfD"] + pad:
                return True
    return False


def dist_to_seg(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az
    len2 = dx * dx + dz * dz or 1
    t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / len2))
    return ((px - (ax + dx * t)) ** 2 + (pz - (az + dz * t)) ** 2) ** 0.5


def save_webp(im, path, *, lossy_quality=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    if lossy_quality is None:
        im.save(path, "WEBP", lossless=True, quality=100, method=6, exact=True)
    else:
        im.save(path, "WEBP", quality=lossy_quality, method=6, exact=True)


def crop_layer(arr, box, pad=4):
    x0, y0, x1, y1 = box
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(IMAGE_W, x1 + pad)
    y1 = min(IMAGE_H, y1 + pad)
    return arr[y0:y1, x0:x1], (x0, y0, x1, y1)


def resized(arr, scale):
    im = Image.fromarray(arr, "RGBA")
    w = max(1, int(round(im.width * scale)))
    h = max(1, int(round(im.height * scale)))
    return im.resize((w, h), Image.Resampling.LANCZOS)


def base_points(arr, frac, yellow_cut=False):
    a = arr[:, :, 3] > 40
    if yellow_cut:
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        beam = (r > 210) & (g > 170) & (b < 120)
        a = a & ~beam
    # Drop specks so a stray pixel cannot pull the foot line off the building.
    box = largest_component_bbox(a, thresh=0, min_px=400)
    if box is None:
        return []
    x0, y0, x1, y1 = box
    cut = y1 - (y1 - y0) * frac
    region = np.zeros_like(a)
    region[y0:y1, x0:x1] = True
    a = a & region & (np.arange(a.shape[0])[:, None] >= cut)
    ys, xs = np.where(a)
    if len(xs) < 20:
        return []
    return list(zip(xs[::4].tolist(), ys[::4].tolist()))


def trunk_circle(arr):
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    a = arr[:, :, 3] > 40
    brown = a & (r > 70) & (r > g + 8) & (r > b + 12) & (g < 170) & (b < 140)
    ys, xs = np.where(brown)
    if len(xs) < 40:
        return None
    # The ground contact is the bottom edge of the trunk, not the canopy.
    cy = float(ys.max())
    band = ys >= cy - 28
    if band.sum() < 20:
        band = ys >= np.percentile(ys, 80)
    xs, ys = xs[band], ys[band]
    cx = float(np.median(xs))
    core = np.abs(xs - cx) < 48
    if core.sum() > 12:
        xs = xs[core]
        cx = float(np.median(xs))
    rad = float(np.percentile(np.abs(xs - cx), 90))
    rad = max(16.0, min(rad + 4.0, 34.0))
    return {
        "type": "circle",
        "x": round(world_x(cx), 3),
        "z": round(world_z(cy), 3),
        "radius": round(rad / PX, 3),
    }


def boxes_from_mask(mask_half, origin_scale=MASK_SCALE):
    """Horizontal runs of a coarse mask, merged into world boxes."""
    # 8 source pixels per cell keeps the rock wall concave without hundreds of boxes.
    step = max(1, 8 // origin_scale)
    mask_half = mask_half[::step, ::step]
    origin_scale = origin_scale * step
    h, w = mask_half.shape
    runs = []
    for y in range(h):
        x = 0
        row = mask_half[y]
        while x < w:
            if not row[x]:
                x += 1
                continue
            x0 = x
            while x < w and row[x]:
                x += 1
            runs.append([x0, x, y, y + 1])  # x0, x1, y0, y1 in half pixels
    # Merge vertically when the run matches the one above.
    merged = []
    for run in runs:
        if merged:
            prev = merged[-1]
            if prev[0] == run[0] and prev[1] == run[1] and prev[3] == run[2]:
                prev[3] = run[3]
                continue
        merged.append(run)
    boxes = []
    for x0, x1, y0, y1 in merged:
        # Half-pixel edges to source pixels.
        sx0 = x0 * origin_scale
        sx1 = x1 * origin_scale
        sy0 = y0 * origin_scale
        sy1 = y1 * origin_scale
        cx = (sx0 + sx1) / 2
        cy = (sy0 + sy1) / 2
        boxes.append({
            "type": "box",
            "x": round(world_x(cx), 3),
            "z": round(world_z(cy), 3),
            "halfW": round((sx1 - sx0) / 2 / PX, 3),
            "halfD": round((sy1 - sy0) / 2 / PX, 3),
        })
    return boxes


def dilate_binary(mask, radius):
    im = Image.fromarray(mask.astype(np.uint8) * 255, "L")
    im = im.filter(ImageFilter.MaxFilter(radius * 2 + 1))
    return np.asarray(im) > 127


def rock_wall_mask(ground_half, walk):
    """The grey rock ledge on the left of the plateau. The cliff face below
    the grass is a different grey and must stay out of this mask."""
    r = ground_half[:, :, 0].astype(np.int16)
    g = ground_half[:, :, 1].astype(np.int16)
    b = ground_half[:, :, 2].astype(np.int16)
    a = ground_half[:, :, 3].astype(np.int16)
    opaque = a > 28
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    grey = opaque & (chroma < 40) & (r > 30) & (r < 200) & (g < r + 30)
    h, w = grey.shape
    # Source y under 1100 and x under 1500 is the ledge, not the front cliff.
    window = np.zeros_like(grey)
    window[:1100 // MASK_SCALE, :1500 // MASK_SCALE] = True
    blob = dilate_binary(grey & window, 3) & opaque & window
    best = None
    for cells in components(blob, 60):
        if best is None or len(cells) > len(best):
            best = cells
    rock = np.zeros_like(walk)
    if not best:
        return rock
    for x, y in best:
        rock[y, x] = True
    # Fill the dark gaps between stones, but do not eat the grass around them.
    return dilate_binary(rock, 2) & opaque & ~walk


def build_walk(ground, left, right, sky):
    g = grass_mask(half(ground))
    g |= grass_mask(half(left))
    g |= grass_mask(half(right))
    # Fill grass texture holes (brown speckles) without swallowing large rocks.
    closed = close_binary(g, 3)
    opaque = (half(ground)[:, :, 3] > 28) | (half(left)[:, :, 3] > 28) | (half(right)[:, :, 3] > 28)
    outside = flood_outside(closed)
    hole = opaque & ~closed & ~outside
    small = np.zeros_like(hole)
    for cells in components(hole, 8):
        if len(cells) >= 420:
            continue
        for x, y in cells:
            small[y, x] = True
    walk = closed | small
    # Specks and tiny tufts are not islands. The two islets are tens of thousands of cells.
    speck = np.zeros_like(walk)
    for cells in components(walk, 1):
        if len(cells) < 2000:
            for x, y in cells:
                speck[y, x] = True
    walk = walk & ~speck
    rock = rock_wall_mask(half(ground), walk)
    walk = walk & ~rock
    # Cliff and waterfalls are the opaque land that is not the plateau.
    cliff = opaque & ~walk & ~rock
    sky_h = half(sky)
    sr = sky_h[:, :, 0].astype(np.int16)
    sg = sky_h[:, :, 1].astype(np.int16)
    sb = sky_h[:, :, 2].astype(np.int16)
    is_sky = (sr > 160) & (sb > 200) & (sg > 190)
    is_sea = (sg > 170) & (sb > 190) & (sr < 150)
    # Red walk, blue flight (sea and cliff), green sky.
    mask = np.zeros((MASK_H, MASK_W, 3), dtype=np.uint8)
    mask[walk] = (230, 40, 40)
    mask[rock] = (230, 40, 40)  # solid via colliders, still land
    flight = (cliff | is_sea) & ~walk & ~rock
    mask[flight] = (40, 80, 230)
    sky_px = is_sky & ~walk & ~rock & ~cliff
    mask[sky_px] = (40, 150, 60)
    # Anything left (should be little) is sky-block if it touches the top, else sea.
    empty = (mask.sum(axis=2) == 0)
    mask[empty] = (40, 80, 230)
    return walk, rock, mask


def js_str(value, indent=0):
    pad = "  " * indent
    if isinstance(value, dict):
        if not value:
            return "{}"
        lines = ["{"]
        for k, v in value.items():
            key = k if k.isidentifier() else f'"{k}"'
            lines.append(f"{pad}  {key}: {js_str(v, indent + 1)},")
        lines.append(f"{pad}}}")
        return "\n".join(lines)
    if isinstance(value, list):
        if not value:
            return "[]"
        if all(not isinstance(v, (dict, list)) for v in value):
            inner = ", ".join(js_str(v) for v in value)
            return f"[{inner}]"
        lines = ["["]
        for v in value:
            lines.append(f"{pad}  {js_str(v, indent + 1)},")
        lines.append(f"{pad}]")
        return "\n".join(lines)
    if isinstance(value, str):
        return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'
    if isinstance(value, bool):
        return "true" if value else "false"
    if value is None:
        return "null"
    if isinstance(value, float):
        return f"{value:.4f}".rstrip("0").rstrip(".")
    return str(value)


def main():
    DEBUG.mkdir(parents=True, exist_ok=True)
    print("loading ground")
    ground = load_rgba("main-island-ground.png")
    left = load_rgba("islet-left-arcade.png")
    right = load_rgba("islet-right-lighthouse.png")
    sky = load_rgba("sky-sea.png")
    library = load_rgba("library.png")

    walk, rock, mask_rgb = build_walk(ground, left, right, sky)
    Image.fromarray(mask_rgb, "RGB").save(MASK_PATH)
    Image.fromarray(mask_rgb, "RGB").resize((900, 674), Image.Resampling.NEAREST).save(DEBUG / "walk-mask.png")
    print(f"walk cells {int(walk.sum())} rock cells {int(rock.sum())}")

    # Rock wall sprite: copy those pixels (scaled back to full res) from the ground.
    rock_full = np.repeat(np.repeat(rock, MASK_SCALE, axis=0), MASK_SCALE, axis=1)
    rock_full = rock_full[:IMAGE_H, :IMAGE_W]
    # Include a 2px rim so the outline stays with the depth sprite.
    rim = close_binary(rock, 1)
    rim = np.repeat(np.repeat(rim, MASK_SCALE, axis=0), MASK_SCALE, axis=1)[:IMAGE_H, :IMAGE_W]
    rock_arr = ground.copy()
    rock_arr[:, :, 3] = np.where(rim, ground[:, :, 3], 0)

    layers_src = {
        "rock-wall": rock_arr,
    }

    colliders = []

    # Trunks.
    for name in ("tree-left-green", "tree-middle-green", "tree-right-autumn"):
        circle = trunk_circle(load_rgba(f"{name}.png"))
        if not circle:
            raise SystemExit(f"no trunk for {name}")
        circle["id"] = name
        colliders.append(circle)
        print("trunk", name, circle)

    # Building / bush bases.
    for name, frac in BASE_FRAC.items():
        arr = load_rgba(f"{name}.png")
        pts = base_points(arr, frac, yellow_cut=(name == "lighthouse"))
        poly = poly_world(pts)
        if len(poly) < 3:
            raise SystemExit(f"no hull for {name}")
        colliders.append({"id": name, "type": "poly", "points": poly})
        print("poly", name, len(poly))

    for box in boxes_from_mask(rock):
        box["id"] = "rock-wall"
        colliders.append(box)
    print("rock boxes", sum(1 for c in colliders if c["id"] == "rock-wall"))

    # Clip the bush where the library covers it, so the bush can keep its own
    # foot depth without painting over the library wall.
    bush = load_rgba("bush.png")
    cover = library[:, :, 3] > 180
    bush = bush.copy()
    bush[cover, 3] = 0
    layers_src["bush"] = bush

    def bbox_for(name, arr):
        alpha = arr[:, :, 3]
        if name in ("flowers", "clouds", "path-main", "path-small", "rock-small-right", "sky-sea"):
            box = alpha_bbox(alpha, 8 if name != "sky-sea" else 1)
        elif name == "rock-wall":
            box = alpha_bbox(alpha, 8)
        else:
            box = largest_component_bbox(alpha) or alpha_bbox(alpha)
        return box

    # Foot lines from the unclipped art (the bush's front edge, not the clip).
    foot_y = {}
    for name in DEPTH_IDS:
        arr = layers_src.get(name)
        if arr is None:
            arr = load_rgba(f"{name}.png")
        alpha = arr[:, :, 3]
        if name.startswith("tree-"):
            circle = next(c for c in colliders if c["id"] == name)
            # Foot is the bottom of the trunk art, which is the ground contact.
            box = largest_component_bbox(alpha)
            foot_y[name] = box[3]
        elif name == "lighthouse":
            r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
            solid = (a > 40) & ~((r > 210) & (g > 170) & (b < 120))
            ys = np.where(solid)[0]
            foot_y[name] = int(ys.max()) if len(ys) else 436
        else:
            box = largest_component_bbox(alpha) or alpha_bbox(alpha)
            foot_y[name] = box[3]
        print("foot", name, foot_y[name], "z", round(world_z(foot_y[name]), 3))

    records = []
    render_ground = -30

    def emit(name, arr, kind):
        nonlocal render_ground
        box = bbox_for(name, arr)
        if box is None:
            raise SystemExit(f"empty {name}")
        cropped, (x0, y0, x1, y1) = crop_layer(arr, box, pad=0 if name == "sky-sea" else 4)
        im = resized(cropped, 1 if name == "sky-sea" else TEX_SCALE)
        if name == "sky-sea":
            im = im.convert("RGB").resize(
                (int(IMAGE_W * TEX_SCALE), int(IMAGE_H * TEX_SCALE)),
                Image.Resampling.LANCZOS,
            )
            # Sky was cropped then we force full frame. Rebuild from the full image.
            full = Image.fromarray(arr, "RGBA").convert("RGB")
            im = full.resize((int(IMAGE_W * TEX_SCALE), int(IMAGE_H * TEX_SCALE)), Image.Resampling.LANCZOS)
            x0, y0, x1, y1 = 0, 0, IMAGE_W, IMAGE_H
        quality = None
        if name in ("sky-sea", "clouds"):
            quality = 82
        elif name in ("main-island-ground", "islet-left-arcade", "islet-right-lighthouse"):
            quality = 88
        else:
            quality = 92
        path = WEBP / f"{name}.webp"
        save_webp(im, path, lossy_quality=quality)
        cx = (x0 + x1) / 2
        cy = (y0 + y1) / 2
        rec = {
            "id": name,
            "src": f"assets/paria-island/webp/{name}.webp",
            "kind": kind,
            "x": round(world_x(cx), 4),
            "z": round(world_z(cy), 4),
            "w": round((x1 - x0) / PX, 4),
            "h": round((y1 - y0) / PX, 4),
            "pixelWidth": im.width,
            "pixelHeight": im.height,
        }
        if kind == "ground":
            rec["renderOrder"] = render_ground
            render_ground += 1
        else:
            rec["footZ"] = round(world_z(foot_y[name]), 4)
            if name in BEHIND:
                rec["behind"] = BEHIND[name]
            if name in IN_FRONT:
                rec["inFrontOf"] = IN_FRONT[name]
        records.append(rec)
        print(f"webp {name} {im.size} {path.stat().st_size // 1024}KB")

    for name in GROUND_ORDER:
        arr = load_rgba(f"{name}.png")
        emit(name, arr, "ground")
    for name in DEPTH_IDS:
        arr = layers_src.get(name)
        if arr is None:
            arr = load_rgba(f"{name}.png")
        emit(name, arr, "depth")

    by_id = {r["id"]: r for r in records}

    def mask_at(px, py):
        mx = min(MASK_W - 1, max(0, int(px / MASK_SCALE)))
        my = min(MASK_H - 1, max(0, int(py / MASK_SCALE)))
        return tuple(int(v) for v in mask_rgb[my, mx])

    def is_walk_px(px, py):
        r, g, b = mask_at(px, py)
        return r > 180 and b < 120

    def valid_stand(px, py):
        if not is_walk_px(px, py):
            return False
        # Stay far enough inside the grass that the pot does not take off.
        for dx, dy in ((28, 0), (-28, 0), (0, 28), (0, -28)):
            if not is_walk_px(px + dx, py + dy):
                return False
        return not hits_collider(world_x(px), world_z(py), colliders, pad=0.2)

    def snap(px, py, label):
        if valid_stand(px, py):
            return px, py
        for rad in range(4, 220, 4):
            for ang in range(0, 360, 12):
                th = np.deg2rad(ang)
                x = int(px + np.cos(th) * rad)
                y = int(py + np.sin(th) * rad)
                if valid_stand(x, y):
                    print(f"snap {label} {(px, py)} -> {(x, y)}")
                    return x, y
        raise SystemExit(f"no stand for {label} near {(px, py)}")

    doors_px = {
        "start": snap(1500, 1340, "start"),
        "mushroomDoor": snap(1290, 1188, "mushroom"),
        "cottageDoor": snap(1690, 790, "house"),
        "libraryDoor": snap(1340, 780, "library"),
        "marketDoor": snap(2075, 960, "market"),
        "arcadeDoor": snap(340, 560, "arcade"),
        "lighthousePad": snap(2316, 500, "lighthouse"),
    }
    for k, (x, y) in doors_px.items():
        print(f"door {k} px=({x},{y}) world=({world_x(x):.2f},{world_z(y):.2f}) mask={mask_at(x, y)}")

    def anchor_px(name):
        rec = by_id[name]
        # Center of the sprite, a bit toward its foot, used as the "look at" point.
        return rec["x"], rec["footZ"] if "footZ" in rec else rec["z"]

    layout = {
        "start": {"x": round(world_x(doors_px["start"][0]), 3), "z": round(world_z(doors_px["start"][1]), 3)},
        "home": {"x": round(by_id["house-puzzle-roof"]["x"], 3), "z": round(by_id["house-puzzle-roof"]["footZ"], 3)},
        "cottageDoor": {"x": round(world_x(doors_px["cottageDoor"][0]), 3), "z": round(world_z(doors_px["cottageDoor"][1]), 3)},
        "library": {"x": round(by_id["library"]["x"], 3), "z": round(by_id["library"]["footZ"], 3)},
        "libraryDoor": {"x": round(world_x(doors_px["libraryDoor"][0]), 3), "z": round(world_z(doors_px["libraryDoor"][1]), 3)},
        "mushroomDoor": {"x": round(world_x(doors_px["mushroomDoor"][0]), 3), "z": round(world_z(doors_px["mushroomDoor"][1]), 3)},
        "market": {"x": round(by_id["market-stall"]["x"], 3), "z": round(by_id["market-stall"]["footZ"], 3)},
        "marketDoor": {"x": round(world_x(doors_px["marketDoor"][0]), 3), "z": round(world_z(doors_px["marketDoor"][1]), 3)},
        "arcade": {"x": round(by_id["arcade-machine"]["x"], 3), "z": round(by_id["arcade-machine"]["footZ"], 3)},
        "arcadeDoor": {"x": round(world_x(doors_px["arcadeDoor"][0]), 3), "z": round(world_z(doors_px["arcadeDoor"][1]), 3)},
        "lighthouse": {"x": round(by_id["lighthouse"]["x"], 3), "z": round(by_id["lighthouse"]["footZ"], 3)},
        "lighthousePad": {"x": round(world_x(doors_px["lighthousePad"][0]), 3), "z": round(world_z(doors_px["lighthousePad"][1]), 3)},
        "companion": {"x": round(world_x(900), 3), "z": round(world_z(1400), 3)},
        "pino": {"x": round(world_x(980), 3), "z": round(world_z(1460), 3)},
    }

    # Eight homes on the front grass, clear of walls.
    homes = {}
    seeds = [
        ("cat", 1050, 1240),
        ("dog", 1280, 1480),
        ("bunny", 1680, 1320),
        ("panda", 1180, 1360),
        ("frog", 1860, 1280),
        ("penguin", 1520, 1560),
        ("unicorn", 980, 1500),
        ("fox", 1740, 1520),
    ]
    taken = []
    for name, sx, sy in seeds:
        x, y = snap(sx, sy, name)
        homes[name] = {"x": round(world_x(x), 3), "z": round(world_z(y), 3)}
        taken.append((x, y))
        print("home", name, homes[name], "px", (x, y))

    # Islets must be separate walk regions.
    def walk_components():
        return components(walk, 30)

    comps = walk_components()
    print("walk regions", sorted(len(c) for c in comps)[-6:])

    js = f"""/**
 * Paria's island. Generated by tools/build-paria-island.py.
 * Do not hand-edit coordinates; change the layers and rebuild.
 *
 * x grows right, z grows down the picture. One world unit is {int(PX)} source pixels.
 * Depth layers sort by their ground contact (footZ). Trees are clamped behind
 * the library and the customization house. The market stall is clamped in
 * front of the customization house. Flowers, paths, and the small rock stay
 * on the ground, under every character.
 */
export const PX_PER_UNIT = {int(PX)};
export const IMAGE_W = {IMAGE_W};
export const IMAGE_H = {IMAGE_H};
export const PLATE_W = {IMAGE_W / PX};
export const PLATE_H = {IMAGE_H / PX};

export const WALK_MASK = {{
  src: "assets/paria-island/walk-mask.png",
  w: {MASK_W},
  h: {MASK_H},
}};

export const PARIA_LAYERS = {js_str(records, 0)};

export const LAYOUT = {js_str(layout, 0)};

export const COLLIDERS = {js_str(colliders, 0)};

export const CRITTER_HOMES = {js_str(homes, 0)};
"""
    JS_PATH.write_text(js)
    print("wrote", JS_PATH, "layers", len(records), "colliders", len(colliders))

    # Collider overlay on the reference, for a visual check.
    ref = Image.open(ROOT / "assets" / "paria-island" / "reference-full-composite.png").convert("RGB")
    ref.thumbnail((1100, 824))
    scale = ref.width / IMAGE_W
    draw = ImageDraw.Draw(ref)
    def to_px(x, z):
        return ((x * PX + IMAGE_W / 2) * scale, (z * PX + IMAGE_H / 2) * scale)
    for c in colliders:
        if c["type"] == "circle":
            cx, cy = to_px(c["x"], c["z"])
            rad = c["radius"] * PX * scale
            draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), outline=(255, 40, 40), width=2)
        elif c["type"] == "poly":
            draw.line([to_px(p["x"], p["z"]) for p in c["points"]] + [to_px(c["points"][0]["x"], c["points"][0]["z"])], fill=(255, 60, 40), width=2)
        elif c["type"] == "box":
            x0, z0 = c["x"] - c["halfW"], c["z"] - c["halfD"]
            x1, z1 = c["x"] + c["halfW"], c["z"] + c["halfD"]
            draw.rectangle([to_px(x0, z0), to_px(x1, z1)], outline=(40, 80, 255))
    for key in ("start", "mushroomDoor", "cottageDoor", "libraryDoor", "marketDoor", "arcadeDoor", "lighthousePad"):
        draw.ellipse([
            (a - 4, b - 4, a + 4, b + 4)
            for a, b in [to_px(layout[key]["x"], layout[key]["z"])]
        ][0], fill=(255, 220, 40))
    ref.save(DEBUG / "colliders.jpg", quality=88)

    # Static composite in painter order, to compare with her reference.
    order_ids = [
        "sky-sea", "clouds", "main-island-ground", "islet-left-arcade", "islet-right-lighthouse",
        "bush", "path-main", "path-small", "rock-small-right", "flowers",
        "tree-left-green", "tree-middle-green", "tree-right-autumn",
        "library", "house-puzzle-roof", "market-stall", "mushroom-house",
        "arcade-machine", "lighthouse", "rock-wall",
    ]
    canvas = Image.new("RGBA", (IMAGE_W, IMAGE_H), (0, 0, 0, 0))
    for name in order_ids:
        arr = layers_src.get(name)
        if arr is None:
            path = SRC / f"{name}.png"
            if not path.exists():
                continue
            arr = load_rgba(f"{name}.png")
        canvas.alpha_composite(Image.fromarray(arr, "RGBA"))
    small = canvas.resize((1100, 824), Image.Resampling.LANCZOS).convert("RGB")
    small.save(DEBUG / "stack-preview.jpg", quality=88)
    print("preview", DEBUG / "stack-preview.jpg")


if __name__ == "__main__":
    main()
