import { useEffect, useRef } from 'react';
import type { FloorId, Route } from '@/types';
import { createBuildingScene } from './three/scene';
import type { BuildingScene } from './three/scene';

/**
 * React's only job here is mounting and tearing down. The scene is built
 * once; prop changes are pushed into it imperatively, so changing floors or
 * routes never rebuilds the geometry.
 */
export function Building3D({
  floor,
  route,
  highlightRoomId,
  onSelectRoom,
}: {
  floor: FloorId;
  route?: Route | null;
  highlightRoomId?: string | null;
  onSelectRoom?: (roomId: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BuildingScene | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return;
    const scene = createBuildingScene();
    sceneRef.current = scene;
    scene.mount(host);
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => sceneRef.current?.setFloor(floor), [floor]);
  useEffect(() => sceneRef.current?.setRoute(route ?? null), [route]);
  useEffect(() => sceneRef.current?.setHighlight(highlightRoomId ?? null), [highlightRoomId]);
  useEffect(() => {
    sceneRef.current?.onRoomTap(onSelectRoom ?? null);
  }, [onSelectRoom]);

  return (
    <div
      ref={hostRef}
      className="relative h-full w-full overflow-hidden rounded-card"
      aria-label="Three-dimensional view of the hospital"
      role="img"
    />
  );
}
