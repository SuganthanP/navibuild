/**
 * Room recovery from a set of wall segments.
 *
 * The approach is a raster flood fill rather than a planar-graph
 * arrangement. The model is plate-built, so every wall arrives as two
 * parallel surfaces a plate-thickness apart; rasterising both and filling
 * the gaps between them sidesteps the whole problem of pairing surfaces
 * into centrelines and resolving T-junctions, and it degrades gracefully
 * if the CAD ever gains a non-orthogonal wall.
 */

const WALL = 1;
const UNSEEN = 0;
const OUTSIDE = 2;

/** 1 mm cells. Plates are 3 mm, so a wall is always at least 3 cells thick. */
export const CELL = 1;

function rasterise(segments, frame) {
  const { minX, minY, width, height } = frame;
  const grid = new Uint8Array(width * height);
  const plot = (x, y) => {
    const cx = Math.round((x - minX) / CELL);
    const cy = Math.round((y - minY) / CELL);
    if (cx >= 0 && cx < width && cy >= 0 && cy < height) grid[cy * width + cx] = WALL;
  };
  for (const { a, b } of segments) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      plot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    }
  }
  return grid;
}

/** 4-connected fill, so a single-cell wall line is never leaked through. */
function fill(grid, frame, startIndex, mark) {
  const { width, height } = frame;
  const stack = [startIndex];
  const cells = [];
  grid[startIndex] = mark;
  while (stack.length > 0) {
    const index = stack.pop();
    cells.push(index);
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0 && grid[index - 1] === UNSEEN) { grid[index - 1] = mark; stack.push(index - 1); }
    if (x < width - 1 && grid[index + 1] === UNSEEN) { grid[index + 1] = mark; stack.push(index + 1); }
    if (y > 0 && grid[index - width] === UNSEEN) { grid[index - width] = mark; stack.push(index - width); }
    if (y < height - 1 && grid[index + width] === UNSEEN) { grid[index + width] = mark; stack.push(index + width); }
  }
  return cells;
}

/**
 * Outline of a filled region, walked along cell edges rather than cell
 * centres so the result lands on the true wall face.
 *
 * Two regions can meet at a single corner, which leaves a vertex with two
 * outgoing boundary edges. Taking the sharpest right turn at such a vertex
 * keeps the region on the left and stays on one loop; picking arbitrarily
 * jumps between loops and the trace dies after a couple of steps.
 */
function traceOutline(cells, frame, mark, grid) {
  const { width, minX, minY } = frame;
  /** @type {Map<string, [number, number][]>} */
  const out = new Map();
  const key = (p) => `${p[0]}:${p[1]}`;
  const add = (p, q) => {
    const k = key(p);
    const list = out.get(k);
    if (list) list.push(q);
    else out.set(k, [q]);
  };

  for (const index of cells) {
    const x = index % width;
    const y = (index - x) / width;
    // Counter-clockwise winding in a y-up frame: region stays on the left.
    if (grid[index - width] !== mark) add([x, y], [x + 1, y]);
    if (grid[index + 1] !== mark) add([x + 1, y], [x + 1, y + 1]);
    if (grid[index + width] !== mark) add([x + 1, y + 1], [x, y + 1]);
    if (grid[index - 1] !== mark) add([x, y + 1], [x, y]);
  }
  if (out.size === 0) return [];

  // The lowest-then-leftmost vertex is always on the outer boundary, and the
  // edge leaving it runs +x along the bottom of the region.
  let startVertex = null;
  for (const k of out.keys()) {
    const v = k.split(':').map(Number);
    if (
      startVertex === null ||
      v[1] < startVertex[1] ||
      (v[1] === startVertex[1] && v[0] < startVertex[0])
    ) {
      startVertex = v;
    }
  }

  /** Clockwise preference: right turn, then straight, then left, then back. */
  const rank = (incoming, step) => {
    const cross = incoming[0] * step[1] - incoming[1] * step[0];
    const dot = incoming[0] * step[0] + incoming[1] * step[1];
    if (cross < 0) return 0;
    if (dot > 0) return 1;
    if (cross > 0) return 2;
    return 3;
  };

  const loop = [startVertex];
  let current = startVertex;
  let incoming = [1, 0];
  const guard = out.size * 2 + 8;

  for (let i = 0; i < guard; i++) {
    const options = out.get(key(current));
    if (!options || options.length === 0) break;
    let best = 0;
    let bestRank = 9;
    for (let j = 0; j < options.length; j++) {
      const step = [options[j][0] - current[0], options[j][1] - current[1]];
      const r = rank(incoming, step);
      if (r < bestRank) { bestRank = r; best = j; }
    }
    const next = options.splice(best, 1)[0];
    incoming = [next[0] - current[0], next[1] - current[1]];
    current = next;
    if (next[0] === startVertex[0] && next[1] === startVertex[1]) break;
    loop.push(next);
  }

  // Drop collinear runs, then convert cell coordinates back to model mm.
  const corners = [];
  for (let i = 0; i < loop.length; i++) {
    const prev = loop[(i - 1 + loop.length) % loop.length];
    const here = loop[i];
    const next = loop[(i + 1) % loop.length];
    const cross =
      (here[0] - prev[0]) * (next[1] - here[1]) - (here[1] - prev[1]) * (next[0] - here[0]);
    if (cross !== 0) corners.push(here);
  }
  return corners.map(([x, y]) => [
    Math.round((minX + x * CELL - CELL / 2) * 10) / 10,
    Math.round((minY + y * CELL - CELL / 2) * 10) / 10,
  ]);
}

function area(polygon) {
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function centroid(cells, frame) {
  const { width, minX, minY } = frame;
  let sx = 0;
  let sy = 0;
  for (const index of cells) {
    const x = index % width;
    sx += x;
    sy += (index - x) / width;
  }
  return [
    Math.round((minX + (sx / cells.length) * CELL) * 10) / 10,
    Math.round((minY + (sy / cells.length) * CELL) * 10) / 10,
  ];
}

/**
 * @param segments  wall segments from section()
 * @param footprint the plan limits; the model is open to the south, so the
 *                  footprint edge stands in for the building line there
 * @param minArea   ignore slivers between plate faces
 */
export function findRooms(segments, footprint, minArea = 400) {
  const width = Math.ceil((footprint.maxX - footprint.minX) / CELL) + 3;
  const height = Math.ceil((footprint.maxY - footprint.minY) / CELL) + 3;
  const frame = { minX: footprint.minX - CELL, minY: footprint.minY - CELL, width, height };

  const grid = rasterise(segments, frame);

  // Seal the frame edge so the fill cannot escape, then discard the ring.
  for (let x = 0; x < width; x++) {
    grid[x] = OUTSIDE;
    grid[(height - 1) * width + x] = OUTSIDE;
  }
  for (let y = 0; y < height; y++) {
    grid[y * width] = OUTSIDE;
    grid[y * width + width - 1] = OUTSIDE;
  }

  const rooms = [];
  let mark = 3;
  for (let index = 0; index < grid.length; index++) {
    if (grid[index] !== UNSEEN) continue;
    const cells = fill(grid, frame, index, mark);
    const polygon = traceOutline(cells, frame, mark, grid);
    mark += 1;
    if (polygon.length < 4) continue;
    const size = area(polygon);
    if (size < minArea) continue;
    rooms.push({
      polygon,
      centroid: centroid(cells, frame),
      area: Math.round(size),
      cellCount: cells.length,
    });
  }
  return rooms.sort((a, b) => b.area - a.area);
}
