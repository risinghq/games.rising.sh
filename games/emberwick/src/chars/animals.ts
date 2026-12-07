// ---- animals ---------------------------------------------------------------
import * as THREE from "three";
import { PI, clamp, dampA, lerp, pick, rnd, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { ball, box, cyl, sph, torus } from "../core/geometry/primitives.js";
import { WATER_Y } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { scene } from "../registry/scene.js";
import type { ActorAnimal } from "./types.js";
import {
  ANIMALS,
  CHARS,
  PART_MAT,
  charMatFree,
  cone,
  partMesh,
  setPART_MAT,
} from "./models/parts.js";
import { player } from "../registry/placement.js";

export function makeAnimal(kind: string, ug = false): ActorAnimal {
  const pm = PART_MAT;
  if (ug) setPART_MAT(charMatFree);
  const root = new THREE.Group();
  const part = (fn: () => void, x = 0, y = 0, z = 0) =>
    partMesh(fn, root, x, y, z);
  const a: ActorAnimal = {
    kind,
    root,
    parts: {},
    ug,
    x: 0,
    y: 0,
    z: 0,
    ry: 0,
    t: 0,
    wait: 0,
    dir: 0,
  };
  if (kind === "chicken") {
    const wc = pick([0xf2ece0, 0xc8783a, 0x8a5a3a]);
    a.parts.body = part(() => {
      ball(0, 0.25, 0, 0.16, wc, PAT.NOISE, { sx: 0.85, sz: 1.15 });
      cone(0, 0.3, -0.18, 0.1, 0.2, 5, wc, PAT.NOISE, { rx: -2.2 });
      ball(0, 0.42, 0.13, 0.08, wc, PAT.NOISE);
      box(0, 0.48, 0.13, 0.025, 0.06, 0.09, 0xd8302a);
      cone(0, 0.42, 0.2, 0.025, 0.08, 4, 0xe8a03a, 0, { rx: PI / 2 });
      ball(0, 0.37, 0.18, 0.025, 0xd8302a, 0, { ws: 5, hs: 4 });
      for (const s of [-1, 1]) {
        box(s * 0.05, 0, 0, 0.02, 0.13, 0.02, 0xe8a03a);
        ball(s * 0.06, 0.44, 0.17, 0.015, 0x101010, 0, { ws: 4, hs: 3 });
      }
    });
  } else if (kind === "cat") {
    const cc = pick([0xe08a3a, 0x3a3434, 0x8a8a8a, 0xf0e8d8]);
    a.parts.body = part(() => {
      ball(0, 0.13, 0, 0.2, cc, PAT.NOISE, { sx: 1.0, sy: 0.6, sz: 1.2 });
      ball(0.12, 0.15, 0.16, 0.1, cc, PAT.NOISE);
      for (const s of [-1, 1])
        cone(0.12 + s * 0.05, 0.22, 0.16, 0.035, 0.07, 4, cc, 0);
      torus(-0.05, 0.08, -0.05, 0.18, 0.035, 4, 10, cc, PAT.NOISE, {
        rx: PI / 2,
        arc: PI * 1.3,
      });
    });
  } else if (kind === "dog") {
    const dc = pick([0xa86a3a, 0xd8c8a8, 0x4a3a2e]);
    a.parts.body = part(() => {
      box(0, 0.32, 0, 0.24, 0.24, 0.55, dc, PAT.NOISE);
      ball(0, 0.58, 0.32, 0.13, dc, PAT.NOISE);
      box(0, 0.54, 0.45, 0.1, 0.09, 0.14, dc, PAT.NOISE);
      ball(0, 0.57, 0.53, 0.03, 0x1a1414, 0, { ws: 5, hs: 4 });
      for (const s of [-1, 1]) {
        box(s * 0.1, 0.62, 0.28, 0.05, 0.12, 0.08, shade(dc, 0.7), 0, {
          rz: s * 0.3,
        });
        ball(s * 0.05, 0.62, 0.43, 0.018, 0x101010, 0, { ws: 4, hs: 3 });
      }
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          box(sx * 0.08, 0, sz * 0.2, 0.07, 0.24, 0.07, dc, PAT.NOISE);
    });
    a.parts.tail = part(
      () => {
        cyl(0, 0, 0, 0.02, 0.035, 0.28, 5, dc, 0, { rx: -0.9 });
      },
      0,
      0.42,
      -0.27,
    );
  } else if (kind === "duck") {
    a.parts.body = part(() => {
      ball(0, 0.08, 0, 0.13, 0x8a6a4a, PAT.NOISE, {
        sx: 0.8,
        sy: 0.6,
        sz: 1.2,
      });
      ball(0, 0.22, 0.12, 0.07, 0x2a6a3a, PAT.METAL);
      cone(0, 0.21, 0.2, 0.025, 0.08, 4, 0xe8a03a, 0, { rx: PI / 2 });
      box(0, 0.16, 0.06, 0.08, 0.03, 0.03, 0xf4f0e8);
    });
  } else if (kind === "sheep") {
    a.parts.body = part(() => {
      sph(0, 0.55, 0, 0.36, 0xf0ece2, PAT.NOISE, {
        det: 1,
        jit: 0.22,
        sz: 1.3,
      });
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          box(sx * 0.13, 0, sz * 0.22, 0.07, 0.36, 0.07, 0x2a2420);
    });
    a.parts.head = part(
      () => {
        ball(0, 0, 0.08, 0.13, 0x2a2420, 0, { sz: 1.4 });
        for (const s of [-1, 1])
          box(s * 0.12, 0.04, 0.0, 0.1, 0.04, 0.06, 0x2a2420);
        sph(0, 0.1, 0, 0.12, 0xf0ece2, PAT.NOISE, { det: 0 });
      },
      0,
      0.62,
      0.45,
    );
  } else if (kind === "rat") {
    a.parts.body = part(() => {
      ball(0, 0.075, 0, 0.075, 0x6a5a50, PAT.NOISE, { sx: 0.85, sz: 1.65 });
      cone(0, 0.08, 0.12, 0.05, 0.12, 5, 0x6a5a50, 0, { rx: PI / 2 });
      for (const s of [-1, 1]) {
        ball(s * 0.035, 0.125, 0.1, 0.024, 0xd8a0a0, 0, { ws: 5, hs: 4 });
        ball(s * 0.022, 0.1, 0.17, 0.01, 0x101010, 0, { ws: 4, hs: 3 });
      }
      ball(0, 0.08, 0.235, 0.013, 0xd88a8a, 0, { ws: 4, hs: 3 });
    });
    a.parts.tail = part(
      () => {
        cyl(0, 0, 0, 0.006, 0.016, 0.3, 4, 0xc89a90, 0, { rx: -PI / 2 - 0.12 });
      },
      0,
      0.05,
      -0.1,
    );
  } else if (kind === "bat") {
    a.parts.body = part(() => {
      ball(0, 0, 0, 0.075, 0x2a2420, PAT.NOISE, { sy: 1.25 });
      for (const s of [-1, 1])
        cone(s * 0.035, 0.07, 0, 0.022, 0.06, 3, 0x2a2420);
    });
    a.parts.wl = part(
      () => {
        box(-0.17, 0, 0, 0.34, 0.012, 0.2, 0x3a302a, 0);
      },
      -0.04,
      0.01,
      0,
    );
    a.parts.wr = part(
      () => {
        box(0.17, 0, 0, 0.34, 0.012, 0.2, 0x3a302a, 0);
      },
      0.04,
      0.01,
      0,
    );
  }
  setPART_MAT(pm);
  a.root.traverse((o: THREE.Object3D) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
    }
  });
  scene.add(root);
  ANIMALS.push(a);
  return a;
}

