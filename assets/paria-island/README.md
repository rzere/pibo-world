# Paria's hand-designed island layers (18 Dec 2026)

All layers are 2732 x 2048 PNG. Every layer except sky-sea.png has a transparent background,
and each object is already placed at its final position on that canvas, so stacking them at (0,0)
rebuilds the scene. The house layer was sent twice (identical); only one copy is kept.

Suggested stacking order, back to front:
sky-sea, clouds, main-island-ground, islet-left-arcade, islet-right-lighthouse,
bush, path-main, path-small, rock-small-right,
then depth-sorted objects: mushroom-house, library, house-puzzle-roof, market-stall,
arcade-machine (on the left islet), lighthouse (on the right islet),
tree-left-green, tree-middle-green, tree-right-autumn, flowers (flat on the ground, no collision).

reference-base-island.png is Paria's flattened base island (ground, trees, rocks, paths, islets).
reference-full-composite.png is all layers stacked together.
