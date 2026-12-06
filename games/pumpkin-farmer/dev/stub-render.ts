// Lightweight test renderer used with ?render=stub.
// Implements the Renderer API without the production renderer's visual complexity.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { ROWS, rowZ, PLACES, ZONES } from "../src/sim/layout.js";

import type { State } from "../src/sim/types.js";
import type { Settings } from "../src/sim/settings.js";
import type { PortraitOpts } from "../src/render/folk/index.js";

import type {
  FxEvent,
  Hit,
  HitHandler,
  Renderer,
} from "../src/render/types.js";

type Vec3 = [number, number, number];
type Zone = (typeof ZONES)[number];
type GestureType = "tap" | "longpress";

interface StubRendererOptions {
  container: HTMLElement;
  phone: boolean;
  settings?: Settings;
}

interface BoxSpec {
  min: Vec3;
  max: Vec3;
  color: number;
}

interface GroundPoint {
  x: number;
  z: number;
}

interface Viewport {
  width: number;
  height: number;
  bottomInset: number;
  topInset: number;
}

interface CameraGlide {
  startedAt: number;
  duration: number;

  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;

  startZoom: number;
  endZoom: number;
}

interface PointerGesture {
  pointerId: number;

  startX: number;
  startY: number;
  startedAt: number;

  moved: boolean;
  held: boolean;

  timer: ReturnType<typeof setTimeout> | null;
}

interface Ripple {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  age: number;
}

// Constants

const TAU = Math.PI * 2;

const VIEW_HEIGHT = 52;
const CAMERA_DISTANCE = 100;

const TAP_DISTANCE = 10;
const TAP_DURATION = 300;
const LONG_PRESS_DURATION = 500;

const MAX_HIT_DISTANCE = 24;
const HIT_TIE_TOLERANCE = 0.5;

const RIPPLE_DURATION = 0.5;

const DAY_COLOR = 0xd3dcdb;
const NIGHT_COLOR = 0x1a2130;

const CAMERA_FRAMES = {
  patch: [-1.5, 5, 1.1],
  giant: [-15.2, 9.6, 1.8],
  stand: [-5, -7, 1.8],
  barn: [-14, -13.4, 1.5],
  lot: [-17.6, -4.6, 1.6],
  scale: [-15, 16.6, 1.7],
  hives: [-4.8, -16, 1.8],
  dock: [12.7, 5.6, 3],
  sign: [-5, -7.3, 3],
} as const;

const SPECIES_COLORS = {
  possum: [0xd9d6d0, 0x2d2c30, 0xe9a3a7],
  skunk: [0x2a2a30, 0xf3f0e8, 0x5a4148],
  raccoon: [0x8f8b86, 0x2f2b29, 0x2f2b29],
  beaver: [0x8a6248, 0x5d4030, 0xf1ede4],
  coyote: [0xc79a62, 0x8a6a48, 0x2d2a28],
  fox: [0xd9782d, 0xf1ede4, 0x2d2a28],
  owl: [0x8a6f55, 0xe5c66b, 0x3a302a],
  pelican: [0xefe7cf, 0xc2a37e, 0xc4553a],
} as const;

type Species = keyof typeof SPECIES_COLORS;

const CHARACTER_SPECIES = {
  gran: null,
  farmer: null,
  moss: "possum",
  hal: "coyote",
  mayor: "pelican",
  edna: "owl",
  sasha: "fox",
  vance: "beaver",
  dez: "raccoon",
  bea: "beaver",
  howie: "coyote",
  mavis: "possum",
  ladybug: "fox",
  vale: "fox",
  hoot: "owl",
  bigtom: "coyote",
  lindqvist: "skunk",
  possumMom: "possum",
  weighmaster: "beaver",
} satisfies Record<string, Species | null>;

const TERRAIN: BoxSpec[] = [
  {
    min: [-20, -1.3, -20],
    max: [8.5, 0, 20],
    color: 0x95a87f,
  },
  {
    min: [-20, -3, -20],
    max: [8.5, -1.3, 20],
    color: 0x7a5c43,
  },
  {
    min: [8.5, -1.6, -20],
    max: [11.5, -0.5, 20],
    color: 0xd8c8a1,
  },
  {
    min: [11.5, -3, -11],
    max: [20, -0.9, 20],
    color: 0x8cbdb6,
  },
  {
    min: [11.5, -3, -20],
    max: [20, 2.6, -11],
    color: 0xa29e95,
  },
  {
    min: [-20, 0, -5.2],
    max: [8.7, 0.03, -4],
    color: 0xcdb894,
  },
];

