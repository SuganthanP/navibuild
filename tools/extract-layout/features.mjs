/**
 * Non-wall things the plan needs: staircases, signage plates and furniture.
 * All of it is recovered from solid geometry — the CAD names its bodies
 * "Body26", "Body38" and so on, so nothing can be identified by name.
 */

const solidBounds = (faces) => {
  const bySolid = new Map();
  for (const face of faces) {
    let box = bySolid.get(face.solid);
    if (!box) {
      box = { minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity, horizontal: [] };
      bySolid.set(face.solid, box);
    }
    for (const [x, y, z] of face.loop) {
      box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x);
      box.minY = Math.min(box.minY, y); box.maxY = Math.max(box.maxY, y);
      box.minZ = Math.min(box.minZ, z); box.maxZ = Math.max(box.maxZ, z);
    }
    if (Math.abs(face.normal[2]) > 0.9) {
      const xs = face.loop.map((p) => p[0]);
      const ys = face.loop.map((p) => p[1]);
      box.horizontal.push({
        z: face.loop[0][2],
        minX: Math.min(...xs), maxX: Math.max(...xs),
        minY: Math.min(...ys), maxY: Math.max(...ys),
      });
    }
  }
  return bySolid;
};

const round = (n) => Math.round(n * 10) / 10;

/**
 * A staircase is a solid whose horizontal faces climb in regular steps.
 * Four blocks at one height are seating; ten faces at ten heights are a flight.
 */
export function findStairs(faces, { minTreads = 4 } = {}) {
  const stairs = [];
  for (const [solid, box] of solidBounds(faces)) {
    const levels = [...new Set(box.horizontal.map((f) => Math.round(f.z * 10) / 10))].sort(
      (a, b) => a - b,
    );
    if (levels.length < minTreads) continue;
    const rises = levels.slice(1).map((z, i) => z - levels[i]);
    const mean = rises.reduce((a, b) => a + b, 0) / rises.length;
    if (mean < 2) continue; // stacked faces of a flat plate, not a flight
    // Engraved lettering also stacks small faces at regular heights; a flight
    // has to be big enough to walk on and tall enough to reach a storey.
    const footX = box.maxX - box.minX;
    const footY = box.maxY - box.minY;
    if (Math.min(footX, footY) < 25 || box.maxZ - box.minZ < 30) continue;
    const regular = rises.every((r) => Math.abs(r - mean) < mean * 0.35);
    if (!regular) continue;

    // Treads advance along one axis; the bottom tread is the widest footprint.
    const sorted = [...box.horizontal].sort((a, b) => a.z - b.z);
    const lowest = sorted[0];
    const highest = sorted.at(-1);
    const alongX = Math.abs(box.maxX - box.minX) > Math.abs(box.maxY - box.minY);
    const bottom = alongX
      ? [round(lowest.minX), round((box.minY + box.maxY) / 2)]
      : [round((box.minX + box.maxX) / 2), round(lowest.minY)];
    const top = alongX
      ? [round(highest.maxX), round((box.minY + box.maxY) / 2)]
      : [round((box.minX + box.maxX) / 2), round(highest.maxY)];

    stairs.push({
      solid,
      treads: levels.length - 1,
      rise: round(mean),
      footprint: {
        minX: round(box.minX), minY: round(box.minY),
        maxX: round(box.maxX), maxY: round(box.maxY),
      },
      fromZ: round(box.minZ),
      toZ: round(box.maxZ),
      bottom,
      top,
    });
  }
  return stairs;
}

/**
 * Signage plates: thin uprights mounted on a wall face, well above the floor.
 * They matter because a sign marks a doorway — the CAD has no door openings,
 * so the signs are the only evidence of where each room is entered.
 */
export function findSigns(faces, { slabZ, storey }) {
  const signs = [];
  for (const [solid, box] of solidBounds(faces)) {
    const dx = box.maxX - box.minX;
    const dy = box.maxY - box.minY;
    const dz = box.maxZ - box.minZ;
    const thin = Math.min(dx, dy);
    const wide = Math.max(dx, dy);
    if (thin > 4 || wide < 20 || wide > 80) continue;
    if (dz < 15 || dz > 40) continue;
    const base = box.minZ - slabZ;
    if (base < storey * 0.4 || base > storey) continue; // mounted at eye level
    signs.push({
      solid,
      at: [round((box.minX + box.maxX) / 2), round((box.minY + box.maxY) / 2)],
      width: round(wide),
      /** Wall axis the plate is mounted on. */
      facing: dx > dy ? 'y' : 'x',
    });
  }
  return signs.sort((a, b) => a.at[0] - b.at[0]);
}
