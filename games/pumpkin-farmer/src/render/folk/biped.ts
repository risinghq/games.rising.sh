// The biped rig: legs, arms, a head, a tail and one baked mesh. Seals take the flumper instead.
import * as THREE from "three";
import { gait, C, part, disposeTree, ICO0, ICO1, CYL } from "../kit.js";
import { wear } from "./accessories.js";
import { makeFlumper } from "./flumper.js";
import { FOLK_SCALE, eyes, greyed, randomStart } from "./rig.js";
import type { Folk, FolkOpts } from "./rig.js";
import { skinRig, pair } from "./skinning.js";
import { SPECIES, resolveLook, speciesOf } from "./species/index.js";
import type { Mat, Species } from "./species/index.js";

export function makeFolk(species = "possum", opts: FolkOpts = {}): Folk {
  const base0: Species = speciesOf(species) ?? SPECIES.possum;
  const sp = resolveLook(
    { ...base0, ...base0.coats?.[opts.coat ?? 0], ...opts.colors },
    species,
  );
  const { kid = false, nested = false, grey = 0 } = opts;
  const c: Mat = (hex) => C(greyed(hex, grey));
  if (sp.flump) return makeFlumper(species, sp, opts, c);
  const root = new THREE.Group(),
    body = new THREE.Bone();
  root.add(body);
  root.name = species;
  const fur = c(sp.fur),
    belly = c(sp.belly ?? sp.fur),
    limbM = c(sp.limb ?? sp.fur),
    footM = c(sp.foot ?? sp.limb ?? sp.fur);
  const hips: THREE.Bone[] = [],
    shoulders: THREE.Bone[] = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Bone();
    hip.position.set(sx * 0.13, 0.34, 0);
    root.add(hip);
    part(CYL, limbM, [0, -0.15, 0], [0.085, 0.3, 0.085], [0, 0, 0], hip);
    part(
      ICO0,
      footM,
      [0, -0.31, 0.06],
      sp.webbed ? [0.15, 0.05, 0.2] : [0.1, 0.07, 0.15],
      [0, 0, 0],
      hip,
    );
    hips.push(hip);
    const sh = new THREE.Bone();
    sh.position.set(sx * 0.27, 0.76, 0);
    sh.rotation.z = sx * 0.25;
    body.add(sh);
    if (sp.wing)
      part(
        ICO1,
        c(sp.wing),
        [sx * 0.02, -0.17, -0.02],
        [0.07, 0.25, 0.17],
        [0, 0, 0],
        sh,
      );
    else {
      part(CYL, limbM, [0, -0.14, 0], [0.065, 0.28, 0.065], [0, 0, 0], sh);
      part(ICO0, footM, [0, -0.3, 0], [0.075, 0.075, 0.075], [0, 0, 0], sh);
    }
    shoulders.push(sh);
  }
  const legs = pair(hips),
    arms = pair(shoulders),
    [legL, legR] = legs,
    [armL, armR] = arms;
  part(ICO1, fur, [0, 0.58, 0], [0.3, 0.32, 0.26], [0, 0, 0], body);
  part(ICO1, belly, [0, 0.55, 0.1], [0.21, 0.24, 0.18], [0, 0, 0], body);
  const head = new THREE.Bone();
  head.position.set(0, 1.08, 0.02);
  body.add(head);
  const skull = sp.skull ?? [0.34, 0.31, 0.32];
  part(ICO1, c(sp.headC ?? sp.fur), [0, 0, 0], skull, [0, 0, 0], head);
  sp.face(head, c, sp);
  eyes(head, sp, c);
  const tail = new THREE.Bone();
  tail.position.set(0, 0.42, -0.22);
  body.add(tail);
  sp.tail?.(tail, c, sp);
  sp.back?.(body, c, sp);
  wear(
    { root, body, head, hips: legs, shoulders: arms, sp, top: skull[1] },
    opts.accessories,
  );
  const mesh = skinRig(root, [body, head, tail, ...legs, ...arms]);
  if (kid) {
    head.scale.setScalar(1.18);
    head.position.y = 1.02;
  }
  root.scale.setScalar(
    (opts.scale ?? sp.scale ?? (kid ? 0.55 : 1)) * (nested ? 1 : FOLK_SCALE),
  );
  const base = { legY: 0.34 };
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
    // speed: ground speed in world units/s; the stride keeps the feet on the ground (kit.gait), and a run leans in,
    // swings wider and bounces. opts: waddle (amplitude), hop, look (head yaw), wave, cheer, armsFixed, pull (hauling a
    // loaded wagon: a shorter, heavier stride that never breaks into a run, leaning into it, a hand back on the handle)
    animate(dt, speed = 0, o = {}) {
      this.t += dt;
      const L = base.legY * root.scale.x,
        t = this.t,
        m = Math.min(1, speed * 2);
      // hauling: a long, deliberate walking stride (a wide swing, the reach of a lunge, no flight), so a 4.2 u/s haul
      // steps about as often as a family's stroll (~5 a second) and reads as a heavy walk, not a run or a shuffle
      const g = o.pull
        ? {
            A: 0.95,
            run: 0,
            rate:
              speed > 1e-3
                ? (Math.PI * speed) / (2 * L * Math.sin(0.95) * 1.4)
                : 0,
          }
        : gait(speed, L);
      this.phase += dt * g.rate;
      const sw = Math.sin(this.phase) * m;
      legL.rotation.x = sw * g.A;
      legR.rotation.x = -sw * g.A;
      const arm = 0.6 + 0.5 * g.run;
      if (o.cheer) {
        armL.rotation.x = armR.rotation.x = -2.7 + Math.sin(t * 14) * 0.25;
      } else if (o.wave) {
        armL.rotation.x = -sw * arm;
        armR.rotation.x = -2.6;
        armR.rotation.z = 0.25 + Math.sin(t * 11) * 0.35;
      } else if (o.pull) {
        armL.rotation.x = -sw * 0.5;
        armR.rotation.x = 0.75;
        armR.rotation.z = 0.15;
      } else if (!o.armsFixed) {
        armL.rotation.x = -sw * arm;
        armR.rotation.x = sw * arm;
        armR.rotation.z = 0.25;
      }
      const hop = o.hop ? Math.abs(Math.sin(t * 9)) * 0.16 : 0;
      body.position.y =
        Math.abs(Math.sin(this.phase)) * (0.05 + 0.07 * g.run) * m + hop;
      legL.position.y = legR.position.y = base.legY + hop;
      body.rotation.x = o.pull ? 0.3 * m : 0.16 * g.run;
      body.rotation.z =
        Math.sin(this.phase) *
        (o.waddle ?? sp.waddle ?? 0.04) *
        m *
        (1 - 0.5 * g.run);
      head.rotation.y =
        o.look ??
        Math.sin(t * 0.7 + this.phase * 0.05) * 0.3 * (1 - Math.min(1, speed));
      head.rotation.x = o.nod ? Math.sin(t * 8) * 0.15 : 0;
      tail.rotation.y = Math.sin(t * 2.1 + this.phase * 0.5) * 0.2;
      body.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * (1 - m);
    },
    dispose() {
      root.parent?.remove(root);
      disposeTree(root);
    },
  };
  return rig;
}