const LANDMARKS: Record<string, BoxSpec> = {
  barn: {
    min: [-17.6, 0, -17.1],
    max: [-10.4, 3.2, -10.9],
    color: 0xa6574a,
  },
  barnRoof: {
    min: [-17.8, 3.2, -17.3],
    max: [-10.2, 3.6, -10.7],
    color: 0x5d6168,
  },
  stand: {
    min: [-6.6, 0, -8.2],
    max: [-3.4, 1, -7.2],
    color: 0x9b8774,
  },
  scale: {
    min: [-18.4, 0, 15.6],
    max: [-14.2, 0.2, 18.6],
    color: 0x5d6266,
  },
  hives: {
    min: [-8.6, 0, -16.6],
    max: [-1.4, 1.2, -15.8],
    color: 0xe9d18a,
  },
};

// Utilities

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function ownValue<T extends object>(
  object: T,
  key: string,
): T[keyof T] | undefined {
  return Object.prototype.hasOwnProperty.call(object, key)
    ? object[key as keyof T]
    : undefined;
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

function isSpecies(value: unknown): value is Species {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(SPECIES_COLORS, value)
  );
}

function resolveSpecies(key: string, fallback?: string | null): Species {
  if (isSpecies(key)) {
    return key;
  }

  const characterSpecies = ownValue(CHARACTER_SPECIES, key);

  if (isSpecies(characterSpecies)) {
    return characterSpecies;
  }

  return isSpecies(fallback) ? fallback : "possum";
}

function easeInOutCubic(progress: number): number {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
}

function createMaterial(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.9,
  });
}

// Scene construction

function createBox(
  parent: THREE.Object3D,
  { min, max, color }: BoxSpec,
): THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;

  const geometry = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);

  const material = createMaterial(color);
  const mesh = new THREE.Mesh(geometry, material);

  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  parent.add(mesh);

  return mesh;
}

function createLighting(scene: THREE.Scene): void {
  const hemisphere = new THREE.HemisphereLight(0xe3ecee, 0x8c8a6c, 1.4);

  const sun = new THREE.DirectionalLight(0xfff4e2, 2.2);

  sun.position.set(18, 30, 14);

  scene.add(hemisphere, sun);
}

function createTerrain(scene: THREE.Scene): void {
  const terrain = new THREE.Group();

  terrain.name = "terrain";
  scene.add(terrain);

  for (const specification of TERRAIN) {
    createBox(terrain, specification);
  }
}

function createLandmarks(scene: THREE.Scene): void {
  const landmarks = new THREE.Group();

  landmarks.name = "landmarks";
  scene.add(landmarks);

  for (const [name, specification] of Object.entries(LANDMARKS)) {
    const mesh = createBox(landmarks, specification);

    mesh.name = name;
  }

  const lighthouse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.8, 4, 8),
    createMaterial(0xf1ede4),
  );

  lighthouse.name = "lighthouse";
  lighthouse.position.set(16.6, 4.8, -16.2);

  landmarks.add(lighthouse);
}

