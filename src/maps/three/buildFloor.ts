import * as THREE from 'three';
import type { FloorId } from '@/types';
import { BUILDING, STAIRS } from '@/data/layout';
import groundJson from '@/data/layout/ground.json';
import firstJson from '@/data/layout/first.json';
import { COLOURS, KIND_COLOUR } from './palette';
import { layFlat, shapeOf } from './coords';

interface Plate {
  axis: string;
  from: number[];
  to: number[];
  thickness: number;
  zMin: number;
  zMax: number;
}

const RAW: Record<FloorId, { plates: Plate[]; slab: { z: number; thickness: number } }> = {
  0: groundJson as unknown as { plates: Plate[]; slab: { z: number; thickness: number } },
  1: firstJson as unknown as { plates: Plate[]; slab: { z: number; thickness: number } },
};

/** Materials are shared across meshes so a floor can be faded in one place. */
export interface FloorGroup {
  group: THREE.Group;
  materials: THREE.Material[];
  roomMeshes: Map<string, THREE.Mesh>;
}

/**
 * One storey of the building, extruded from the extracted plan.
 *
 * Walls are modelled as the plates they actually are — paired faces with a
 * real 3 mm thickness and the height they stand at in the CAD — so the
 * result is the miniature hospital rather than a diagram pretending to be one.
 */
export function buildFloor(floor: FloorId): FloorGroup {
  const plan = BUILDING.floors[floor];
  const raw = RAW[floor];
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const roomMeshes = new Map<string, THREE.Mesh>();

  const track = <T extends THREE.Material>(material: T): T => {
    materials.push(material);
    return material;
  };

  const { minX, minY, maxX, maxY } = plan.bounds;
  const slabZ = raw.slab.z;

  // Floor slab.
  const slabMaterial = track(
    new THREE.MeshLambertMaterial({ color: COLOURS.slab, transparent: true }),
  );
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, raw.slab.thickness, maxY - minY),
    slabMaterial,
  );
  slab.position.set(
    (minX + maxX) / 2,
    slabZ - raw.slab.thickness / 2,
    -(minY + maxY) / 2,
  );
  group.add(slab);

  // Room floor plates: this is the "map" part, read from above.
  for (const room of plan.rooms) {
    const material = track(
      new THREE.MeshLambertMaterial({
        color: KIND_COLOUR[room.kind] ?? COLOURS.corridor,
        transparent: true,
        side: THREE.DoubleSide,
      }),
    );
    const geometry = layFlat(new THREE.ShapeGeometry(shapeOf(room.polygon)), slabZ + 0.35);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData['roomId'] = room.id;
    roomMeshes.set(room.id, mesh);
    group.add(mesh);
  }

  // Walls.
  const wallMaterial = track(
    new THREE.MeshLambertMaterial({
      color: COLOURS.wall,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const edgeMaterial = track(
    new THREE.LineBasicMaterial({ color: COLOURS.wallEdge, transparent: true }),
  );

  for (const plate of raw.plates) {
    const height = plate.zMax - plate.zMin;
    if (height < 1) continue;
    const alongX = plate.axis === 'y'; // pinned in y, so the run is along x
    const length = alongX
      ? Math.abs(plate.to[0]! - plate.from[0]!)
      : Math.abs(plate.to[1]! - plate.from[1]!);
    if (length < 1) continue;

    const geometry = new THREE.BoxGeometry(
      alongX ? length : plate.thickness,
      height,
      alongX ? plate.thickness : length,
    );
    const mesh = new THREE.Mesh(geometry, wallMaterial);
    mesh.position.set(
      (plate.from[0]! + plate.to[0]!) / 2,
      plate.zMin + height / 2,
      -(plate.from[1]! + plate.to[1]!) / 2,
    );
    group.add(mesh);

    // Outlined edges keep the plates legible once several overlap at a corner.
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeMaterial);
    edges.position.copy(mesh.position);
    group.add(edges);
  }

  // Staircase, rebuilt step by step from the tread count and rise.
  const stairMaterial = track(
    new THREE.MeshLambertMaterial({ color: COLOURS.stair, transparent: true }),
  );
  for (const stair of STAIRS[floor]) {
    const { minX: sx0, minY: sy0, maxX: sx1, maxY: sy1 } = stair.footprint;
    const alongX = sx1 - sx0 > sy1 - sy0;
    const run = (alongX ? sx1 - sx0 : sy1 - sy0) / stair.treads;
    const rise = (stair.toZ - stair.fromZ) / stair.treads;
    for (let i = 0; i < stair.treads; i++) {
      const height = rise * (i + 1);
      const geometry = new THREE.BoxGeometry(
        alongX ? run : sx1 - sx0,
        height,
        alongX ? sy1 - sy0 : run,
      );
      const step = new THREE.Mesh(geometry, stairMaterial);
      step.position.set(
        alongX ? sx0 + run * (i + 0.5) : (sx0 + sx1) / 2,
        stair.fromZ + height / 2,
        alongX ? -(sy0 + sy1) / 2 : -(sy0 + run * (i + 0.5)),
      );
      group.add(step);
    }
  }

  return { group, materials, roomMeshes };
}
