import type { FloorId, FloorSegment, Point, Room, Route } from '@/types';
import { BUILDING, roomById } from '@/data/layout';
import { NAV_GRAPH } from './graph';
import { nearestOf, shortestPath } from './pathfinding';
import { buildInstructions } from './instructions';

/**
 * The one entry point the UI uses. Everything below it — graph shape,
 * search, phrasing — can change without the screens noticing.
 */

function splitByFloor(path: string[]): FloorSegment[] {
  const segments: FloorSegment[] = [];
  let current: FloorSegment | null = null;

  for (const id of path) {
    const node = NAV_GRAPH.nodes[id];
    if (!node) continue;
    if (current === null || current.floor !== node.floor) {
      current = { floor: node.floor, points: [node.at], distance: 0 };
      segments.push(current);
      continue;
    }
    const previous = current.points.at(-1) as Point;
    current.distance += Math.hypot(node.at[0] - previous[0], node.at[1] - previous[1]);
    current.points.push(node.at);
  }
  return segments;
}

/** Where a visitor starts when they walk up to the kiosk. */
export const START_NODE = BUILDING.entranceNode;

export interface StartOption {
  nodeId: string;
  label: string;
  floor: FloorId;
  kind: 'entrance' | 'room' | 'stair';
}

/**
 * Places a visitor can plausibly say they are standing.
 *
 * Corridor junctions are left out deliberately: "I am at spine node 3" means
 * nothing to anyone. Everything offered here is a thing with a name on it.
 */
export function startOptions(): StartOption[] {
  const options: StartOption[] = [];
  for (const node of Object.values(NAV_GRAPH.nodes)) {
    if (node.kind === 'entrance') {
      options.push({ nodeId: node.id, label: 'Main Entrance', floor: node.floor, kind: 'entrance' });
    } else if (node.kind === 'door' && node.roomId !== undefined) {
      const room = roomById(node.roomId);
      if (room) {
        options.push({ nodeId: node.id, label: room.label, floor: room.floor, kind: 'room' });
      }
    } else if (node.kind === 'stair') {
      options.push({
        nodeId: node.id,
        label: `Staircase, ${BUILDING.floors[node.floor].meta.name}`,
        floor: node.floor,
        kind: 'stair',
      });
    }
  }
  return options.sort((a, b) => a.floor - b.floor || a.label.localeCompare(b.label));
}

export const startLabel = (nodeId: string | null): string =>
  nodeId === null
    ? 'Main Entrance'
    : (startOptions().find((o) => o.nodeId === nodeId)?.label ?? 'Main Entrance');

export function findRoute(destinationRoomId: string, from: string = START_NODE): Route | null {
  const destination = roomById(destinationRoomId);
  if (!destination) return null;

  const path = shortestPath(NAV_GRAPH, from, destination.doorNode);
  if (!path) return null;

  const segments = splitByFloor(path.nodes);
  return {
    nodes: path.nodes,
    segments,
    instructions: buildInstructions(NAV_GRAPH, path.nodes, destination.label),
    distance: path.distance,
    destination,
    crossFloor: segments.length > 1,
  };
}

/**
 * Nearest way out, not a fixed one. The model has a single open south side,
 * so today this resolves to the main entrance; it will pick correctly if
 * further exits are added to the CAD.
 */
export function findNearestExit(from: string = START_NODE): Route | null {
  const exits = Object.values(NAV_GRAPH.nodes).filter(
    (node) => node.kind === 'entrance' || node.kind === 'exit',
  );
  if (exits.length === 0) return null;

  const path = nearestOf(NAV_GRAPH, from, exits.map((e) => e.id));
  if (!path) return null;

  const exitNode = NAV_GRAPH.nodes[path.nodes.at(-1) as string]!;
  const destination: Room = {
    id: exitNode.id,
    floor: exitNode.floor,
    polygon: [],
    centroid: exitNode.at,
    label: 'the nearest exit',
    kind: 'emergency',
    doorNode: exitNode.id,
  };
  const segments = splitByFloor(path.nodes);
  return {
    nodes: path.nodes,
    segments,
    instructions: buildInstructions(NAV_GRAPH, path.nodes, 'The exit'),
    distance: path.distance,
    destination,
    crossFloor: segments.length > 1,
  };
}

export const floorName = (floor: FloorId) => BUILDING.floors[floor].meta.name;