function createFarm(scene: THREE.Scene) {
  const root = new THREE.Group();

  root.name = "farm";
  scene.add(root);

  const rows = Array.from({ length: ROWS.count }, (_, index) => {
    const z = rowZ(index);

    const mesh = createBox(root, {
      min: [ROWS.x0, 0, z - 0.6],
      max: [ROWS.x1, 0.14, z + 0.6],
      color: 0x7a5d43,
    });

    mesh.name = `row-${index}`;

    return mesh;
  });

  const giant = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0xe3a35e,
      roughness: 0.7,
    }),
  );

  giant.name = "giant";
  giant.position.set(-15.5, 0, 9);

  root.add(giant);

  const farmer = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.6, 8),
    createMaterial(0xa9a8ad),
  );

  farmer.name = "farmer";

  root.add(farmer);

  const mayor = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.6, 8),
    createMaterial(0xefe7cf),
  );

  mayor.name = "mayor";

  mayor.position.set(PLACES.dock.x - 1, 0.5, PLACES.dock.z);

  root.add(mayor);

  let currentSpecies: string | null = null;

  function syncRows(state: State): void {
    state.patch?.rows?.forEach((row, index) => {
      const mesh = rows[index];

      if (!mesh) {
        return;
      }

      let color = 0x7a5d43;

      if (!row.open) {
        color = 0x5f6b45;
      } else if (row.stock?.prime) {
        color = 0xd9782d;
      } else if (row.variety) {
        color = 0x6b8a5c;
      }

      mesh.material.color.setHex(color);
    });
  }

  function syncGiant(state: State): void {
    const weight = Math.max(0, state.giant?.wc ?? 0);

    const size = weight > 0 ? 0.4 + 2 * Math.min(1, weight / 900) : 0.25;

    giant.scale.set(size, size * 0.75, size);
  }

  function syncFarmer(state: State): void {
    const species = state.meta.species;

    if (species !== currentSpecies) {
      currentSpecies = species;

      const palette = SPECIES_COLORS[resolveSpecies(species)];

      farmer.material.color.setHex(palette[0]);
    }

    const position = state.season?.farmer ?? PLACES.farmhome;

    farmer.position.set(position.x, 0.8, position.z);
  }

  function sync(state: State): void {
    syncRows(state);
    syncGiant(state);
    syncFarmer(state);

    mayor.visible = state.clock.phase === "newgame";
  }

  return { sync };
}

// Environment

function createEnvironment(scene: THREE.Scene) {
  const background = new THREE.Color(DAY_COLOR);
  const fog = new THREE.Fog(DAY_COLOR, 40, 140);

  scene.background = background;
  scene.fog = fog;

  let fogOverride = 0;
  let fogIntensity = 0.35;

  function sync(state: State, deltaTime: number): void {
    const phase = state.clock.phase;

    const night =
      phase === "halloween" ||
      phase === "winter" ||
      (phase === "weighoff" && state.weighoff?.stage === "eve");

    const targetFog = clamp((state.weather?.f ?? 0.35) + fogOverride, 0, 1);

    fogIntensity = THREE.MathUtils.damp(fogIntensity, targetFog, 3, deltaTime);

    background.setHex(night ? NIGHT_COLOR : DAY_COLOR);

    fog.color.copy(background);

    // The orthographic camera sits approximately 100 units away.
    fog.near = 92 + 14 * (1 - fogIntensity);
    fog.far = 118 + 60 * (1 - fogIntensity);
  }

  function setFogOverride(value: number): void {
    fogOverride = Number.isFinite(value) ? value : 0;
  }

  return {
    sync,
    setFogOverride,
  };
}

// Stand sign

function createStandSign(scene: THREE.Scene) {
  const canvas = document.createElement("canvas");

  canvas.width = 512;
  canvas.height = 96;

  const context = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texture,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.6), material);

  mesh.name = "stand-sign";
  mesh.position.set(-5, 1.6, -7.15);

  scene.add(mesh);

  let lastText: string | null = null;

  function sync(text: string): void {
    if (!context || text === lastText) {
      return;
    }

    context.fillStyle = "#efe8d8";

    context.fillRect(0, 0, canvas.width, canvas.height);

    context.fillStyle = "#3f4c43";
    context.font = "700 40px Georgia, serif";
    context.textAlign = "center";

    context.fillText(text, 256, 62, 480);

    texture.needsUpdate = true;

    lastText = text;
  }

  return { sync };
}

// Camera

