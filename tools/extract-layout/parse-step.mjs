/**
 * Minimal ISO-10303-21 (STEP) reader, scoped to what a floor plan needs:
 * the planar faces of the solid and their boundary loops.
 *
 * Deliberately dependency-free. A full CAD kernel would pull hundreds of
 * megabytes to answer one question — where are the walls — that the file
 * already states in plain text.
 */

import { readFileSync } from 'node:fs';

const ENTITY = /#(\d+)\s*=\s*([A-Z_0-9]+)\s*\(([\s\S]*?)\);/g;
const REF = /#(\d+)/g;
const NUMBER = /-?\d+\.?\d*(?:E[+-]?\d+)?/g;

/** @typedef {{ type: string, args: string }} Entity */

export function readEntities(path) {
  const text = readFileSync(path, 'latin1');
  const data = text.slice(text.indexOf('DATA;'));
  /** @type {Map<number, Entity>} */
  const entities = new Map();
  for (const match of data.matchAll(ENTITY)) {
    entities.set(Number(match[1]), { type: match[2], args: match[3] });
  }
  return entities;
}

const refs = (args) => [...args.matchAll(REF)].map((m) => Number(m[1]));
const nums = (args) => [...args.matchAll(NUMBER)].map(Number);

/** First referenced entity of a given type, or undefined. */
function refOfType(entities, args, type) {
  for (const id of refs(args)) {
    if (entities.get(id)?.type === type) return id;
  }
  return undefined;
}

function triple(entities, id) {
  const entity = entities.get(id);
  if (!entity) return null;
  const values = nums(entity.args.slice(entity.args.indexOf('(')));
  return values.length >= 3 ? [values[0], values[1], values[2]] : null;
}

/**
 * AXIS2_PLACEMENT_3D lists its axis (normal) before its reference direction,
 * so the first DIRECTION reference is the one we want. When the axis is
 * omitted the placement is implicitly +z, which is never a wall.
 */
function placementNormal(entities, placementId) {
  const placement = entities.get(placementId);
  if (!placement) return null;
  for (const id of refs(placement.args)) {
    if (entities.get(id)?.type === 'DIRECTION') return triple(entities, id);
  }
  return null;
}

/** Both vertices of an EDGE_CURVE, in its own direction. */
function edgeEndpoints(entities, edgeId) {
  const edge = entities.get(edgeId);
  if (!edge) return null;
  const vertices = refs(edge.args).filter(
    (id) => entities.get(id)?.type === 'VERTEX_POINT',
  );
  if (vertices.length < 2) return null;
  const points = vertices.slice(0, 2).map((id) => {
    const pointId = refOfType(entities, entities.get(id).args, 'CARTESIAN_POINT');
    return pointId === undefined ? null : triple(entities, pointId);
  });
  return points[0] && points[1] ? points : null;
}

/**
 * Ordered boundary vertices of an EDGE_LOOP. ORIENTED_EDGE carries a .T./.F.
 * flag saying whether the underlying curve runs with or against the loop, so
 * a reversed edge contributes its endpoints the other way round.
 */
function loopVertices(entities, loopId) {
  const loop = entities.get(loopId);
  if (!loop) return [];
  /** @type {number[][]} */
  const out = [];
  for (const orientedId of refs(loop.args)) {
    const oriented = entities.get(orientedId);
    if (oriented?.type !== 'ORIENTED_EDGE') continue;
    const edgeId = refOfType(entities, oriented.args, 'EDGE_CURVE');
    if (edgeId === undefined) continue;
    const ends = edgeEndpoints(entities, edgeId);
    if (!ends) continue;
    const forward = !/\.F\.\s*\)?\s*$/.test(oriented.args.trim());
    out.push(forward ? ends[0] : ends[1]);
  }
  return out;
}

/**
 * Every planar face of the model, with its outer boundary in 3D.
 * Curved surfaces are skipped: the building is plate-built, and the only
 * cylinders in this model are fillets and the stair nosings.
 *
 * @returns {{ normal: number[], loop: number[][], solid: string }[]}
 */
export function planarFaces(entities) {
  /** @type {Map<number, string>} Face id → owning solid name. */
  const owner = new Map();
  for (const [id, entity] of entities) {
    if (entity.type !== 'MANIFOLD_SOLID_BREP') continue;
    const name = /^\s*'([^']*)'/.exec(entity.args)?.[1] ?? `#${id}`;
    const shellId = refOfType(entities, entity.args, 'CLOSED_SHELL');
    if (shellId === undefined) continue;
    for (const faceId of refs(entities.get(shellId).args)) {
      if (entities.get(faceId)?.type === 'ADVANCED_FACE') owner.set(faceId, name);
    }
  }

  const faces = [];
  for (const [id, entity] of entities) {
    if (entity.type !== 'ADVANCED_FACE') continue;
    const planeId = refOfType(entities, entity.args, 'PLANE');
    if (planeId === undefined) continue;

    const placementId = refOfType(entities, entities.get(planeId).args, 'AXIS2_PLACEMENT_3D');
    if (placementId === undefined) continue;
    const normal = placementNormal(entities, placementId);
    if (!normal) continue;

    const boundId = refs(entity.args).find((b) => {
      const type = entities.get(b)?.type;
      return type === 'FACE_OUTER_BOUND' || type === 'FACE_BOUND';
    });
    if (boundId === undefined) continue;
    const loopId = refOfType(entities, entities.get(boundId).args, 'EDGE_LOOP');
    if (loopId === undefined) continue;

    const loop = loopVertices(entities, loopId);
    if (loop.length < 3) continue;

    faces.push({ normal, loop, solid: owner.get(id) ?? 'unknown' });
  }
  return faces;
}
