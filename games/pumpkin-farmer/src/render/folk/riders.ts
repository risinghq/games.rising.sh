// Riders: a possum mom's two joeys on her back, a sea otter mom's pup on her chest.
import { makeFolk } from "./biped.js";
import type { Folk } from "./rig.js";

/** A joey riding on its mother: where it sits on her back (`base` is its height) and which one it is. */
export type Joey = Folk & { base: number; i: number };

// The prototype's possum mom with two joeys riding on her back.
export function addJoeys(mom: Folk) {
  const joeys: Joey[] = (
    [
      [-0.2, 0.5, -0.25, 0.35, 0.15],
      [0.21, 0.44, -0.27, -0.35, -0.15],
    ] satisfies [number, number, number, number, number][]
  ).map(([x, y, z, ry, rz], i) => {
    const j = makeFolk("possum", { kid: true, scale: 0.5, nested: true });
    j.root.position.set(x, y, z);
    j.root.rotation.set(0.15, ry, rz);
    j.arms.forEach((a) => (a.rotation.x = -1.3));
    j.legs.forEach((l, k) => (l.rotation.x = -0.5 - k * 0.2));
    mom.body.add(j.root);
    return Object.assign(j, { base: y, i });
  });
  const anim = mom.animate.bind(mom);
  mom.animate = (dt, speed, o) => {
    anim(dt, speed, o);
    for (const j of joeys) {
      j.root.position.y =
        j.base + Math.abs(Math.sin(mom.phase + j.i * 1.3)) * 0.035;
      j.head.rotation.y = Math.sin(mom.t * 1.3 + j.i * 2) * 0.5;
      j.head.rotation.z = Math.sin(mom.t * 2.2 + j.i) * 0.12;
    }
  };
  return Object.assign(mom, { joeys });
}

// A sea otter mom carries her one pup on her chest (SPEC: customer families), cradled in both arms, looking around.
export function addPup(mom: Folk) {
  const p = makeFolk("otter", { kid: true, scale: 0.46, nested: true });
  p.root.position.set(0, 0.42, 0.27);
  p.root.rotation.set(-0.35, 0, 0);
  p.arms.forEach((a) => (a.rotation.x = -1.6));
  p.legs.forEach((l) => (l.rotation.x = -1.2));
  mom.body.add(p.root);
  const anim = mom.animate.bind(mom);
  mom.animate = (dt, speed, o) => {
    anim(dt, speed, { ...o, armsFixed: true });
    for (const [i, a] of mom.arms.entries()) {
      a.rotation.x = -0.95;
      a.rotation.z = (i ? -1 : 1) * -0.55;
    }
    p.root.position.y = 0.42 + Math.abs(Math.sin(mom.phase)) * 0.02;
    p.head.rotation.y = Math.sin(mom.t * 1.1) * 0.45;
  };
  return Object.assign(mom, { pup: p });
}