function createCamera(container: HTMLElement, renderer: THREE.WebGLRenderer) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);

  const controls = new OrbitControls(camera, renderer.domElement);

  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;

  controls.minZoom = 0.3;
  controls.maxZoom = 6;

  controls.minPolarAngle = 0.3;
  controls.maxPolarAngle = 1.2;

  controls.mouseButtons = {
    LEFT: THREE.MOUSE.PAN,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE,
  };

  controls.touches = {
    ONE: THREE.TOUCH.PAN,
    TWO: THREE.TOUCH.DOLLY_ROTATE,
  };

  const direction = new THREE.Vector3(-1, 1.25, 1).normalize();

  const up = new THREE.Vector3(0, 1, 0);

  controls.target.set(-0.5, 0, -0.5);

  camera.position
    .copy(controls.target)
    .addScaledVector(direction, CAMERA_DISTANCE);

  const viewport: Viewport = {
    width: 1,
    height: 1,
    bottomInset: 0,
    topInset: 0,
  };

  const glideTarget = new THREE.Vector3();
  const glideOffset = new THREE.Vector3();

  let activeGlide: CameraGlide | null = null;
  let titleOrbit = false;
  let disposed = false;

  function homeZoom(): number {
    const aspect = viewport.width / viewport.height;

    return clamp((VIEW_HEIGHT * aspect) / 60, 0.38, 1.05);
  }

  function updateProjection(): void {
    const aspect = viewport.width / viewport.height;

    const shift = clamp(
      (viewport.bottomInset - viewport.topInset) / viewport.height / 2,
      -0.35,
      0.35,
    );

    camera.left = (-VIEW_HEIGHT * aspect) / 2;
    camera.right = (VIEW_HEIGHT * aspect) / 2;

    camera.top = VIEW_HEIGHT * (0.5 - shift);
    camera.bottom = -VIEW_HEIGHT * (0.5 + shift);

    camera.updateProjectionMatrix();
  }

  function resize(): void {
    if (disposed) {
      return;
    }

    const width = Math.max(1, container.clientWidth || window.innerWidth);

    const height = Math.max(1, container.clientHeight || window.innerHeight);

    if (width !== viewport.width || height !== viewport.height) {
      viewport.width = width;
      viewport.height = height;

      renderer.setSize(width, height);
    }

    updateProjection();
  }

  function cancelGlide(): void {
    activeGlide = null;
  }

  function glide(
    x: number,
    z: number,
    zoom = camera.zoom,
    duration = 600,
  ): void {
    if (
      disposed ||
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      !Number.isFinite(zoom)
    ) {
      return;
    }

    activeGlide = {
      startedAt: performance.now(),

      duration: Number.isFinite(duration) ? Math.max(1, duration) : 600,

      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(x, 0, z),

      startZoom: camera.zoom,

      endZoom: clamp(zoom, controls.minZoom, controls.maxZoom),
    };
  }

  function syncGlide(now: number): void {
    const glide = activeGlide;

    if (!glide) {
      return;
    }

    const progress = clamp((now - glide.startedAt) / glide.duration, 0, 1);

    const eased = easeInOutCubic(progress);

    glideTarget.lerpVectors(glide.startTarget, glide.endTarget, eased);

    glideOffset.subVectors(glideTarget, controls.target);

    controls.target.copy(glideTarget);
    camera.position.add(glideOffset);

    camera.zoom = THREE.MathUtils.lerp(glide.startZoom, glide.endZoom, eased);

    camera.updateProjectionMatrix();

    if (progress >= 1) {
      activeGlide = null;
    }
  }

  function syncOrbit(deltaTime: number): void {
    if (!titleOrbit) {
      return;
    }

    camera.position
      .sub(controls.target)
      .applyAxisAngle(up, deltaTime * 0.06)
      .add(controls.target);
  }

  function sync(deltaTime: number): void {
    if (disposed) {
      return;
    }

    syncGlide(performance.now());
    syncOrbit(deltaTime);

    controls.update();

    camera.updateMatrixWorld();
  }

  function home(duration = 700): void {
    glide(-0.5, -0.5, homeZoom(), duration);
  }

  function frame(key: string): void {
    const target = ownValue(CAMERA_FRAMES, key);

    if (!target) {
      return;
    }

    const [x, z, zoom] = target;

    glide(x, z, zoom);
  }

  function setInset(bottom = 0, top = viewport.topInset): void {
    if (disposed) {
      return;
    }

    viewport.bottomInset = Number.isFinite(bottom) ? Math.max(0, bottom) : 0;

    viewport.topInset = Number.isFinite(top) ? Math.max(0, top) : 0;

    updateProjection();
  }

  function title(enabled: boolean): void {
    if (disposed) {
      return;
    }

    titleOrbit = enabled;
    controls.enabled = !enabled;
  }

  // The stub only implements the overhead camera.
  function stroll(): void {}

  controls.addEventListener("start", cancelGlide);

  const resizeObserver =
    typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;

  resizeObserver?.observe(container);

  window.addEventListener("resize", resize);

  resize();

  renderer.setSize(viewport.width, viewport.height);

  camera.zoom = homeZoom();

  camera.updateProjectionMatrix();
  controls.update();
  camera.updateMatrixWorld();

  function dispose(): void {
    if (disposed) {
      return;
    }

    disposed = true;

    cancelGlide();

    resizeObserver?.disconnect();

    window.removeEventListener("resize", resize);

    controls.removeEventListener("start", cancelGlide);

    controls.dispose();
  }

  const api: Renderer["cam"] = {
    glide,
    home,
    frame,
    setInset,

    view: "overhead",

    stroll,
    title,
  };

  return {
    camera,
    viewport,
    api,

    sync,
    dispose,
  };
}

