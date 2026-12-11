/**
 * Horizontal section through the solid: vertical planar faces that straddle
 * the cut height become wall lines in plan.
 */

/** A vertical plane projects to a single line in plan, so a face becomes a segment. */
function faceToSegment(face) {
  const [nx, ny] = face.normal;
  // In-plane horizontal direction is the normal rotated 90 degrees.
  const dx = -ny;
  const dy = nx;
  let lo = Infinity;
  let hi = -Infinity;
  let loPoint = null;
  let hiPoint = null;
  for (const [x, y] of face.loop) {
    const t = x * dx + y * dy;
    if (t < lo) { lo = t; loPoint = [x, y]; }
    if (t > hi) { hi = t; hiPoint = [x, y]; }
  }
  return loPoint && hiPoint ? { a: loPoint, b: hiPoint, length: hi - lo } : null;
}

const zRange = (face) => {
  let min = Infinity;
  let max = -Infinity;
  for (const point of face.loop) {
    if (point[2] < min) min = point[2];
    if (point[2] > max) max = point[2];
  }
  return [min, max];
};

/**
 * @param faces  planar faces from parse-step
 * @param z      cut height in model mm
 * @param minLength  discard slivers: plate end caps are only as long as the
 *                   plate is thick, and carry no plan information
 */
export function section(faces, z, minLength = 6) {
  const segments = [];
  for (const face of faces) {
    if (Math.abs(face.normal[2]) > 0.1) continue; // not a wall
    const [zMin, zMax] = zRange(face);
    if (z < zMin || z > zMax) continue;
    const segment = faceToSegment(face);
    if (segment && segment.length >= minLength) {
      // Height is carried through for the 3D view: a plan needs x and y, a
      // building needs to know how tall each plate stands and where it sits.
      segments.push({ ...segment, solid: face.solid, zMin, zMax, normal: face.normal });
    }
  }
  return segments;
}

export function bounds(segments) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { a, b } of segments) {
    minX = Math.min(minX, a[0], b[0]);
    maxX = Math.max(maxX, a[0], b[0]);
    minY = Math.min(minY, a[1], b[1]);
    maxY = Math.max(maxY, a[1], b[1]);
  }
  return { minX, minY, maxX, maxY };
}


/**
 * Wall faces arrive in pairs — the two sides of one acrylic plate. Pairing
 * them back into centrelines with a real thickness is what lets the 3D view
 * extrude a solid wall instead of two sheets of paper 3 mm apart.
 */
export function mergePlates(segments, { maxThickness = 6 } = {}) {
  const used = new Set();
  const plates = [];
  const round = (n) => Math.round(n * 10) / 10;

  const axisOf = (s) =>
    Math.abs(s.a[0] - s.b[0]) < 0.05 ? 'x' : Math.abs(s.a[1] - s.b[1]) < 0.05 ? 'y' : null;

  for (let i = 0; i < segments.length; i++) {
    if (used.has(i)) continue;
    const a = segments[i];
    const axis = axisOf(a);
    if (axis === null) continue;

    // The coordinate the plate is pinned at, and the span it covers.
    const pin = axis === 'x' ? a.a[0] : a.a[1];
    const spanA = axis === 'x' ? [a.a[1], a.b[1]] : [a.a[0], a.b[0]];
    const loA = Math.min(...spanA);
    const hiA = Math.max(...spanA);

    let partner = -1;
    let bestGap = Infinity;
    for (let j = i + 1; j < segments.length; j++) {
      if (used.has(j)) continue;
      const b = segments[j];
      if (axisOf(b) !== axis) continue;
      const gap = Math.abs((axis === 'x' ? b.a[0] : b.a[1]) - pin);
      if (gap < 0.05 || gap > maxThickness) continue;
      if (Math.abs(b.zMin - a.zMin) > 1 || Math.abs(b.zMax - a.zMax) > 1) continue;
      const spanB = axis === 'x' ? [b.a[1], b.b[1]] : [b.a[0], b.b[0]];
      const overlap =
        Math.min(hiA, Math.max(...spanB)) - Math.max(loA, Math.min(...spanB));
      if (overlap < 5) continue;
      if (gap < bestGap) { bestGap = gap; partner = j; }
    }

    used.add(i);
    let thickness = 3;
    let centre = pin;
    let lo = loA;
    let hi = hiA;

    if (partner !== -1) {
      const b = segments[partner];
      used.add(partner);
      const pinB = axis === 'x' ? b.a[0] : b.a[1];
      thickness = round(Math.abs(pinB - pin));
      centre = round((pin + pinB) / 2);
      const spanB = axis === 'x' ? [b.a[1], b.b[1]] : [b.a[0], b.b[0]];
      lo = Math.min(lo, Math.min(...spanB));
      hi = Math.max(hi, Math.max(...spanB));
    }

    plates.push({
      axis,
      from: axis === 'x' ? [centre, round(lo)] : [round(lo), centre],
      to: axis === 'x' ? [centre, round(hi)] : [round(hi), centre],
      thickness,
      zMin: round(a.zMin),
      zMax: round(a.zMax),
    });
  }
  return plates;
}
