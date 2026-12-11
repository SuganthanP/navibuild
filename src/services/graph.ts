import type { FloorId, GraphEdge, GraphNode, NavGraph, Point } from '@/types';
import { STAIR_COST } from '@/config';
import { BUILDING, DOORS, STAIRS, roomById } from '@/data/layout';

/**
 * Walking graph, synthesised from the extracted plan.
 *
 * The CAD models walls and nothing else — no corridors, no doors, no routes.
 * So the graph is generated: a spine runs along the concourse parallel to the
 * line of doors, every door drops onto it, and the staircase joins the two
 * floors. Generating it from the plan rather than hand-authoring node lists
 * means a change to the model propagates on the next extractor run.
 */

/** How far south of the door line the walking spine sits, in model mm. */
const SPINE_OFFSET = 20;

/** Keep the spine clear of the concourse's own walls. */
const WALL_CLEARANCE = 3;

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function concourseBounds(floor: FloorId) {
  const concourse = BUILDING.floors[floor].rooms.find((r) => r.kind === 'corridor');
  if (!concourse) throw new Error(`floor ${floor} has no circulation space`);
  const xs = concourse.polygon.map((p) => p[0]);
  const ys = concourse.polygon.map((p) => p[1]);
  return {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
  };
}

function buildFloor(floor: FloorId, nodes: Record<string, GraphNode>, edges: GraphEdge[]) {
  const plan = BUILDING.floors[floor];
  const prefix = floor === 0 ? 'g' : 'f';
  const area = concourseBounds(floor);

  const doorRooms = plan.rooms.filter((room) => DOORS[room.id] !== undefined);
  // The spine runs along the line of department doors. Landmarks standing out
  // in the concourse attach to it as stubs rather than defining where it sits.
  const departmentDoors = doorRooms.filter((room) => room.kind === 'department');
  const spineY =
    Math.min(...departmentDoors.map((room) => DOORS[room.id]![1])) - SPINE_OFFSET;

  /** Everything that needs to meet the spine, by x. */
  const attachments: { x: number; landmark?: string }[] = [];

  for (const room of doorRooms) {
    const door = DOORS[room.id]!;
    nodes[room.doorNode] = {
      id: room.doorNode,
      floor,
      at: door,
      kind: 'door',
      roomId: room.id,
      landmark: room.label,
    };
    // Only rooms name the junction they open onto. Landmarks can share a
    // spot with something that already has a better name — the exit stands
    // in the entrance — and naming the junction after them produces
    // instructions like "turn left at Main Exit" while standing in the
    // entrance. They still get a door node and a stub onto the spine.
    attachments.push(
      room.kind === 'department' ? { x: door[0], landmark: room.label } : { x: door[0] },
    );
  }

  // The ground floor is open to the south; that gap is the way in.
  if (floor === 0) {
    const at: Point = [0, area.minY + WALL_CLEARANCE];
    nodes['n_entrance'] = {
      id: 'n_entrance',
      floor,
      at,
      kind: 'entrance',
      landmark: 'the main entrance',
    };
    attachments.push({ x: 0, landmark: 'the main entrance' });
  }

  // One stair node per floor, at the end of the flight that floor meets.
  const stair = STAIRS[floor][0];
  if (stair) {
    const at = floor === 0 ? stair.bottom : stair.top;
    const id = `n_${prefix}_stair`;
    nodes[id] = { id, floor, at, kind: 'stair', landmark: 'the staircase' };
    attachments.push({
      x: Math.min(Math.max(at[0], area.minX + WALL_CLEARANCE), area.maxX - WALL_CLEARANCE),
      landmark: 'the staircase',
    });
  }

  // Collapse attachments that land on the same spot, then chain them.
  const spineXs = [...new Set(attachments.map((a) => Math.round(a.x * 10) / 10))].sort(
    (a, b) => a - b,
  );
  const spineIds: string[] = [];
  spineXs.forEach((x, index) => {
    const id = `n_${prefix}_s${String(index).padStart(2, '0')}`;
    const landmark = attachments.find((a) => Math.round(a.x * 10) / 10 === x)?.landmark;
    const node: GraphNode = { id, floor, at: [x, spineY], kind: 'junction' };
    if (landmark !== undefined) node.landmark = landmark;
    nodes[id] = node;
    spineIds.push(id);
  });

  const link = (from: string, to: string, transition?: 'stair') => {
    const weight =
      transition === 'stair'
        ? STAIR_COST
        : distance(nodes[from]!.at, nodes[to]!.at);
    edges.push(transition ? { from, to, weight, transition } : { from, to, weight });
  };

  for (let i = 1; i < spineIds.length; i++) link(spineIds[i - 1]!, spineIds[i]!);

  const spineAt = (x: number) => {
    const key = Math.round(x * 10) / 10;
    const index = spineXs.indexOf(key);
    return index === -1 ? undefined : spineIds[index];
  };

  for (const room of doorRooms) {
    const spine = spineAt(DOORS[room.id]![0]);
    if (spine) link(spine, room.doorNode);
  }
  if (floor === 0) {
    const spine = spineAt(0);
    if (spine) link(spine, 'n_entrance');
  }
  if (stair) {
    const at = floor === 0 ? stair.bottom : stair.top;
    const clamped = Math.min(Math.max(at[0], area.minX + WALL_CLEARANCE), area.maxX - WALL_CLEARANCE);
    const spine = spineAt(clamped);
    if (spine) link(spine, `n_${prefix}_stair`);
  }
}

function build(): NavGraph {
  /** @type {Record<string, GraphNode>} */
  const nodes: Record<string, GraphNode> = {};
  const edges: GraphEdge[] = [];

  buildFloor(0, nodes, edges);
  buildFloor(1, nodes, edges);

  // The flight itself: one edge joining the two floors.
  if (nodes['n_g_stair'] && nodes['n_f_stair']) {
    edges.push({
      from: 'n_g_stair',
      to: 'n_f_stair',
      weight: STAIR_COST,
      transition: 'stair',
    });
  }

  const adjacency: Record<string, GraphEdge[]> = {};
  for (const id of Object.keys(nodes)) adjacency[id] = [];
  for (const edge of edges) {
    adjacency[edge.from]!.push(edge);
    // Every corridor is walkable both ways.
    adjacency[edge.to]!.push({ ...edge, from: edge.to, to: edge.from });
  }

  return { nodes, edges, adjacency };
}

export const NAV_GRAPH: NavGraph = build();

export function doorNodeOf(roomId: string): string | undefined {
  return roomById(roomId)?.doorNode;
}