// Hit detection

function closestZonePoint(zone: Zone, point: GroundPoint): GroundPoint | null {
  if (zone.circle) {
    const [x, z, radius] = zone.circle;

    const dx = point.x - x;
    const dz = point.z - z;

    const distance = Math.hypot(dx, dz);

    const scale = distance > radius ? radius / distance : 1;

    return {
      x: x + dx * scale,
      z: z + dz * scale,
    };
  }

  if (zone.rect) {
    const [x0, z0, x1, z1] = zone.rect;

    return {
      x: clamp(point.x, x0, x1),
      z: clamp(point.z, z0, z1),
    };
  }

  return null;
}

function createPicking(
  element: HTMLCanvasElement,
  camera: THREE.OrthographicCamera,
  viewport: Viewport,
) {
  const raycaster = new THREE.Raycaster();

  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const pointer = new THREE.Vector2();
  const groundPoint = new THREE.Vector3();
  const projectedPoint = new THREE.Vector3();

  function ground(
    clientX: number,
    clientY: number,
    bounds: DOMRect,
  ): THREE.Vector3 | null {
    if (bounds.width <= 0 || bounds.height <= 0) {
      return null;
    }

    const x = (clientX - bounds.left) / bounds.width;

    const y = (clientY - bounds.top) / bounds.height;

    pointer.set(x * 2 - 1, 1 - y * 2);

    camera.updateMatrixWorld();

    raycaster.setFromCamera(pointer, camera);

    return raycaster.ray.intersectPlane(groundPlane, groundPoint);
  }

  function project(x: number, y: number, z: number) {
    camera.updateMatrixWorld();

    projectedPoint.set(x, y, z).project(camera);

    return {
      x: ((projectedPoint.x + 1) / 2) * viewport.width,
      y: ((1 - projectedPoint.y) / 2) * viewport.height,

      visible:
        Math.abs(projectedPoint.x) <= 1 &&
        Math.abs(projectedPoint.y) <= 1 &&
        Math.abs(projectedPoint.z) <= 1,
    };
  }

  function pick(clientX: number, clientY: number): Hit | null {
    const bounds = element.getBoundingClientRect();

    if (
      clientX < bounds.left ||
      clientX > bounds.right ||
      clientY < bounds.top ||
      clientY > bounds.bottom
    ) {
      return null;
    }

    const point = ground(clientX, clientY, bounds);

    if (!point) {
      return null;
    }

    const localX = clientX - bounds.left;
    const localY = clientY - bounds.top;

    const candidates: {
      zone: Zone;
      distance: number;
      priority: number;
    }[] = [];

    let minimumDistance = Infinity;

    for (const zone of ZONES) {
      const nearest = closestZonePoint(zone, point);

      if (!nearest) {
        continue;
      }

      projectedPoint.set(nearest.x, 0, nearest.z).project(camera);

      if (Math.abs(projectedPoint.z) > 1) {
        continue;
      }

      const screenX = ((projectedPoint.x + 1) / 2) * bounds.width;

      const screenY = ((1 - projectedPoint.y) / 2) * bounds.height;

      const distance = Math.hypot(screenX - localX, screenY - localY);

      if (distance > MAX_HIT_DISTANCE) {
        continue;
      }

      minimumDistance = Math.min(minimumDistance, distance);

      candidates.push({
        zone,
        distance,
        priority: zone.priority ?? 0,
      });
    }

    let bestZone: Zone | null = null;
    let bestPriority = -Infinity;
    let bestDistance = Infinity;

    // Rank only candidates tied with the actual nearest zone.
    for (const candidate of candidates) {
      const tied = candidate.distance <= minimumDistance + HIT_TIE_TOLERANCE;

      if (!tied) {
        continue;
      }

      const higherPriority = candidate.priority > bestPriority;

      const equallyPrioritized = candidate.priority === bestPriority;

      const closer = candidate.distance < bestDistance;

      if (!bestZone || higherPriority || (equallyPrioritized && closer)) {
        bestZone = candidate.zone;

        bestPriority = candidate.priority;
        bestDistance = candidate.distance;
      }
    }

    if (bestZone) {
      return {
        kind: bestZone.kind,
        id: bestZone.id,
        x: point.x,
        z: point.z,
      };
    }

    return {
      kind: "ground",
      id: null,
      x: point.x,
      z: point.z,
    };
  }

  return {
    pick,
    project,
  };
}

