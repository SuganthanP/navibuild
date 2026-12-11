import groundJson from './ground.json';
import firstJson from './first.json';
import type { Building, FloorId, FloorPlan, Point, Room, RoomKind } from '@/types';
import { FLOORS } from '@/config';
import { LANDMARKS, landmarkPolygon } from '../landmarks';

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
 * The CAD carries its room names as engraved 3D lettering rather than text,
 * so nothing can be read back from the model — these come from the physical
 * model's signage. Ids run west to east on each floor, matching the order the
 * boards appear on the build. Renaming a room is an edit here and nowhere else.
 */
export const ROOM_LABELS: Record<string, string> = {
  // Ground floor, west to east.
  r_g_01: 'Ophthalmology',
  r_g_02: 'Gynaecology',
  r_g_03: 'Ear, Nose & Throat',
  r_g_04: 'Emergency',
  // First floor, west to east.
  r_f_01: 'Neurology',
  r_f_02: 'Cardiology',
  r_f_03: 'Radiology',
  r_f_04: 'Orthopaedics',
  // Circulation.
  r_g_05: 'Main Concourse',
  r_f_05: 'First Floor Concourse',
  r_g_06: 'Staircase',
};

/**
 * Short forms for the map, where a full department name is wider than the
 * room it names. Everywhere else — tiles, directions, appointment cards —
 * uses the full name.
 */
const ROOM_SHORT_LABELS: Record<string, string> = {
  r_g_01: 'Eye',
  r_g_02: 'Gynae',
  r_g_03: 'ENT',
  r_f_01: 'Neuro',
  r_f_02: 'Cardio',
  r_f_03: 'Radio',
  r_f_04: 'Ortho',
};

/** Search terms beyond the printed name, so visitors find a room by its trade. */
const ROOM_SYNONYMS: Record<string, string[]> = {
  r_g_01: ['eye', 'optical', 'vision', 'sight', 'optometry'],
  r_g_02: ['gynaecology', 'gynecology', 'gyno', 'obstetrics', 'maternity', "women's health"],
  r_g_03: ['ent', 'ear', 'nose', 'throat', 'otolaryngology', 'hearing'],
  r_g_04: ['casualty', 'accident', 'urgent', 'a&e', 'trauma'],
  r_f_01: ['neurology', 'neuro', 'brain', 'nerve', 'seizure'],
  r_f_02: ['cardiology', 'cardio', 'heart', 'cardiac', 'ecg'],
  r_f_03: ['radiology', 'radio', 'x-ray', 'xray', 'scan', 'imaging', 'ultrasound'],
  r_f_04: ['orthopaedics', 'orthopedics', 'ortho', 'bone', 'fracture', 'joint'],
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
  const synonyms = ROOM_SYNONYMS[raw.id];
  if (synonyms !== undefined) room.synonyms = synonyms;
  const short = ROOM_SHORT_LABELS[raw.id];
  if (short !== undefined) room.shortLabel = short;
  return room;
}

/** Landmarks become rooms so the map, search and router need no special case. */
function landmarkRooms(floor: FloorId): Room[] {
  return LANDMARKS.filter((landmark) => landmark.floor === floor).map((landmark) => {
    const room: Room = {
      id: landmark.id,
      floor: landmark.floor,
      polygon: landmarkPolygon(landmark),
      centroid: landmark.at,
      label: landmark.label,
      kind: landmark.kind,
      doorNode: landmark.nodeId ?? `n_${floor === 0 ? 'g' : 'f'}_door_${landmark.id}`,
    };
    if (landmark.synonyms !== undefined) room.synonyms = landmark.synonyms;
    return room;
  });
}

function toPlan(raw: typeof groundJson, id: FloorId): FloorPlan {
  return {
    meta: FLOORS[id],
    rooms: [...(raw.rooms as RawRoom[]).map(toRoom), ...landmarkRooms(id)],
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
export const DOORS: Record<string, Point> = {
  ...Object.fromEntries(
    [...(groundJson.rooms as RawRoom[]), ...(firstJson.rooms as RawRoom[])]
      .filter((r) => r.door !== null)
      .map((r) => [r.id, asPoint(r.door as number[])]),
  ),
  // A landmark is reached at the spot itself; there is no doorway. Those
  // that borrow an existing node are left out, or the graph would build a
  // second node on top of the one they point at.
  ...Object.fromEntries(
    LANDMARKS.filter((l) => l.nodeId === undefined).map((l) => [l.id, l.at]),
  ),
};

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
export const DESTINATIONS: Room[] = ALL_ROOMS.filter(
  (r) => r.kind === 'department' || r.kind === 'facility' || r.kind === 'emergency',
);

/** Clinical departments only — excludes reception and other facilities. */
export const DEPARTMENT_ROOMS: Room[] = ALL_ROOMS.filter((r) => r.kind === 'department');

export const roomById = (id: string): Room | undefined =>
  ALL_ROOMS.find((room) => room.id === id);
