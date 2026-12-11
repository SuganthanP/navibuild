import type { FloorId, Point, RoomKind } from '@/types';

/**
 * Places a visitor can be sent that are not rooms in the CAD.
 *
 * Reception is a desk standing in the open concourse, not a walled space, so
 * the extractor finds no polygon for it — only the 63 mm signage plate on the
 * west wall. Its position here is that plate's, taken from the model and
 * nudged clear of the wall to where someone would actually stand.
 *
 * Add a landmark here and it becomes routable, searchable and visible on both
 * the plan and the 3D view with no other change.
 */
export interface Landmark {
  /** Same id space as extracted rooms. */
  id: string;
  floor: FloorId;
  label: string;
  /** Where the visitor ends up, in model mm. */
  at: Point;
  kind: RoomKind;
  /** Half-width of the marker drawn on the map, in model mm. */
  extent: number;
  synonyms?: string[];
}

export const LANDMARKS: Landmark[] = [
  {
    id: 'r_g_reception',
    floor: 0,
    label: 'Reception',
    // Signage plate sits at x = -220.5, y = -77.4 on the west wall.
    at: [-208, -77.4],
    kind: 'facility',
    extent: 16,
    synonyms: ['front desk', 'help', 'enquiry', 'information'],
  },
];

/** A square marker centred on the landmark, used where a polygon is required. */
export const landmarkPolygon = ({ at, extent }: Landmark): Point[] => [
  [at[0] - extent, at[1] - extent],
  [at[0] + extent, at[1] - extent],
  [at[0] + extent, at[1] + extent],
  [at[0] - extent, at[1] + extent],
];