// Pointer interaction

function createInteraction(
  element: HTMLCanvasElement,
  pick: (x: number, y: number) => Hit | null,
) {
  const handlers: Record<GestureType, HitHandler[]> = {
    tap: [],
    longpress: [],
  };

  const activePointers = new Set<number>();

  let gesture: PointerGesture | null = null;
  let disposed = false;

  function clearGestureTimer(current: PointerGesture): void {
    if (current.timer == null) {
      return;
    }

    clearTimeout(current.timer);

    current.timer = null;
  }

  function cancelGesture(): void {
    if (gesture) {
      clearGestureTimer(gesture);
    }

    gesture = null;
  }

  function emit(type: GestureType, event: PointerEvent): void {
    if (disposed) {
      return;
    }

    const hit = pick(event.clientX, event.clientY);

    if (!hit) {
      return;
    }

    // Snapshot handlers in case a callback modifies the renderer.
    const callbacks = [...handlers[type]];

    for (const callback of callbacks) {
      if (disposed) {
        break;
      }

      callback(hit, event);
    }
  }

  function onPointerDown(event: PointerEvent): void {
    activePointers.add(event.pointerId);

    if (activePointers.size > 1 || !event.isPrimary || event.button !== 0) {
      cancelGesture();

      return;
    }

    cancelGesture();

    const current: PointerGesture = {
      pointerId: event.pointerId,

      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),

      moved: false,
      held: false,

      timer: null,
    };

    gesture = current;

    current.timer = setTimeout(() => {
      if (
        disposed ||
        gesture !== current ||
        current.moved ||
        activePointers.size !== 1
      ) {
        return;
      }

      current.timer = null;
      current.held = true;

      emit("longpress", event);
    }, LONG_PRESS_DURATION);
  }

  function onPointerMove(event: PointerEvent): void {
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }

    const distance = Math.hypot(
      event.clientX - gesture.startX,
      event.clientY - gesture.startY,
    );

    if (distance <= TAP_DISTANCE) {
      return;
    }

    gesture.moved = true;

    clearGestureTimer(gesture);
  }

  function onPointerUp(event: PointerEvent): void {
    activePointers.delete(event.pointerId);

    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }

    const duration = performance.now() - gesture.startedAt;

    const distance = Math.hypot(
      event.clientX - gesture.startX,
      event.clientY - gesture.startY,
    );

    const tapped =
      !gesture.moved &&
      !gesture.held &&
      duration < TAP_DURATION &&
      distance <= TAP_DISTANCE;

    cancelGesture();

    if (tapped) {
      emit("tap", event);
    }
  }

  function onPointerCancel(event: PointerEvent): void {
    activePointers.delete(event.pointerId);

    if (gesture?.pointerId === event.pointerId) {
      cancelGesture();
    }
  }

  function onLostPointerCapture(event: PointerEvent): void {
    onPointerCancel(event);
  }

  function onPointerLeave(event: PointerEvent): void {
    if (
      gesture?.pointerId === event.pointerId &&
      !element.hasPointerCapture(event.pointerId)
    ) {
      cancelGesture();
    }
  }

  function onBlur(): void {
    activePointers.clear();

    cancelGesture();
  }

  function onVisibilityChange(): void {
    if (document.hidden) {
      onBlur();
    }
  }

  function on(type: string, handler: HitHandler): void {
    if (disposed) {
      return;
    }

    if (type === "tap" || type === "longpress") {
      handlers[type].push(handler);
    }
  }

  element.addEventListener("pointerdown", onPointerDown);

  element.addEventListener("pointerleave", onPointerLeave);

  element.addEventListener("lostpointercapture", onLostPointerCapture);

  // Capture-phase listeners also observe releases outside the canvas.
  window.addEventListener("pointermove", onPointerMove, true);

  window.addEventListener("pointerup", onPointerUp, true);

  window.addEventListener("pointercancel", onPointerCancel, true);

  window.addEventListener("blur", onBlur);

  document.addEventListener("visibilitychange", onVisibilityChange);

  function dispose(): void {
    if (disposed) {
      return;
    }

    disposed = true;

    cancelGesture();

    activePointers.clear();

    handlers.tap.length = 0;
    handlers.longpress.length = 0;

    element.removeEventListener("pointerdown", onPointerDown);

    element.removeEventListener("pointerleave", onPointerLeave);

    element.removeEventListener("lostpointercapture", onLostPointerCapture);

    window.removeEventListener("pointermove", onPointerMove, true);

    window.removeEventListener("pointerup", onPointerUp, true);

    window.removeEventListener("pointercancel", onPointerCancel, true);

    window.removeEventListener("blur", onBlur);

    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  return {
    on,
    dispose,
  };
}

