/**
 * NAVIBUILD domain types.
 *
 * All geometry is expressed in MODEL MILLIMETRES, taken straight from
 * Hospital_Navibuild_450.step. The CAD is the single source of truth for
 * coordinates; nothing in this app invents a position.
 *
 * Axes follow the STEP file: +x east, +y north, +z up. Floor slab tops sit
 * at z = 0 (ground) and z = 83 (first); storey height is 83 mm.
 */

// ── Floors ──────────────────────────────────────────────────────────────

export type FloorId = 0 | 1;

export interface FloorMeta {
  id: FloorId;
  /** Shown on tabs and in instructions. */
  name: string;
  /** Tab label where the full name would crowd out the view controls. */
  shortName: string;
  /** Slab top in model mm. */
  slabZ: number;
  /** Height at which the CAD was sectioned to extract this plan. */
  sectionZ: number;
}

// ── Rooms ───────────────────────────────────────────────────────────────

/**
 * Drives map fill colour, search weighting and instruction phrasing.
 * `corridor` rooms are circulation space and are never destinations.
 */
export type RoomKind =
  | 'department'
  | 'facility'
  | 'corridor'
  | 'waiting'
  | 'vertical'
  | 'emergency'
  | 'entrance';

export type Point = readonly [x: number, y: number];

export interface Room {
  /** Stable id emitted by the extractor, e.g. `r_g_04`. */
  id: string;
  floor: FloorId;
  /** Closed polygon in model mm, counter-clockwise, first point not repeated. */
  polygon: Point[];
  /** Label anchor — polygon centroid, nudged to stay inside concave shapes. */
  centroid: Point;
  /** Human-facing name. Populated at the labelling gate, not by the extractor. */
  label: string;
  /**
   * Shorter form for map pills, where the full name will not fit inside a
   * room. Falls back to `label` when absent.
   */
  shortLabel?: string;
  kind: RoomKind;
  /** FK into `departments.ts` when kind === 'department'. */
  departmentId?: string;
  /** Graph node at this room's doorway; the routing target. */
  doorNode: string;
  /** Extra terms the search should match, e.g. ['toilet', 'restroom']. */
  synonyms?: string[];
}

export interface WallSegment {
  floor: FloorId;
  from: Point;
  to: Point;
  /** Plate thickness in model mm, from the CAD. */
  thickness: number;
}

export interface FloorPlan {
  meta: FloorMeta;
  rooms: Room[];
  walls: WallSegment[];
  /** Tight bounds of this floor's walls, used for the SVG viewBox. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export interface Building {
  floors: Record<FloorId, FloorPlan>;
  /** Where every route starts unless an appointment says otherwise. */
  entranceNode: string;
}

// ── Navigation graph ────────────────────────────────────────────────────

export type NodeKind = 'junction' | 'door' | 'entrance' | 'stair' | 'exit';

export interface GraphNode {
  id: string;
  floor: FloorId;
  at: Point;
  kind: NodeKind;
  /**
   * Named feature at this node, injected into instructions as
   * "turn left at the waiting hall". Omitted for plain junctions.
   */
  landmark?: string;
  /** Room this node serves, for door and exit nodes. */
  roomId?: string;
}

/**
 * `vertical` edges join the aligned stair nodes on floor 0 and floor 1.
 * The model has stairs only — no lift — so `transition` is always 'stair'
 * where present.
 */
export interface GraphEdge {
  from: string;
  to: string;
  /** Edge length in model mm. Vertical edges use the storey height. */
  weight: number;
  transition?: 'stair';
}

export interface NavGraph {
  nodes: Record<string, GraphNode>;
  edges: GraphEdge[];
  /** Adjacency, precomputed once at load. */
  adjacency: Record<string, GraphEdge[]>;
}

// ── Routing results ─────────────────────────────────────────────────────

export interface FloorSegment {
  floor: FloorId;
  /** Polyline to draw on this floor's map, in model mm. */
  points: Point[];
  /** Length of this segment in model mm. */
  distance: number;
}

export type Turn =
  | 'start'
  | 'straight'
  | 'slight-left'
  | 'slight-right'
  | 'left'
  | 'right'
  | 'sharp-left'
  | 'sharp-right'
  | 'stair-up'
  | 'stair-down'
  | 'arrive';

export interface Instruction {
  index: number;
  turn: Turn;
  /** Rendered sentence, e.g. "Turn left at the waiting hall". */
  text: string;
  /** Distance to walk after taking this turn, in model mm. */
  distance: number;
  floor: FloorId;
  /** Where on the map this instruction happens, for step highlighting. */
  at: Point;
}

export interface Route {
  /** Node ids in visiting order. */
  nodes: string[];
  segments: FloorSegment[];
  instructions: Instruction[];
  /** Total walking distance in model mm, stair runs included. */
  distance: number;
  destination: Room;
  /** True when the route changes floor. */
  crossFloor: boolean;
}

// ── Hospital records (fictional prototype data) ─────────────────────────

export interface Doctor {
  id: string;
  name: string;
  /** e.g. "MS Orthopaedics". */
  qualification: string;
  departmentId: string;
}

export interface Department {
  id: string;
  name: string;
  floor: FloorId;
  /** Room that this department occupies. */
  roomId: string;
  doctorIds: string[];
  synonyms?: string[];
}

export interface Appointment {
  /** e.g. "NAV1001". */
  id: string;
  patientName: string;
  doctorId: string;
  departmentId: string;
  /** Display string only; no real scheduling in the prototype. */
  slot: string;
}

// ── Kiosk shell ─────────────────────────────────────────────────────────

export type Screen =
  | 'welcome'
  | 'appointment'
  | 'departments'
  | 'emergency'
  | 'map'
  | 'navigation'
  | 'complete';
