import * as THREE from 'three';
import type { FloorId, Route } from '@/types';
import { FLOORS } from '@/config';
import { STAIRS } from '@/data/layout';
import { COLOURS } from './palette';

/** How far the route floats above each slab, in model mm. */
const HOVER = 5;

export interface RouteObjects {
  group: THREE.Group;
  /** Curve the walking marker travels along, spanning every floor. */
  curve: THREE.CurvePath<THREE.Vector3>;
  walker: THREE.Mesh;
  destination: THREE.Mesh;
  materials: THREE.Material[];
}

/**
 * The route as a solid tube climbing through the building.
 *
 * In plan a floor change is a note in the margin; in 3D it can be shown for
 * what it is, so the tube runs up the flight of stairs rather than vanishing
 * on one storey and reappearing on the next.
 */
export function buildRoute(route: Route): RouteObjects {
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const curve = new THREE.CurvePath<THREE.Vector3>();

  const heightOf = (floor: FloorId) => FLOORS[floor].slabZ + HOVER;

  /** Points per floor, in scene space. */
  const legs = route.segments.map((segment) =>
    segment.points.map(
      ([x, y]) => new THREE.Vector3(x, heightOf(segment.floor), -y),
    ),
  );

  for (let i = 0; i < legs.length; i++) {
    const points = legs[i]!;
    for (let j = 1; j < points.length; j++) {
      curve.add(new THREE.LineCurve3(points[j - 1]!, points[j]!));
    }

    // Bridge to the next floor along the flight itself.
    const next = legs[i + 1];
    if (next) {
      const from = points.at(-1)!;
      const to = next[0]!;
      const stair = STAIRS[route.segments[i]!.floor][0];
      if (stair) {
        const mid = new THREE.Vector3(
          (from.x + to.x) / 2,
          (from.y + to.y) / 2,
          (from.z + to.z) / 2,
        );
        curve.add(new THREE.QuadraticBezierCurve3(from, mid, to));
      } else {
        curve.add(new THREE.LineCurve3(from, to));
      }
    }
  }

  if (curve.curves.length === 0) {
    return {
      group,
      curve,
      walker: new THREE.Mesh(),
      destination: new THREE.Mesh(),
      materials,
    };
  }

  const tubeMaterial = new THREE.MeshLambertMaterial({
    color: COLOURS.route,
    transparent: false,
    // Drawn after the walls so it is never hidden by a pane the visitor is
    // looking through; the route is the one thing that must always read.
    depthTest: true,
  });
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.routeGlow,
    transparent: true,
    opacity: 0.3,
  });
  materials.push(tubeMaterial, glowMaterial);

  const divisions = Math.max(48, curve.curves.length * 16);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, divisions, 3.4, 12, false), tubeMaterial));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, divisions, 6.4, 12, false), glowMaterial));

  // Start marker.
  const startMaterial = new THREE.MeshLambertMaterial({ color: COLOURS.marker });
  materials.push(startMaterial);
  const start = new THREE.Mesh(new THREE.SphereGeometry(6.5, 20, 16), startMaterial);
  start.position.copy(curve.getPoint(0));
  group.add(start);

  // Destination marker, pulsed by the animation loop.
  const destinationMaterial = new THREE.MeshLambertMaterial({
    color: COLOURS.destination,
    transparent: true,
  });
  materials.push(destinationMaterial);
  const destination = new THREE.Mesh(new THREE.SphereGeometry(7.5, 20, 16), destinationMaterial);
  destination.position.copy(curve.getPoint(1));
  group.add(destination);

  const haloMaterial = new THREE.MeshBasicMaterial({
    color: COLOURS.route,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  materials.push(haloMaterial);
  const halo = new THREE.Mesh(new THREE.RingGeometry(10, 16, 40), haloMaterial);
  halo.rotation.x = -Math.PI / 2;
  halo.position.copy(destination.position).setY(heightOf(route.destination.floor) - HOVER + 0.6);
  group.add(halo);

  // The walking marker that travels the route.
  const walkerMaterial = new THREE.MeshLambertMaterial({ color: COLOURS.marker });
  materials.push(walkerMaterial);
  const walker = new THREE.Mesh(new THREE.SphereGeometry(5.4, 18, 14), walkerMaterial);
  group.add(walker);

  return { group, curve, walker, destination, materials };
}