// Portrait rendering

function fillEllipse(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  rotation = 0,
): void {
  context.beginPath();

  context.ellipse(x, y, radiusX, radiusY, rotation, 0, TAU);

  context.fill();
}

function fillCircle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  context.beginPath();

  context.arc(x, y, radius, 0, TAU);

  context.fill();
}

function drawPortrait(
  context: CanvasRenderingContext2D,
  character: string,
  species: Species,
): void {
  const [fur, markings, nose] = SPECIES_COLORS[species];

  // Ears
  context.fillStyle = hex(markings);

  fillEllipse(context, 36, 34, 16, 22, -0.4);

  fillEllipse(context, 92, 34, 16, 22, 0.4);

  // Face
  context.fillStyle = hex(fur);

  fillEllipse(context, 64, 70, 44, 40);

  // Species-specific markings
  if (species === "skunk") {
    context.fillStyle = hex(markings);

    context.fillRect(58, 30, 12, 34);
  }

  if (species === "raccoon") {
    context.fillStyle = hex(markings);

    fillEllipse(context, 64, 64, 38, 11);
  }

  // Eyes
  context.fillStyle = "#221f1d";

  const eyeRadius = species === "owl" ? 9 : 6;

  for (const x of [48, 80]) {
    fillCircle(context, x, 64, eyeRadius);
  }

  // Nose or beak
  context.fillStyle = hex(nose);

  if (species === "pelican") {
    fillEllipse(context, 64, 92, 9, 26);
  } else {
    fillEllipse(context, 64, 84, 8, 6);
  }

  // Gran's glasses
  if (character === "gran") {
    context.strokeStyle = "#3a302a";
    context.lineWidth = 3;

    for (const x of [48, 80]) {
      context.beginPath();

      context.arc(x, 64, 11, 0, TAU);

      context.stroke();
    }
  }
}

function createPortraitRenderer() {
  const cache = new Map<string, string>();

  function render(key: string, options: PortraitOpts = {}): string {
    const species = resolveSpecies(key, options.species);

    const cacheKey = JSON.stringify([key, species]);

    const cached = cache.get(cacheKey);

    if (cached !== undefined) {
      return cached;
    }

    const canvas = document.createElement("canvas");

    canvas.width = 128;
    canvas.height = 128;

    const context = canvas.getContext("2d");

    if (context) {
      drawPortrait(context, key, species);
    }

    const url = canvas.toDataURL();

    cache.set(cacheKey, url);

    return url;
  }

  function dispose(): void {
    cache.clear();
  }

  return {
    render,
    dispose,
  };
}

// Ripple effects

