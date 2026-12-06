// The harbor seal. Not a biped: a long body (+z the nose) propped up on its front flippers with the head raised, hind
// flippers fanned out behind. Same bones and API as makeFolk (body, head, tail, legs = hind flippers, arms = front
// flippers), so accessories, portraits and the farmer's animations all work. It moves like a caterpillar: hunch (the
// back arches, the rear draws up), then lunge (the chest lifts and the body stretches forward onto the flippers), a
// flump a step. The body is dappled with the coat's spots, scattered over the ellipsoids by a fixed seed (every seal
// of a coat alike).
import * as THREE from "three";
import { PI, rng, part, disposeTree, ICO0, ICO1 } from "../kit.js";
import type { V3 } from "../kit.js";
import { wear } from "./accessories.js";
import { FOLK_SCALE, eyes, randomStart } from "./rig.js";
import type { Folk, FolkOpts } from "./rig.js";
import { skinRig, pair } from "./skinning.js";
import type { Look, Mat } from "./species/index.js";

const FLUMP = {
  chest: [
    [0, 0.5, 0.14],
    [0.3, 0.36, 0.3],
    [-0.35, 0, 0],
  ],
  neck: [
    [0, 0.8, 0.22],
    [0.23, 0.2, 0.22],
    [0, 0, 0],
  ],
  torso: [
    [0, 0.3, -0.32],
    [0.33, 0.28, 0.5],
    [0.08, 0, 0],
  ],
  rear: [
    [0, 0.19, -0.82],
    [0.2, 0.16, 0.32],
    [0.18, 0, 0],
  ],
} satisfies Record<string, [V3, V3, V3]>;
export function makeFlumper(
  species: string,
  sp: Look,
  opts: FolkOpts,
  c: Mat,
): Folk {
  const { kid = false, nested = false } = opts;
  const root = new THREE.Group(),
    body = new THREE.Bone();
  root.add(body);
  root.name = species;
  const fur = c(sp.fur),
    belly = c(sp.belly ?? sp.fur),
    flip = c(sp.limb ?? sp.fur);
  for (const [p, sc, r] of Object.values(FLUMP))
    part(ICO1, fur, p, sc, r, body);
  part(ICO1, belly, [0, 0.17, -0.12], [0.27, 0.14, 0.55], [0, 0, 0], body);
  part(ICO1, belly, [0, 0.42, 0.3], [0.2, 0.25, 0.14], [-0.35, 0, 0], body);
  const head = new THREE.Bone();
  head.position.set(0, 1.02, 0.28);
  body.add(head);
  const skull = sp.skull ?? [0.34, 0.31, 0.32];
  part(ICO1, c(sp.headC ?? sp.fur), [0, 0, 0], skull, [0, 0, 0], head);
  sp.face(head, c, sp);
  eyes(head, sp, c);
  // spots: on the body's upper half and the head's crown, never over the eyes
  if (sp.spots) {
    const r = rng(4242),
      spot = c(sp.spot ?? 0),
      P = [FLUMP.chest, FLUMP.torso, FLUMP.torso, FLUMP.rear, FLUMP.neck];
    for (let i = 0; i < sp.spots; i++) {
      const [[cx, cy, cz], [rx, ry, rz]] = P[i % P.length] ?? FLUMP.chest,
        a = r.rand() * PI * 2,
        u = r.rand() * 0.95 - 0.25;
      const q = Math.sqrt(1 - u * u),
        k = 0.97,
        sz = (0.025 + r.rand() * 0.035) * (sp.spotS ?? 1);
      part(
        ICO0,
        spot,
        [
          cx + Math.cos(a) * q * rx * k,
          cy + u * ry * k,
          cz + Math.sin(a) * q * rz * k,
        ],
        [sz, sz * 0.7, sz],
        [r.rand(), r.rand(), 0],
        body,
      );
    }
    for (let i = 0; i < Math.round(sp.spots / 8); i++) {
      const a = r.rand() * PI * 2,
        u = 0.35 + r.rand() * 0.6,
        q = Math.sqrt(1 - u * u),
        sz = 0.02 + r.rand() * 0.025;
      if (Math.sin(a) > 0.55 && u < 0.6) continue; // keep the face clear
      part(
        ICO0,
        spot,
        [
          Math.cos(a) * q * skull[0] * 0.97,
          u * skull[1] * 0.97,
          Math.sin(a) * q * skull[2] * 0.97,
        ],
        [sz, sz * 0.7, sz],
        [0, 0, 0],
        head,
      );
    }
  }
  // front flippers (arms): planted forward of the chest; hind flippers (legs): fanned out behind, toes up a little
  const hips: THREE.Bone[] = [],
    shoulders: THREE.Bone[] = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Bone();
    sh.position.set(sx * 0.25, 0.34, 0.22);
    sh.rotation.z = sx * 0.3;
    body.add(sh);
    part(
      ICO1,
      flip,
      [sx * 0.03, -0.16, 0.06],
      [0.06, 0.2, 0.12],
      [0.35, 0, 0],
      sh,
    );
    shoulders.push(sh);
    const hip = new THREE.Bone();
    hip.position.set(sx * 0.07, 0.15, -1.06);
    body.add(hip);
    part(
      ICO1,
      flip,
      [sx * 0.05, 0.02, -0.17],
      [0.1, 0.035, 0.2],
      [-0.25, sx * 0.4, 0],
      hip,
    );
    hips.push(hip);
  }
  const legs = pair(hips),
    arms = pair(shoulders),
    [armL, armR] = arms;
  const tail = new THREE.Bone();
  tail.position.set(0, 0.15, -1.05);
  body.add(tail);
  wear(
    { root, body, head, hips: legs, shoulders: arms, sp, top: skull[1] },
    opts.accessories,
  );
  const mesh = skinRig(root, [body, head, tail, ...legs, ...arms]);
  if (kid) head.scale.setScalar(1.18);
  root.scale.setScalar(
    (opts.scale ?? (kid ? 0.55 : 1)) * (nested ? 1 : FOLK_SCALE),
  );
  const rig: Folk = {
    root,
    body,
    legs,
    arms,
    head,
    tail,
    mesh,
    species,
    kid,
    phase: randomStart(),
    t: randomStart(),
    // a flump every 0.6 model units walked (scaled): hunch then lunge; opts as makeFolk (wave lifts a front flipper,
    // cheer both, hop a little belly-bounce, pull leans into it, nod, look)
    animate(dt, speed = 0, o = {}) {
      this.t += dt;
      const t = this.t,
        m = Math.min(1, speed * 2),
        stride = 0.6 * root.scale.x;
      this.phase += speed > 1e-3 ? (dt * PI * speed) / stride : 0;
      const sw = Math.sin(this.phase) * m,
        lunge = Math.max(0, sw),
        hunch = Math.max(0, -sw);
      const hop = o.hop ? Math.abs(Math.sin(t * 9)) * 0.1 : 0;
      body.rotation.x = -lunge * 0.16 + hunch * 0.06 + (o.pull ? -0.12 * m : 0);
      body.position.y = lunge * 0.07 + hop;
      body.scale.set(1, 1 + hunch * 0.1, 1 - hunch * 0.1 + lunge * 0.04);
      body.position.z = hunch * 0.06;
      for (const [i, a] of arms.entries()) {
        a.rotation.x = -lunge * 0.7 + hunch * 0.25;
        a.rotation.z = (i ? 1 : -1) * -0.3;
      }
      if (o.cheer) {
        armL.rotation.x = armR.rotation.x = -1.6 + Math.sin(t * 14) * 0.3;
      } else if (o.wave) {
        armR.rotation.x = -1.5;
        armR.rotation.z = 0.5 + Math.sin(t * 11) * 0.4;
      }
      legs.forEach((l, i) => {
        l.rotation.x = hunch * 0.5 - lunge * 0.15;
        l.rotation.y = (i ? 1 : -1) * Math.sin(t * 1.4) * 0.12 * (1 - m);
      });
      head.rotation.x =
        lunge * 0.18 - hunch * 0.05 + (o.nod ? Math.sin(t * 8) * 0.15 : 0);
      head.rotation.y =
        o.look ?? Math.sin(t * 0.6 + this.phase * 0.05) * 0.35 * (1 - m);
      head.rotation.z = Math.sin(t * 0.9) * 0.06 * (1 - m); // the quizzical harbor-seal head tilt
    },
    dispose() {
      root.parent?.remove(root);
      disposeTree(root);
    },
  };
  return rig;
}
