/**
 * NAVIBUILD layout extractor.
 *
 *   node tools/extract-layout/extract.mjs <path-to.step> [--out src/data/layout] [--plan plan.svg]
 *
 * Reads the hospital CAD and writes one JSON file per floor plus, optionally,
 * a numbered plan to label rooms against. Re-run it whenever the model
 * changes; nothing downstream reads the STEP file at runtime.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { planarFaces, readEntities } from './parse-step.mjs';
import { mergePlates, section } from './section.mjs';
import { findRooms } from './rooms.mjs';
import { findSigns, findStairs } from './features.mjs';
import { renderPlan } from './plan-svg.mjs';

const STOREY = 83;

const FLOORS = [
  { id: 0, key: 'ground', name: 'Ground Floor', slabZ: 0, sectionZ: 40, prefix: 'g' },
  { id: 1, key: 'first', name: 'First Floor', slabZ: STOREY, sectionZ: 125, prefix: 'f' },
];

/**
 * Both floors are clipped to the same plan limits. The ground floor is open
 * to the south — there is no wall across the entrance — so the footprint edge
 * stands in for the building line and the gap becomes the main entrance.
 */
const FOOTPRINT = { minX: -225, minY: -125, maxX: 225, maxY: 125 };

/** A region narrower than this is the cavity between two faces of one plate. */
const MIN_ROOM_DIMENSION = 8;

const bbox = (polygon) => {
  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

const overlaps = (a, b) =>
  a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;

function classify(rooms, stairs) {
  const largest = rooms[0];
  return rooms.map((room, index) => {
    const box = bbox(room.polygon);
    const onStair = stairs.some((s) => overlaps(box, s.footprint));
    let kind = 'department';
    if (room === largest) kind = 'corridor';
    else if (onStair) kind = 'vertical';
    return { ...room, index, box, kind };
  });
}

/**
 * The CAD models no door openings, so a doorway has to be inferred. Each
 * enclosed bay carries one signage plate on its south wall, and a sign marks
 * an entrance — so the sign's centre, projected onto the wall, is the door.
 */
function inferDoors(rooms, signs) {
  return rooms.map((room) => {
    if (room.kind !== 'department') return { ...room, door: null };
    const sign = signs.find(
      (s) => s.facing === 'y' && s.at[0] > room.box.minX && s.at[0] < room.box.maxX,
    );
    if (!sign) return { ...room, door: null };
    return { ...room, door: [sign.at[0], room.box.minY], doorSign: sign.solid };
  });
}

function main() {
  const [, , stepPath, ...rest] = process.argv;
  if (!stepPath) {
    console.error('usage: extract.mjs <model.step> [--out DIR] [--plan FILE]');
    process.exit(1);
  }
  const outDir = resolve(rest[rest.indexOf('--out') + 1] ?? 'src/data/layout');
  const planPath = rest.includes('--plan') ? resolve(rest[rest.indexOf('--plan') + 1]) : null;

  const entities = readEntities(resolve(stepPath));
  const faces = planarFaces(entities);
  const stairs = findStairs(faces);
  console.log(`parsed ${entities.size} entities, ${faces.length} planar faces`);
  console.log(`found ${stairs.length} staircase(s)`);

  mkdirSync(outDir, { recursive: true });
  const plans = [];

  for (const floor of FLOORS) {
    const walls = section(faces, floor.sectionZ);
    const signs = findSigns(faces, { slabZ: floor.slabZ, storey: STOREY });
    const regions = findRooms(walls, FOOTPRINT).filter((room) => {
      const box = bbox(room.polygon);
      return (
        Math.min(box.maxX - box.minX, box.maxY - box.minY) >= MIN_ROOM_DIMENSION
      );
    });

    // Number the way the plan is read, not by size: north band west to east,
    // then circulation, then service voids. Labelling a drawing is much
    // easier when the numbers run in the order the eye travels.
    const ordered = inferDoors(classify(regions, stairs), signs).sort((a, b) => {
      const band = Math.round(b.centroid[1] / 50) - Math.round(a.centroid[1] / 50);
      return band !== 0 ? band : a.centroid[0] - b.centroid[0];
    });

    const rooms = ordered.map((room, i) => ({
      id: `r_${floor.prefix}_${String(i + 1).padStart(2, '0')}`,
      floor: floor.id,
      polygon: room.polygon,
      centroid: room.centroid,
      area: room.area,
      /** Empty until the room is named. Nothing downstream guesses. */
      label: '',
      kind: room.kind,
      doorNode: `n_${floor.prefix}_door_${String(i + 1).padStart(2, '0')}`,
      door: room.door,
      doorSign: room.doorSign ?? null,
    }));

    const plan = {
      meta: { id: floor.id, name: floor.name, slabZ: floor.slabZ, sectionZ: floor.sectionZ },
      bounds: FOOTPRINT,
      rooms,
      walls: walls.map((w) => ({
        from: [Math.round(w.a[0] * 10) / 10, Math.round(w.a[1] * 10) / 10],
        to: [Math.round(w.b[0] * 10) / 10, Math.round(w.b[1] * 10) / 10],
      })),
      /** Plate centrelines with real thickness and height, for the 3D view. */
      plates: mergePlates(walls),
      slab: { z: floor.slabZ, thickness: 3 },
      signs,
      stairs: stairs.filter(
        (s) => s.fromZ < floor.slabZ + STOREY && s.toZ > floor.slabZ - 1,
      ),
      source: { file: stepPath.split(/[\\/]/).pop(), units: 'mm', scale: '1:1' },
    };

    writeFileSync(`${outDir}/${floor.key}.json`, `${JSON.stringify(plan, null, 2)}\n`);
    plans.push(plan);
    console.log(
      `${floor.name}: ${rooms.length} spaces ` +
        `(${rooms.filter((r) => r.kind === 'department').length} rooms, ` +
        `${signs.filter((s) => s.facing === 'y').length} signs), ` +
        `${walls.length} wall faces → ${mergePlates(walls).length} plates → ${floor.key}.json`,
    );
  }

  if (planPath) {
    mkdirSync(dirname(planPath), { recursive: true });
    writeFileSync(planPath, renderPlan(plans));
    console.log(`numbered plan → ${planPath}`);
  }
}

main();