// ---- animal behavior ---------------------------------------------------------
type Behaviour = (a: ActorAnimal, dt: number) => void;

export function updateAnimals(dt: number, _t: number): void {
  for (const a of ANIMALS) {
    a.t = (a.t || 0) + dt;
    BEHAVIOURS.get(a.kind)?.(a, dt);
    a.root.position.set(a.x, a.y, a.z);
    a.root.rotation.y = a.ry || 0;
  }
}

/** Picks a new spot inside the pen once the animal has arrived and rested. */
function wander(a: ActorAnimal, dt: number): void {
  if (a.tx && Math.hypot(a.tx - a.x, a.tz! - a.z) >= 0.2) return;
  if ((a.wait = (a.wait || 0) - dt) >= 0) return;
  a.tx = rnd(a.area![0], a.area![2]);
  a.tz = rnd(a.area![1], a.area![3]);
  a.wait = rnd(1, a.kind === "sheep" ? 6 : 3);
}

/** Chickens and sheep wander their pen; chickens scatter from the player. */
function graze(a: ActorAnimal, dt: number): void {
  wander(a, dt);
  const dx = (a.tx ?? a.x) - a.x,
    dz = (a.tz ?? a.z) - a.z,
    d = Math.hypot(dx, dz);
  const sp = a.kind === "sheep" ? 0.5 : 0.9;
  const px = a.x - player.x,
    pz = a.z - player.z,
    pd = Math.hypot(px, pz);
  if (pd < 2.2 && a.kind === "chicken") {
    a.tx = clamp(a.x + (px / pd) * 2, a.area![0], a.area![2]);
    a.tz = clamp(a.z + (pz / pd) * 2, a.area![1], a.area![3]);
  }
  const moving = d > 0.2 && a.wait <= 0;
  if (moving) {
    const boost = pd < 2.2 ? 2.5 : 1;
    a.x += (dx / d) * sp * dt * boost;
    a.z += (dz / d) * sp * dt * boost;
    a.ry = dampA(a.ry, Math.atan2(dx, dz), 6, dt);
  }
  a.y = a.ug ? a.floorY! : terrainH(a.x, a.z);
  const { body, head } = a.parts;
  if (a.kind === "chicken") {
    if (body) body.rotation.x = peck(a.t, moving);
  } else if (head) {
    head.rotation.x = moving ? 0 : 0.6 + Math.sin(a.t * 2) * 0.1;
  }
}

