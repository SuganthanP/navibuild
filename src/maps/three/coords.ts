import * as THREE from 'three';
import type { Point } from '@/types';

/**
 * Model space is the CAD's: +x east, +y north, +z up, in millimetres.
 * Three.js wants +y up, so north becomes -z. Every conversion goes through
 * here rather than being open-coded, because a sign error in one place
 * produces a building that is subtly inside out.
 */
export const toScene = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

export const pointToScene = ([x, y]: Point, z: number) => toScene(x, y, z);

/** A model polygon as a flat Shape, ready to be laid down with rotateX(-90°). */
export function shapeOf(polygon: Point[]): THREE.Shape {
  const shape = new THREE.Shape();
  const first = polygon[0];
  if (!first) return shape;
  shape.moveTo(first[0], first[1]);
  for (const [x, y] of polygon.slice(1)) shape.lineTo(x, y);
  shape.closePath();
  return shape;
}

/** Lay a shape-derived geometry flat at a given model height. */
export function layFlat(geometry: THREE.BufferGeometry, z: number) {
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, z, 0);
  return geometry;
}
