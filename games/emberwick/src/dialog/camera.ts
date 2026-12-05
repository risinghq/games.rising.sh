import * as THREE from "three";
import { V3, clamp } from "../core/shared.js";
import { terrainH } from "../core/terrain/height_cache.js";
import { camera } from "../world/scene.js";
import { ActorEntity } from "../chars/types.js";
import { CAM } from "../systems/camera.js";
import {
  RulesCameraOptions,
  RulesCameraPoint,
  RulesDialogueActor,
} from "./types.js";

const FRAME_ACTOR_HEAD_HEIGHT = 1.2;
const FRAME_PROP_HEIGHT = 0.4;
const FRAME_FILL_WIDTH = 0.7;
const FRAME_FILL_HEIGHT = 0.5;
const FRAME_MARGIN = 4;
const FRAME_DEFAULT_MIN_DISTANCE = 11;
const FRAME_DEFAULT_MAX_DISTANCE = 34;
const KEEP_MAX_DISTANCE = 30;
const KEEP_SHARED_SHOT_RANGE = 32;
const KEEP_SPEAKER_CHEST_HEIGHT = 1.6;
// How much of the screen counts as "in the shot", in normalised device coordinates.
const SHOT_LIMIT_X = 0.82;
const SHOT_LIMIT_Y_BELOW = -0.2;
const SHOT_LIMIT_Y_ABOVE = 0.84;

export function camFocus(x: number, y: number, z: number, dist: number): void {
  CAM.focus = { x, y, z, dist, pts: [{ x, y, z, raw: true }] };
}

function camRelease(): void {
  CAM.focus = null;
}

// Where the camera should look: a raw point as given, an actor at head height, a prop just above the ground.
function framePoint(p: RulesCameraPoint | ActorEntity): RulesCameraPoint {
  const y =
    "raw" in p && p.raw
      ? p.y
      : "root" in p
        ? (p.smoothY ?? p.y) + FRAME_ACTOR_HEAD_HEIGHT
        : (p.y ?? terrainH(p.x, p.z)) + FRAME_PROP_HEIGHT;
  return { x: p.x, z: p.z, raw: true, y };
}

function centreOf(points: RulesCameraPoint[]): {
  x: number;
  y: number;
  z: number;
} {
  let x = 0,
    y = 0,
    z = 0;
  for (const p of points) {
    x += p.x;
    y += p.y ?? 0;
    z += p.z;
  }
  return { x: x / points.length, y: y / points.length, z: z / points.length };
}

// How wide and how tall the points spread on screen, seen from the camera's yaw and pitch.
function screenSpread(
  points: RulesCameraPoint[],
  centre: { x: number; y: number; z: number },
  yaw: number,
  pitch: number,
) {
  const rightX = Math.cos(yaw),
    rightZ = -Math.sin(yaw),
    forwardX = Math.sin(yaw),
    forwardZ = Math.cos(yaw);
  let width = 0,
    height = 0;
  for (const p of points) {
    const dx = p.x - centre.x,
      dz = p.z - centre.z;
    width = Math.max(width, Math.abs(dx * rightX + dz * rightZ));
    height = Math.max(
      height,
      Math.abs(
        (dx * forwardX + dz * forwardZ) * Math.sin(pitch) -
          ((p.y ?? 0) - centre.y) * Math.cos(pitch),
      ),
    );
  }
  return { width, height };
}

// Frame several things at once: centre on them and stand back just far enough that they all fit above the dialogue box.
export function camFrame(
  list: Array<RulesCameraPoint | ActorEntity>,
  o: RulesCameraOptions = {},
): void {
  const points = list.filter(Boolean).map(framePoint);
  if (!points.length) return;
  if (o.yaw !== undefined) CAM.yawT = o.yaw;
  const centre = centreOf(points);
  const { width, height } = screenSpread(points, centre, CAM.yawT, CAM.pitch);
  const halfFovTan = Math.tan((camera.fov * Math.PI) / 360),
    halfWidthTan = halfFovTan * camera.aspect;
  const fit =
    Math.max(
      width / (halfWidthTan * FRAME_FILL_WIDTH),
      height / (halfFovTan * FRAME_FILL_HEIGHT),
    ) + FRAME_MARGIN;
  const dist = clamp(
    fit,
    o.min ?? FRAME_DEFAULT_MIN_DISTANCE,
    o.max ?? FRAME_DEFAULT_MAX_DISTANCE,
  );
  CAM.focus = { ...centre, dist, rate: o.rate, pts: points };
}

const _keepProbe = new V3();
const isInShot = (p: THREE.Vector3): boolean =>
  p.z < 1 &&
  Math.abs(p.x) < SHOT_LIMIT_X &&
  p.y > SHOT_LIMIT_Y_BELOW &&
  p.y < SHOT_LIMIT_Y_ABOVE;

// In a cutscene, whoever speaks from outside the shot is brought into it, along with what the shot was already on.
export function camKeep(c: RulesDialogueActor): void {
  const focus = CAM.focus;
  if (!focus || !c || !c.root || !c.root.visible) return;
  _keepProbe
    .set(c.x, (c.smoothY ?? c.y) + KEEP_SPEAKER_CHEST_HEIGHT, c.z)
    .project(camera);
  if (isInShot(_keepProbe)) {
    _keepProbe.set(focus.x, focus.y, focus.z).project(camera);
    if (isInShot(_keepProbe)) return; // (the camera may still be on its way)
  }
  if (Math.hypot(c.x - focus.x, c.z - focus.z) > KEEP_SHARED_SHOT_RANGE) return;
  const shot = focus.pts || [{ x: focus.x, y: focus.y, z: focus.z }];
  camFrame([...shot, c], {
    min: focus.dist || FRAME_DEFAULT_MIN_DISTANCE,
    max: Math.max(focus.dist || 0, KEEP_MAX_DISTANCE),
  });
}
