import type { FloorPlan, Point } from '@/types';

/** Padding around the plan inside the SVG viewBox, in model mm. */
export const MAP_PADDING = 22;

export function viewBoxOf(plan: FloorPlan) {
  const { minX, minY, maxX, maxY } = plan.bounds;
  return {
    viewBox: [
      minX - MAP_PADDING,
      minY - MAP_PADDING,
      maxX - minX + MAP_PADDING * 2,
      maxY - minY + MAP_PADDING * 2,
    ].join(' '),
    /**
     * Model y runs north-up, SVG y runs down. Flipping the whole drawing is
     * simpler than negating every coordinate, and keeps the JSON readable
     * against the CAD.
     */
    flip: `translate(0, ${minY + maxY}) scale(1, -1)`,
  };
}

/** Counter-flip for text, so labels sit at a model point but read upright. */
export const upright = ([x, y]: Point) => `translate(${x}, ${y}) scale(1, -1)`;

export const pathOf = (points: Point[]) => points.map((p) => p.join(',')).join(' ');