function peck(t: number, moving: boolean): number {
  if (moving) return Math.sin(t * 14) * 0.08;
  return Math.sin(t * 3) > 0.7 ? 0.7 : 0;
}

/** Heading along an orbit; squash flattens its z axis. */
function circleAngle(
  o: NonNullable<ActorAnimal["orbit"]>,
  squash: number,
): number {
  return Math.atan2(
    -Math.sin(o.a) * Math.sign(o.sp),
    Math.cos(o.a) * Math.sign(o.sp) * squash,
  );
}

function paddle(a: ActorAnimal, dt: number): void {
  const o = a.orbit!;
  o.a += o.sp * dt;
  a.x = o.x + Math.cos(o.a) * o.r;
  a.z = o.z + Math.sin(o.a) * o.r;
  a.y = WATER_Y - 0.03 + Math.sin(a.t * 2) * 0.015;
  a.ry = circleAngle(o, 1);
}

function flutter(a: ActorAnimal, dt: number): void {
  const o = a.orbit!;
  o.a += o.sp * dt;
  a.x = o.x + Math.cos(o.a) * o.r;
  a.z = o.z + Math.sin(o.a) * o.r * 0.75;
  a.y = o.y! + Math.sin(a.t * 2.1 + o.ph!) * 0.28;
  a.ry = circleAngle(o, 0.75);
  const fl = Math.sin(a.t * 21 + o.ph!) * 0.95;
  const { wl, wr } = a.parts;
  if (wl) wl.rotation.z = fl;
  if (wr) wr.rotation.z = -fl;
}

/** The dog trails Nell around her circle. */
function heel(a: ActorAnimal, dt: number): void {
  const kid = CHARS.find((c) => c.id === "nell")!;
  const ang = kid.circle!.a - 0.55;
  const dx = Math.cos(ang) * 4.6 - a.x,
    dz = Math.sin(ang) * 4.6 - a.z,
    d = Math.hypot(dx, dz);
  if (d > 0.1) {
    const sp = Math.min(d * 3, 3.6);
    a.x += (dx / d) * sp * dt;
    a.z += (dz / d) * sp * dt;
    a.ry = dampA(a.ry || 0, Math.atan2(dx, dz), 8, dt);
  }
  a.y = 0.04;
  const { tail, body } = a.parts;
  if (tail) tail.rotation.y = Math.sin(a.t * 14) * 0.6;
  if (body) body.position.y = Math.abs(Math.sin(a.t * 9)) * 0.04;
}

function purr(a: ActorAnimal): void {
  const { body } = a.parts;
  if (body) body.scale.y = 1 + Math.sin(a.t * 1.6) * 0.04;
}

/** Rats shuttle along their run and bolt when the player comes near. */
function scurry(a: ActorAnimal, dt: number): void {
  const [r0, r1] = a.run!;
  if (!a.root.visible) {
    /* asleep while nobody's watching */
  } else if (a.wait > 0) a.wait -= dt;
  else dash(a, dt);
  const L2 = (r1[0] - r0[0]) ** 2 + (r1[1] - r0[1]) ** 2,
    u = clamp(
      ((a.x - r0[0]) * (r1[0] - r0[0]) + (a.z - r0[1]) * (r1[1] - r0[1])) / L2,
      0,
      1,
    );
  a.y = lerp(r0[2], r1[2], u) + 0.01;
  const { tail, body } = a.parts;
  if (tail) tail.rotation.y = Math.sin(a.t * 9) * 0.35;
  if (body) {
    body.position.y = a.wait > 0 ? 0 : Math.abs(Math.sin(a.t * 26)) * 0.012;
  }
}

function dash(a: ActorAnimal, dt: number): void {
  const tg = a.run![a.dir ? 1 : 0],
    dx = tg[0] - a.x,
    dz = tg[1] - a.z,
    d = Math.hypot(dx, dz);
  const scared =
    Math.hypot(player.x - a.x, player.z - a.z) < 2.8 &&
    Math.abs(player.y - a.y) < 1.5;
  if (d < 0.12) {
    a.dir = 1 - a.dir;
    a.wait = scared ? 0.05 : rnd(0.6, 4.5);
    return;
  }
  const st = Math.min(d, (scared ? 3.8 : 1.4) * dt);
  a.x += (dx / d) * st;
  a.z += (dz / d) * st;
  a.ry = dampA(a.ry || 0, Math.atan2(dx, dz), 14, dt);
}

const BEHAVIOURS = new Map<string, Behaviour>([
  ["chicken", graze],
  ["sheep", graze],
  ["duck", paddle],
  ["bat", flutter],
  ["dog", heel],
  ["cat", purr],
  ["rat", scurry],
]);
