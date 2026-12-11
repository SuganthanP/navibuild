import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { FloorId, Route } from '@/types';
import { BUILDING } from '@/data/layout';
import { FLOORS } from '@/config';
import { COLOURS } from './palette';
import { buildFloor } from './buildFloor';
import { buildRoute } from './buildRoute';
import type { FloorGroup } from './buildFloor';
import type { RouteObjects } from './buildRoute';

/**
 * The 3D building. Framework-free on purpose: three.js owns its own render
 * loop and mutable object graph, and wrapping that in React state would mean
 * rebuilding the scene on every re-render. React mounts this once and then
 * talks to it through `setFloor`, `setRoute` and `setProgress`.
 */
export interface BuildingScene {
  mount: (host: HTMLElement) => void;
  dispose: () => void;
  setFloor: (floor: FloorId) => void;
  setRoute: (route: Route | null) => void;
  setHighlight: (roomId: string | null) => void;
  resetView: () => void;
  onRoomTap: (handler: ((roomId: string) => void) | null) => void;
}

const FADED = 0.1;

export function createBuildingScene(): BuildingScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOURS.background);

  const camera = new THREE.PerspectiveCamera(42, 1, 10, 4000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.inset = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';

  let controls: OrbitControls | null = null;
  let host: HTMLElement | null = null;
  let frame = 0;
  let roomTapHandler: ((roomId: string) => void) | null = null;

  // Lighting: flat architectural light, no shadows. Shadow maps on a tablet
  // cost more than they add when every surface is pale.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d8e6, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(380, 620, 420);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6);
  fill.position.set(-420, 320, -260);
  scene.add(fill);

  const floors: Record<FloorId, FloorGroup> = { 0: buildFloor(0), 1: buildFloor(1) };
  const labels: Record<FloorId, CSS2DObject[]> = { 0: [], 1: [] };

  for (const id of [0, 1] as FloorId[]) {
    scene.add(floors[id].group);
    for (const room of BUILDING.floors[id].rooms) {
      if (room.kind === 'corridor') continue;
      const element = document.createElement('div');
      element.textContent = room.shortLabel ?? room.label;
      element.className =
        'pointer-events-none select-none rounded-full bg-white/85 px-3 py-1 text-[13px] font-bold text-navy-900 shadow-sm ring-1 ring-navy-100';
      const label = new CSS2DObject(element);
      label.position.set(room.centroid[0], FLOORS[id].slabZ + 26, -room.centroid[1]);
      floors[id].group.add(label);
      labels[id].push(label);
    }
  }

  const bounds = BUILDING.floors[0].bounds;
  const centre = new THREE.Vector3(
    (bounds.minX + bounds.maxX) / 2,
    60,
    -(bounds.minY + bounds.maxY) / 2,
  );

  let routeObjects: RouteObjects | null = null;
  let activeFloor: FloorId = 0;
  let highlight: string | null = null;

  /**
   * Framed so the 450 × 250 mm footprint fills the panel with a little air.
   * Pulled back further the building reads as a model on a table; closer and
   * the far rooms fall outside the frustum.
   */
  const DEFAULT_CAMERA = new THREE.Vector3(centre.x + 40, 300, centre.z + 380);

  function applyFloorVisibility() {
    for (const id of [0, 1] as FloorId[]) {
      const focused = id === activeFloor;
      for (const material of floors[id].materials) {
        material.transparent = true;
        material.opacity = focused ? 1 : FADED;
        material.depthWrite = focused;
      }
      for (const label of labels[id]) label.visible = focused;
    }
    applyHighlight();
  }

  function applyHighlight() {
    for (const id of [0, 1] as FloorId[]) {
      for (const [roomId, mesh] of floors[id].roomMeshes) {
        const material = mesh.material as THREE.MeshLambertMaterial;
        if (roomId === highlight) {
          material.color.setHex(COLOURS.departmentActive);
        } else {
          const room = BUILDING.floors[id].rooms.find((r) => r.id === roomId);
          material.color.setHex(
            room === undefined ? COLOURS.corridor : (KIND(room.kind) ?? COLOURS.corridor),
          );
        }
      }
    }
  }

  const KIND = (kind: string): number | undefined =>
    ({
      department: COLOURS.department,
      corridor: COLOURS.corridor,
      vertical: COLOURS.vertical,
      facility: COLOURS.facility,
      waiting: COLOURS.waiting,
      emergency: COLOURS.emergency,
      entrance: COLOURS.entrance,
    })[kind];

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function handleTap(event: PointerEvent) {
    if (roomTapHandler === null || host === null) return;
    const rect = host.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const targets = [...floors[activeFloor].roomMeshes.values()];
    const hit = raycaster.intersectObjects(targets, false)[0];
    const roomId = hit?.object.userData['roomId'];
    if (typeof roomId === 'string') roomTapHandler(roomId);
  }

  function resize() {
    if (host === null) return;
    const { clientWidth, clientHeight } = host;
    if (clientWidth === 0 || clientHeight === 0) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight);
    labelRenderer.setSize(clientWidth, clientHeight);
  }

  let observer: ResizeObserver | null = null;
  const clock = new THREE.Clock();

  function animate() {
    frame = requestAnimationFrame(animate);
    const time = clock.getElapsedTime();

    if (routeObjects !== null && routeObjects.curve.curves.length > 0) {
      // One lap every six seconds, which reads as walking pace at this size.
      const t = (time / 6) % 1;
      routeObjects.walker.position.copy(routeObjects.curve.getPoint(t));
      const pulse = 1 + Math.sin(time * 3) * 0.18;
      routeObjects.destination.scale.setScalar(pulse);
    }

    controls?.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  return {
    mount(element) {
      host = element;
      element.appendChild(renderer.domElement);
      element.appendChild(labelRenderer.domElement);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = 'none';

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.09;
      controls.rotateSpeed = 0.7;
      controls.minDistance = 200;
      controls.maxDistance = 1400;
      // Never let the camera drop below the slab: looking at a building from
      // underneath is disorienting and there is nothing down there.
      controls.maxPolarAngle = Math.PI / 2.12;
      controls.target.copy(centre);
      camera.position.copy(DEFAULT_CAMERA);
      controls.update();

      element.addEventListener('pointerdown', handleTap);
      observer = new ResizeObserver(resize);
      observer.observe(element);
      resize();
      applyFloorVisibility();
      animate();
    },

    dispose() {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      host?.removeEventListener('pointerdown', handleTap);
      controls?.dispose();
      renderer.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          object.geometry.dispose();
        }
      });
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
      host = null;
    },

    setFloor(floor) {
      activeFloor = floor;
      applyFloorVisibility();
    },

    setRoute(route) {
      if (routeObjects !== null) {
        scene.remove(routeObjects.group);
        routeObjects.group.traverse((object) => {
          if (object instanceof THREE.Mesh) object.geometry.dispose();
        });
        for (const material of routeObjects.materials) material.dispose();
        routeObjects = null;
      }
      if (route === null) return;
      routeObjects = buildRoute(route);
      scene.add(routeObjects.group);
    },

    setHighlight(roomId) {
      highlight = roomId;
      applyHighlight();
    },

    resetView() {
      camera.position.copy(DEFAULT_CAMERA);
      controls?.target.copy(centre);
      controls?.update();
    },

    onRoomTap(handler) {
      roomTapHandler = handler;
    },
  };
}
