// One builder for Biscuit (the farm dog) and Pamela (the neighbour's goat).
import * as THREE from "three";
import {
  PI,
  lerp,
  gait,
  C,
  part,
  taperTube,
  disposeTree,
  ICO0,
  ICO1,
  CYL,
  CONE,
  BOX,
} from "../kit.js";
import type { V3 } from "../kit.js";
import { FOLK_SCALE } from "./rig.js";
import { skinRig, four } from "./skinning.js";

interface QuadLook {
  fur: number;
  belly: number;
  ear: number;
  nose: number;
  len: number;
  legLen: number;
  skull: V3;
  scale: number;
  ears: "flop" | "side";
  hoof?: number;
  horns?: number;
  beard?: number;
  goatEyes?: boolean;
  bell?: number;
  bandana?: number;
}
const QUADS = {
  biscuit: {
    fur: 0xd6a466,
    belly: 0xf3e6cf,
    ear: 0x8a5c38,
    nose: 0x2b2522,
    len: 0.4,
    legLen: 0.34,
    skull: [0.19, 0.18, 0.2],
    scale: 0.9,
    ears: "flop",
    bandana: 0xb5543f,
  },
  pamela: {
    fur: 0xeee8dc,
    belly: 0xe0d8c8,
    ear: 0xd9cfbf,
    nose: 0x8a7a72,
    hoof: 0x5a524a,
    len: 0.44,
    legLen: 0.46,
    skull: [0.17, 0.19, 0.22],
    scale: 1,
    ears: "side",
    horns: 0xb8ab94,
    beard: 0xd9cfbf,
    goatEyes: true,
    bell: 0xe5c66b,
  },
} satisfies Record<string, QuadLook>;
export const QUADS_BY_KIND: Record<string, QuadLook> = QUADS;

