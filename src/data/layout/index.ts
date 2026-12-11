import groundJson from './ground.json';
import firstJson from './first.json';
import type { Building, FloorId, FloorPlan, Point, Room, RoomKind } from '@/types';
import { FLOORS } from '@/config';

/**
 * Typed view over the JSON that `tools/extract-layout` emits from the CAD.
 *
 * The extractor cannot know what a room is called, so `label` arrives empty
 * and is filled in here. Everything geometric comes from the model and is
 * never edited by hand — re-running the extractor must stay safe.
 */

export interface StairRun {
  footprint: { minX: number; minY: number; maxX: number; maxY: number };
  treads: number;
  bottom: Point;
  top: Point;
  fromZ: number;
  toZ: number;
}

interface RawRoom {
  id: string;
  floor: number;
  polygon: number[][];
  centroid: number[];
  area: number;
  kind: string;
  doorNode: string;
  door: number[] | null;
}

/**
 * Room names, keyed by the extractor's stable ids.
 *
 * Numbered for now: the CAD carries its room names as engraved 3D lettering
 * rather than text, so nothing can be read back from the model. Replacing a
 * value here is all it takes to rename a room across the whole kiosk.
 */
export const ROOM_LABELS: Record<string, string> = {
  r_g_01: 'Room 1',
  r_g_02: 'Room 2',
  r_g_03: 'Room 3',
  r_g_04: 'Room 4',
  r_f_01: 'Room 5',
  r_f_02: 'Room 6',
  r_f_03: 'Room 7',
  r_f_04: 'Room 8',
  r_g_05: 'Main Concourse',
  r_f_05: 'First Floor Concourse',
  r_g_06: 'Staircase',
};

const asPoint = (p: number[]): Point => [p[0] as number, p[1] as number];

function toRoom(raw: RawRoom): Room {
  const room: Room = {
    id: raw.id,
    floor: raw.floor as FloorId,
    polygon: raw.polygon.map(asPoint),
    centroid: asPoint(raw.centroid),
    label: ROOM_LABELS[raw.id] ?? raw.id,
    kind: raw.kind as RoomKind,
    doorNode: raw.doorNode,
  };
  if (raw.kind === 'department') room.departmentId = raw.id;
  return room;
}

function toPlan(raw: typeof groundJson, id: FloorId): FloorPlan {
  return {
    meta: FLOORS[id],
    rooms: (raw.rooms as RawRoom[]).map(toRoom),
    walls: raw.walls.map((w) => ({
      floor: id,
      from: asPoint(w.from),
      to: asPoint(w.to),
      thickness: 3,
    })),
    bounds: raw.bounds,
  };
}

/** Door positions, kept beside the plan because only the graph needs them. */
export const DOORS: Record<string, Point> = Object.fromEntries(
  [...(groundJson.rooms as RawRoom[]), ...(firstJson.rooms as RawRoom[])]
    .filter((r) => r.door !== null)
    .map((r) => [r.id, asPoint(r.door as number[])]),
);

export const STAIRS: Record<FloorId, StairRun[]> = {
  0: groundJson.stairs.map((s) => ({ ...s, bottom: asPoint(s.bottom), top: asPoint(s.top) })),
  1: firstJson.stairs.map((s) => ({ ...s, bottom: asPoint(s.bottom), top: asPoint(s.top) })),
};

export const BUILDING: Building = {
  floors: {
    0: toPlan(groundJson, 0),
    1: toPlan(firstJson as typeof groundJson, 1),
  },
  entranceNode: 'n_entrance',
};

export const ALL_ROOMS: Room[] = [
  ...BUILDING.floors[0].rooms,
  ...BUILDING.floors[1].rooms,
];

/** Rooms a visitor can be routed to. Circulation and voids are not destinations. */
export const DESTINATIONS: Room[] = ALL_ROOMS.filter((r) => r.kind === 'department');

export const roomById = (id: string): Room | undefined =>
  ALL_ROOMS.find((room) => room.id === id);