function createRippleEffects(scene: THREE.Scene) {
  const geometry = new THREE.RingGeometry(0.8, 1, 24).rotateX(-Math.PI / 2);

  const ripples: Ripple[] = [];

  let disposed = false;

  function spawn(x: number, z: number): void {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(z)) {
      return;
    }

    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geometry, material);

    mesh.position.set(x, 0.2, z);
    mesh.scale.setScalar(0.3);

    scene.add(mesh);

    ripples.push({
      mesh,
      age: 0,
    });
  }

  function remove(ripple: Ripple): void {
    scene.remove(ripple.mesh);

    // The ring geometry is shared by all ripple meshes.
    ripple.mesh.material.dispose();
  }

  function sync(deltaTime: number): void {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const ripple = ripples[i]!;

      ripple.age += deltaTime;

      if (ripple.age >= RIPPLE_DURATION) {
        remove(ripple);

        ripples.splice(i, 1);

        continue;
      }

      ripple.mesh.scale.setScalar(0.3 + ripple.age * 3);

      ripple.mesh.material.opacity = Math.max(0, 0.8 - ripple.age * 1.6);
    }
  }

  function dispose(): void {
    if (disposed) {
      return;
    }

    disposed = true;

    for (const ripple of ripples) {
      remove(ripple);
    }

    ripples.length = 0;

    geometry.dispose();
  }

  return {
    spawn,
    sync,
    dispose,
  };
}

// Screenshots

function capturePhoto(
  source: HTMLCanvasElement,
  width = 240,
  height = 180,
): string {
  const canvas = document.createElement("canvas");

  canvas.width = Number.isFinite(width) ? Math.max(1, Math.round(width)) : 240;

  canvas.height = Number.isFinite(height)
    ? Math.max(1, Math.round(height))
    : 180;

  const context = canvas.getContext("2d");

  context?.drawImage(source, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", 0.7);
}

// Resource management

function disposeScene(scene: THREE.Scene): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }

    geometries.add(object.geometry);

    const meshMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    for (const material of meshMaterials) {
      materials.add(material);

      if (material instanceof THREE.MeshStandardMaterial && material.map) {
        textures.add(material.map);
      }
    }
  });

  scene.clear();

  for (const texture of textures) {
    texture.dispose();
  }

  for (const material of materials) {
    material.dispose();
  }

  for (const geometry of geometries) {
    geometry.dispose();
  }
}

// Renderer lifecycle

export async function createStubRenderer({
  container,
  phone,
  settings,
}: StubRendererOptions): Promise<Renderer> {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });

  const pixelRatio = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);

  renderer.setPixelRatio(pixelRatio);

  container.append(renderer.domElement);

  const scene = new THREE.Scene();

  createLighting(scene);
  createTerrain(scene);
  createLandmarks(scene);

  const environment = createEnvironment(scene);
  const farm = createFarm(scene);
  const sign = createStandSign(scene);

  const camera = createCamera(container, renderer);

  const picking = createPicking(
    renderer.domElement,
    camera.camera,
    camera.viewport,
  );

  const interaction = createInteraction(renderer.domElement, picking.pick);

  const portraits = createPortraitRenderer();
  const effects = createRippleEffects(scene);

  let disposed = false;

  function sync(state: State, deltaTime: number): void {
    if (disposed) {
      return;
    }

    const dt = Number.isFinite(deltaTime) ? Math.max(0, deltaTime) : 0;

    environment.sync(state, dt);

    farm.sync(state);
    sign.sync(state.meta.farmName);

    camera.sync(dt);
    effects.sync(dt);

    renderer.render(scene, camera.camera);
  }

  function fx(event: FxEvent): void {
    if (disposed || settings?.reduceMotion) {
      return;
    }

    if (event.type !== "ripple" && event.type !== "tap") {
      return;
    }

    if (event.x == null || event.z == null) {
      return;
    }

    effects.spawn(event.x, event.z);
  }

  function pick(clientX: number, clientY: number): Hit | null {
    if (disposed) {
      return null;
    }

    return picking.pick(clientX, clientY);
  }

  function portrait(key: string, options: PortraitOpts = {}): string {
    if (disposed) {
      return "";
    }

    return portraits.render(key, options);
  }

  function photo(width = 240, height = 180): string {
    if (disposed) {
      return "";
    }

    return capturePhoto(renderer.domElement, width, height);
  }

  function setFogOverride(value: number): void {
    if (!disposed) {
      environment.setFogOverride(value);
    }
  }

  function info() {
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    };
  }

  function dispose(): void {
    if (disposed) {
      return;
    }

    disposed = true;

    interaction.dispose();
    camera.dispose();

    effects.dispose();
    portraits.dispose();

    disposeScene(scene);

    renderer.dispose();

    renderer.domElement.remove();
  }

  return {
    sync,
    fx,

    pick,
    project: picking.project,

    portrait,

    cam: camera.api,

    setFogOverride,

    photo,

    on: interaction.on,

    info,
    dispose,
  };
}
