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
  // Phones report 3x and render four times the pixels of 1.5x for no visible
  // gain on flat-shaded white walls; the frame rate costs plenty.
  const maxPixelRatio = window.innerWidth < 640 ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));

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

  interface Label {
    object: CSS2DObject;
    element: HTMLDivElement;
    kind: string;
  }
  const labels: Record<FloorId, Label[]> = { 0: [], 1: [] };

  for (const id of [0, 1] as FloorId[]) {
    scene.add(floors[id].group);
    for (const room of BUILDING.floors[id].rooms) {
      if (room.kind === 'corridor') continue;
      const element = document.createElement('div');
      element.textContent = room.shortLabel ?? room.label;
      const object = new CSS2DObject(element);
      object.position.set(room.centroid[0], FLOORS[id].slabZ + 26, -room.centroid[1]);
      floors[id].group.add(object);
      labels[id].push({ object, element, kind: room.kind });
    }
  }

  /**
   * Whether the panel is too small for a full set of labels.
   *
   * Measured from the canvas, not the window: a landscape phone is 844 px
   * wide — comfortably past any small-screen breakpoint — while giving the
   * map a 470 x 174 box in which eight pills plus the facilities piled on
   * top of each other.
   */
  let compact = false;

  /** Departments always earn a label; the rest only when there is room. */
  function applyLabels() {
    for (const id of [0, 1] as FloorId[]) {
      const focused = id === activeFloor;
      for (const label of labels[id]) {
        label.object.visible = focused && (!compact || label.kind === 'department');
        label.element.className = compact
          ? 'pointer-events-none select-none rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-navy-900 shadow-sm ring-1 ring-navy-100'
          : 'pointer-events-none select-none rounded-full bg-white/85 px-3 py-1 text-[13px] font-bold text-navy-900 shadow-sm ring-1 ring-navy-100';
      }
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
   * Viewing direction. The distance along it is worked out from the panel's
   * shape rather than fixed: a single hard-coded position framed the building
   * nicely on a wide kiosk panel and cut its ends off on a phone, where the
   * canvas is narrow and the horizontal field of view much tighter.
   */
  const VIEW_DIRECTION = new THREE.Vector3(40, 300, 380).normalize();

  /** Radius of a sphere enclosing the whole building, in model mm. */
  const BUILDING_RADIUS = Math.hypot(
    (bounds.maxX - bounds.minX) / 2,
    (bounds.maxY - bounds.minY) / 2,
    110,
  );

  /** Place the camera so the building fits whatever shape the panel is. */
  function frameCamera() {
    const vFov = (camera.fov * Math.PI) / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const distance =
      (BUILDING_RADIUS / Math.sin(Math.min(vFov, hFov) / 2)) * 0.78;
    camera.position.copy(centre).addScaledVector(VIEW_DIRECTION, distance);
    controls?.target.copy(centre);
    controls?.update();
  }

  function applyFloorVisibility() {
    for (const id of [0, 1] as FloorId[]) {
      const focused = id === activeFloor;
      for (const material of floors[id].materials) {
        material.transparent = true;
        material.opacity = focused ? 1 : FADED;
        material.depthWrite = focused;
      }
    }
    applyLabels();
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
    compact = clientWidth < 520 || clientHeight < 300;
    applyLabels();
    frameCamera();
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
      // Taken out of flow deliberately. setSize writes a CSS width onto the
      // canvas, and in a grid track that sizes to its content the canvas then
      // widens the track, which fires the ResizeObserver, which sizes the
      // canvas wider still. Absolute positioning breaks that loop: the canvas
      // can only ever follow its host's size, never drive it.
      renderer.domElement.style.position = 'absolute';
      renderer.domElement.style.inset = '0';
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
      frameCamera();
    },

    onRoomTap(handler) {
      roomTapHandler = handler;
    },
  };
}