/** How to pose a quadruped this frame. */
export interface QuadOpts {
  sit?: boolean;
  happy?: boolean;
  look?: number;
  sniff?: boolean;
}
export interface Quad {
  root: THREE.Group;
  body: THREE.Bone;
  head: THREE.Bone;
  tail: THREE.Bone;
  legs: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
  mesh: THREE.SkinnedMesh;
  kind: string;
  phase: number;
  t: number;
  animate(dt: number, speed?: number, o?: QuadOpts): void;
  trick(name: string, dur?: number): void;
  dispose(): void;
}
export function makeQuad(kind = "biscuit"): Quad {
  const q: QuadLook = QUADS_BY_KIND[kind] ?? QUADS.biscuit;
  const root = new THREE.Group(),
    body = new THREE.Bone();
  root.add(body);
  const hipY = q.legLen + 0.06,
    legLen = q.legLen + 0.04,
    fur = C(q.fur);
  body.position.set(0, hipY, 0);
  part(ICO1, fur, [0, 0.06, 0], [0.22, 0.21, q.len], [0, 0, 0], body);
  part(
    ICO1,
    C(q.belly),
    [0, -0.01, q.len * 0.45],
    [0.16, 0.16, 0.2],
    [0, 0, 0],
    body,
  );
  const hips: THREE.Bone[] = [];
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ] satisfies [number, number][]) {
    const hip = new THREE.Bone();
    hip.position.set(sx * 0.12, -0.02, sz * q.len * 0.6);
    body.add(hip);
    part(
      CYL,
      fur,
      [0, -q.legLen / 2, 0],
      [0.062, q.legLen, 0.062],
      [0, 0, 0],
      hip,
    );
    part(
      ICO0,
      C(q.hoof ?? q.belly),
      [0, -q.legLen - 0.02, 0.025],
      q.hoof ? [0.06, 0.05, 0.07] : [0.075, 0.05, 0.1],
      [0, 0, 0],
      hip,
    );
    hips.push(hip);
  }
  const legs = four(hips),
    [leg0, leg1, leg2, leg3] = legs;
  const head = new THREE.Bone();
  head.position.set(0, 0.24, q.len * 0.95);
  body.add(head);
  part(ICO1, fur, [0, -0.13, -0.12], [0.11, 0.17, 0.11], [0.5, 0, 0], head); // neck
  part(ICO1, fur, [0, 0, 0], q.skull, [0, 0, 0], head);
  if (kind === "pamela") {
    part(
      ICO1,
      C(q.belly),
      [0, -0.09, 0.15],
      [0.1, 0.12, 0.17],
      [0.25, 0, 0],
      head,
    );
    part(
      ICO0,
      C(q.nose),
      [0, -0.1, 0.31],
      [0.05, 0.035, 0.03],
      [0, 0, 0],
      head,
    );
  } else {
    part(
      ICO1,
      C(q.belly),
      [0, -0.06, 0.17],
      [0.11, 0.09, 0.14],
      [0, 0, 0],
      head,
    );
    part(ICO0, C(q.nose), [0, -0.02, 0.3], [0.05, 0.04, 0.04], [0, 0, 0], head);
    part(
      ICO0,
      C(0xd9828a),
      [0, -0.13, 0.25],
      [0.035, 0.015, 0.05],
      [0.3, 0, 0],
      head,
    ); // tongue
  }
  for (const sx of [-1, 1]) {
    if (q.goatEyes) {
      part(
        ICO1,
        C(0xd9a443),
        [sx * 0.1, 0.05, 0.15],
        [0.042, 0.042, 0.02],
        [0, sx * 0.5, 0],
        head,
      );
      part(
        BOX,
        C(0x221f1d),
        [sx * 0.1, 0.05, 0.168],
        [0.045, 0.012, 0.01],
        [0, sx * 0.5, 0],
        head,
      );
    } else {
      part(
        ICO0,
        C(0x221f1d),
        [sx * 0.09, 0.05, 0.16],
        [0.035, 0.042, 0.025],
        [0, 0, 0],
        head,
      );
      part(
        ICO0,
        C(0xffffff),
        [sx * 0.09 + 0.012, 0.07, 0.18],
        [0.011, 0.011, 0.008],
        [0, 0, 0],
        head,
      );
    }
    if (q.ears === "flop")
      part(
        ICO1,
        C(q.ear),
        [sx * 0.16, 0.0, -0.03],
        [0.06, 0.14, 0.045],
        [0, 0, sx * 0.45],
        head,
      );
    else
      part(
        ICO1,
        C(q.ear),
        [sx * 0.19, 0.04, -0.02],
        [0.12, 0.04, 0.06],
        [0, 0, sx * -0.2],
        head,
      );
    if (q.horns)
      part(
        CONE,
        C(q.horns),
        [sx * 0.07, 0.2, -0.07],
        [0.035, 0.22, 0.035],
        [-0.75, 0, sx * -0.12],
        head,
      );
  }
  if (q.beard)
    part(
      CONE,
      C(q.beard),
      [0, -0.2, 0.16],
      [0.04, 0.13, 0.04],
      [PI - 0.3, 0, 0],
      head,
    );
  if (q.bell)
    part(
      ICO0,
      C(q.bell),
      [0, -0.24, 0.02],
      [0.04, 0.04, 0.04],
      [0, 0, 0],
      head,
    );
  if (q.bandana) {
    part(
      new THREE.TorusGeometry(1, 0.08, 4, 14).rotateX(PI / 2),
      C(q.bandana),
      [0, -0.15, -0.08],
      [0.13, 1, 0.12],
      [0.5, 0, 0],
      head,
    );
    part(
      CONE,
      C(q.bandana),
      [0, -0.21, 0.02],
      [0.1, 0.12, 0.04],
      [PI - 0.7, 0, 0],
      head,
    );
  }
  const tail = new THREE.Bone();
  tail.position.set(0, 0.1, -q.len * 0.95);
  body.add(tail);
  if (kind === "pamela")
    part(CONE, fur, [0, 0.07, -0.02], [0.05, 0.14, 0.04], [-0.5, 0, 0], tail);
  else
    taperTube(
      [
        [0, 0, 0],
        [0, 0.1, -0.1],
        [0, 0.24, -0.14],
        [0, 0.34, -0.1],
      ],
      0.05,
      0.03,
      fur,
      tail,
    );
  const mesh = skinRig(root, [body, head, tail, ...legs]);
  root.scale.setScalar(q.scale * FOLK_SCALE);
  let trick: { t: number; dur: number; name: string } | null = null,
    sitK = 0;
  return {
    root,
    body,
    legs,
    head,
    tail,
    mesh,
    kind,
    phase: 0,
    t: 0,
    // trot (diagonal pairs) at the ground speed (world units/s), stretching into a bounding run; tail wag.
    // o: { sit, happy, look, sniff }
    animate(dt, speed = 0, o = {}) {
      const t = (this.t += dt),
        m = Math.min(1, speed * 1.5),
        g = gait(speed, legLen * root.scale.x, 0.5, 0.9, 5, 10);
      this.phase += dt * g.rate;
      const sw = Math.sin(this.phase) * m,
        sit = (sitK = lerp(
          sitK,
          o.sit && speed < 0.05 ? 1 : 0,
          Math.min(1, dt * 6),
        ));
      leg0.rotation.x = leg3.rotation.x = sw * g.A;
      leg1.rotation.x = leg2.rotation.x = -sw * g.A;
      leg2.rotation.x += sit * -1.3;
      leg3.rotation.x += sit * -1.3;
      leg0.rotation.x += sit * 0.25;
      leg1.rotation.x += sit * 0.25;
      body.position.y =
        hipY +
        Math.abs(Math.sin(this.phase)) * (0.035 + 0.06 * g.run) * m -
        sit * 0.12;
      body.rotation.x = -sit * 0.45;
      head.rotation.x =
        sit * 0.4 +
        Math.sin(this.phase * 2) * 0.05 * m +
        (o.sniff ? 0.45 + Math.sin(t * 9) * 0.08 : 0);
      head.rotation.y = o.look ?? Math.sin(t * 0.6) * 0.35 * (1 - m);
      const wag = o.happy ? 0.7 : 0.25;
      tail.rotation.y = Math.sin(t * (o.happy ? 17 : 5)) * wag;
      body.rotation.z = 0;
      if (trick) {
        trick.t += dt;
        const k = Math.min(1, trick.t / trick.dur);
        if (trick.name === "roll") {
          body.rotation.z = k * PI * 2;
          body.position.y -= Math.sin(k * PI) * 0.15;
        }
        if (trick.name === "bark") {
          head.rotation.x = -Math.abs(Math.sin(k * PI * 3)) * 0.35;
          body.position.y += Math.abs(Math.sin(k * PI * 3)) * 0.04;
        }
        if (trick.name === "hop") {
          body.position.y += Math.sin(k * PI) * 0.35;
        }
        if (k >= 1) trick = null;
      }
    },
    trick(name, dur = name === "roll" ? 0.9 : 0.6) {
      trick = { name, t: 0, dur };
    },
    dispose() {
      root.parent?.remove(root);
      disposeTree(root);
    },
  };
}
