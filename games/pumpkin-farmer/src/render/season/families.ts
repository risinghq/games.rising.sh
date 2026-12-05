// The families on foot, from the instanced crowd: gliding at their true speed between the sim's once-a-tick positions,
// bobbing a step at a time. Kids trail mom (skunk kits in single file, possum joeys ride on mom, seal pups flump
// alongside), keep up with a hop, scamper off to the hay fort while mom waits in line, and hop when they get what they
// wanted. What each family has picked is visible: a pumpkin in their arms, in their wagon, in a pelican's pouch.
import * as THREE from "three";
import { lerp, damp, glide, Glider } from "../kit.js";
import { PLACES, ROAD } from "../../sim/layout.js";
import type { Family, Season } from "../../sim/state.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import { WATER, turn } from "./constants.js";
import type { Pools } from "./pools.js";

type Crowd = ReturnType<Kit["folk"]["createCrowd"]>;

// gaits: the crowd's bob is one step (pi of phase) per 0.75 world units walked, a kid's hop one per 0.9
const PH_STEP = Math.PI / 0.75,
  PH_HOP = Math.PI / 0.9,
  SCAMPER = 4.5; // a kid running to the fort and back, u/s at 1x
// the kerb (z): between the stand side's verge, where families wait for their ride, and the patch's front, where they
// step out of it; the line at the till (z -6.05) is not the kerb
const KERB: [number, number] = [ROAD.zStand - 0.9, ROAD.z + 1.1];
const SEAL_COATS = 5;

interface KidDisp {
  x: number;
  z: number;
  ph: number;
  v: number;
  dist: number;
}
export interface FamDisp {
  x: number;
  z: number;
  h: number;
  ph: number;
  v: number;
  g: Glider;
  dist: number;
  k: KidDisp[];
  hop: number;
  seen: boolean;
}

const coatOf = (f: { species: string; id: number }) =>
  f.species === "seal" ? ((f.id * 2654435761) >>> 0) % SEAL_COATS : 0; // per family
const famOf = (se: Season, id: number) => se.families.find((f) => f.id === id);
const newKid = (x: number, z: number): KidDisp => ({
  x,
  z,
  ph: Math.random() * 3,
  v: 0,
  dist: 0,
});

// kids running between the queue and the hay fort go round the stand's north-west corner, not through the stand
const [SX0 = 0, SZ0 = 0, SX1 = 0, SZ1 = 0] = PLACES.stand.rect,
  STAND_NW = { x: SX0 - 0.35, z: SZ1 + 0.3 };
function aroundStand(x: number, z: number, tx: number, tz: number) {
  for (let k = 1; k < 8; k++) {
    const px = x + ((tx - x) * k) / 8,
      pz = z + ((tz - z) * k) / 8;
    if (px > SX0 - 0.2 && px < SX1 + 0.2 && pz > SZ0 - 0.2 && pz < SZ1 + 0.2)
      return STAND_NW;
  }
  return null;
}

// Where kid i heads: behind mom (skunk kits single file, seal pups alongside her long body, the others side by side),
// or the hay fort, by way of the stand's corner when the stand is in the way.
function kidTarget(
  f: Family,
  d: FamDisp,
  i: number,
  kd: KidDisp,
  fort: boolean,
) {
  const single = f.species === "skunk",
    seal = f.species === "seal";
  const back = single ? 0.75 + i * 0.6 : seal ? 0.35 : 0.7,
    side = single ? 0 : (i ? -1 : 1) * (seal ? 0.8 : 0.42);
  let tx = d.x - Math.sin(d.h) * back + Math.cos(d.h) * side,
    tz = d.z - Math.cos(d.h) * back - Math.sin(d.h) * side;
  if (fort) {
    tx = PLACES.hayfort.x + (i ? 0.5 : -0.5);
    tz = PLACES.hayfort.z + 0.2;
  }
  const via =
    Math.hypot(tx - kd.x, tz - kd.z) > 2
      ? aroundStand(kd.x, kd.z, tx, tz)
      : null;
  return via ?? { x: tx, z: tz };
}

// Moves a kid toward (tx, tz): straight there when it's far off, else a scamper that keeps up with mom's pace.
function stepKid(
  kd: KidDisp,
  tx: number,
  tz: number,
  d: FamDisp,
  dt: number,
  gdt: number,
) {
  const dx = tx - kd.x,
    dz = tz - kd.z,
    dist = Math.hypot(dx, dz);
  let moved = 0;
  if (dist > 12) {
    kd.x = tx;
    kd.z = tz;
  } else if (dist > 1e-3) {
    moved = Math.min(dist, SCAMPER * gdt, dist * 6 * gdt + d.v * 0.5 * dt);
    kd.x += (dx / dist) * moved;
    kd.z += (dz / dist) * moved;
    kd.dist += moved;
  }
  kd.v = lerp(kd.v, dt > 0 ? moved / dt : 0, damp(dt, 14));
  return { dx, dz, dist, moved };
}

const kidHappy = (f: Family, d: FamDisp, fort: boolean, dist: number) =>
  d.hop > 0 ||
  f.state === "in" ||
  (fort && dist < 0.3) ||
  f.state === "toddler";

export function createFamilies(
  K: Kit,
  crowd: Crowd,
  pools: Pools,
  cap: number,
) {
  const { putPump, putRoll, putPouch, putWagon } = pools;
  const H = K.world.heightAt;
  const disp = new Map<number, FamDisp>();
  const shown = new Set<number>(); // families drawn (the phone's cap)
  const frustum = new THREE.Frustum(),
    view = new THREE.Matrix4(),
    probe = new THREE.Vector3();

  // A seal swims with just her head out of the water: how deep it is under her decides how far she's sunk.
  function swimY(
    x: number,
    z: number,
    kid: boolean,
  ): { y: number | undefined; wet: number } {
    const g = H(x, z),
      wet = Math.min(1, Math.max(0, (WATER - g) / 0.3)); // the sea floor is only 0.35 under
    return {
      y: wet ? lerp(g, WATER - (kid ? 0.5 : 0.95), wet) : undefined,
      wet,
    };
  }

  // A family's drawn position glides between the sim's ticks; its speed, heading and walking phase come from what was
  // actually drawn, so the bob keeps time with the ground at 1x, 2x or in bullet time. (Riding in a car, it isn't drawn.)
  function follow(
    f: Family,
    dt: number,
    gdt: number,
    key: number,
    acc: number,
  ): FamDisp {
    let d = disp.get(f.id);
    if (!d) {
      d = {
        x: f.x,
        z: f.z,
        h: f.heading,
        ph: Math.random() * 6,
        v: 0,
        g: new Glider(),
        dist: 0,
        k: [newKid(f.x, f.z), newKid(f.x, f.z)],
        hop: 0,
        seen: false,
      };
      disp.set(f.id, d);
    }
    const px = d.x,
      pz = d.z;
    glide(d.g, f.x, f.z, key, acc);
    d.x = d.g.x;
    d.z = d.g.z;
    const mx = d.x - px,
      mz = d.z - pz,
      m = Math.hypot(mx, mz),
      jump = m > 3;
    if (!jump) d.v = lerp(d.v, dt > 0 ? m / dt : 0, damp(dt, 14));
    if (m > 1e-4 && !jump) {
      d.h = turn(d.h, Math.atan2(mx, mz), damp(gdt, 12));
      d.ph += m * PH_STEP;
      d.dist += m;
    } else if (f.heading != null && f.state !== "car")
      d.h = turn(d.h, f.heading, damp(gdt, 4));
    d.seen = true;
    return d;
  }

  // Who is drawn (the phone draws at most `cap` families on foot): a family keeps its place until it gets in its car
  // (or vanishes into the corn); a newcomer only takes a free place where nobody sees it pop in: stepping out of its car,
  // at the kerb, or off screen. So on a heat wave nobody blinks in or out mid-field.
  function chooseShown(se: Season) {
    for (const id of shown) {
      const f = famOf(se, id);
      if (!f || f.state === "car" || f.state === "maze") shown.delete(id);
    }
    if (shown.size >= cap) return;
    frustum.setFromProjectionMatrix(
      view.multiplyMatrices(
        K.cam.active.projectionMatrix,
        K.cam.active.matrixWorldInverse,
      ),
    );
    for (const f of se.families) {
      if (shown.size >= cap) break;
      if (shown.has(f.id) || f.state === "car" || f.state === "maze") continue;
      if (
        (f.z < KERB[1] && f.z > KERB[0]) ||
        !frustum.containsPoint(probe.set(f.x, 0.6, f.z))
      )
        shown.add(f.id);
    }
  }

  // Kids: possum joeys ride on mom, a sea otter's pup on her chest (in her geometry; the pup's mini sits on mom's tummy);
  // skunk kits single file; others side by side behind. They keep up with a hop, scamper up the hay fort while mom waits
  // in line (f.fort 2) and back, and hop for joy with a pumpkin. dt: real seconds; gdt: game seconds.
  function drawKids(f: Family, d: FamDisp, dt: number, gdt: number) {
    if (f.species === "otter") return drawOtterPup(f, d);
    if (f.species === "possum" && !f.carpool) return;
    const fort = f.fort === 2 || f.state === "fort";
    for (let i = 0; i < f.kids.length; i++) {
      while (d.k.length <= i) d.k.push(newKid(d.x, d.z));
      const kd = d.k[i];
      if (kd) drawKid(f, d, i, kd, fort, dt, gdt);
    }
  }
  function drawOtterPup(f: Family, d: FamDisp) {
    const kid0 = f.kids[0];
    if (kid0?.got && kid0.v)
      putPump(
        d.x + Math.sin(d.h) * 0.42,
        0.62,
        d.z + Math.cos(d.h) * 0.42,
        kid0.v,
        0.7,
      );
  }
  function drawKid(
    f: Family,
    d: FamDisp,
    i: number,
    kd: KidDisp,
    fort: boolean,
    dt: number,
    gdt: number,
  ) {
    const to = kidTarget(f, d, i, kd, fort),
      st = stepKid(kd, to.x, to.z, d, dt, gdt);
    const going = kd.v > 0.4,
      happy = kidHappy(f, d, fort, st.dist);
    kd.ph += going ? st.moved * PH_HOP : happy ? gdt * 8 : 0;
    const ky = going && st.dist > 0.05 ? Math.atan2(st.dx, st.dz) : d.h;
    putKid(f, kd, i, ky, going, happy);
    const kw = f.kids[i];
    if (kw?.got && kw.v) putKidPick(f, kd, kw.v, ky, d.h);
  }
  function putKid(
    f: Family,
    kd: KidDisp,
    i: number,
    ky: number,
    going: boolean,
    happy: boolean,
  ) {
    if (f.species !== "seal") {
      crowd.put(f.species, true, kd.x, kd.z, ky, kd.ph + i, kd.v * 0.4, {
        hop: going || happy,
      });
      return;
    }
    const sw = swimY(kd.x, kd.z, true);
    crowd.put(
      f.species,
      true,
      kd.x,
      kd.z,
      ky,
      kd.ph + i,
      sw.wet > 0.5 ? 0 : kd.v * 0.4,
      { coat: coatOf(f), y: sw.y, noBlob: sw.wet > 0, hop: !going && happy },
    );
  }
  // A seal pup noses its pumpkin along ahead of it; the others carry theirs.
  function putKidPick(
    f: Family,
    kd: KidDisp,
    v: string,
    ky: number,
    yaw: number,
  ) {
    if (f.species === "seal")
      putRoll(
        kd.x + Math.sin(ky) * 0.62,
        kd.z + Math.cos(ky) * 0.62,
        v,
        0.8,
        ky,
        kd.dist,
      );
    else
      putPump(
        kd.x + Math.sin(yaw) * 0.18,
        0.42,
        kd.z + Math.cos(yaw) * 0.18,
        v,
        0.8,
      );
  }

  // What they've picked: in the wagon, else in mom's arms (or her pouch, her armpit, ahead of her on the sand).
  function drawCart(f: Family, d: FamDisp) {
    const sp = f.species,
      yaw = d.h,
      fwx = Math.sin(yaw),
      fwz = Math.cos(yaw),
      sdx = Math.cos(yaw),
      sdz = -Math.sin(yaw);
    const big = f.cart.filter((c) => !c.kid),
      b = big[0];
    if (f.wagon) {
      const wx = d.x - fwx * 1.0,
        wz = d.z - fwz * 1.0;
      putWagon(wx, wz, yaw + Math.PI / 2);
      big
        .slice(0, 3)
        .forEach((c, i) =>
          putPump(
            wx + sdx * (i - 1) * 0.22,
            0.62,
            wz + sdz * (i - 1) * 0.22,
            c.v,
            0.75,
          ),
        );
    } else if (!b) return;
    else if (sp === "pelican") putPouch(d.x, d.z, yaw, b.v);
    else if (sp === "seal")
      big.slice(0, 2).forEach((c, i, a) => {
        // nosed along ahead of her
        const sd = (i - (a.length - 1) / 2) * 0.5;
        putRoll(
          d.x + fwx * 1.1 + sdx * sd,
          d.z + fwz * 1.1 + sdz * sd,
          c.v,
          0.85,
          yaw,
          d.dist,
        );
      });
    else if (sp === "otter")
      putPump(
        d.x + sdx * 0.36 + fwx * 0.1,
        0.6,
        d.z + sdz * 0.36 + fwz * 0.1,
        b.v,
        0.75,
      );
    else putPump(d.x + fwx * 0.36, 0.78, d.z + fwz * 0.36, b.v, 0.85);
  }

  function drawFamily(f: Family, d: FamDisp, dt: number, gdt: number) {
    if (f.state === "maze") return; // lost in the corn
    const sp = f.species,
      seal = sp === "seal",
      coat = coatOf(f),
      sw = seal ? swimY(d.x, d.z, false) : null;
    const speed = f.state === "pick" ? 0 : d.v * 0.4;
    d.hop = Math.max(0, d.hop - dt);
    if (f.kids.some((k) => k.hop)) d.hop = 1.2;
    crowd.put(
      sp,
      false,
      d.x,
      d.z,
      d.h,
      d.ph,
      (sw?.wet ?? 0) > 0.5 ? 0 : speed,
      seal
        ? { coat, y: sw?.y, noBlob: (sw?.wet ?? 0) > 0 }
        : f.state === "pick"
          ? { waddle: 0.05 }
          : {},
    );
    drawKids(f, d, dt, gdt);
    drawCart(f, d);
  }

  return {
    disp,
    shown,
    draw(s: State, dt: number, gdt: number, key: number, acc: number) {
      const se = s.season;
      for (const d of disp.values()) d.seen = false;
      chooseShown(se);
      for (const f of se.families) {
        const d = follow(f, dt, gdt, key, acc);
        if (shown.has(f.id)) drawFamily(f, d, dt, gdt);
        else
          for (const kd of d.k) {
            kd.x = d.x;
            kd.z = d.z;
            kd.v = 0;
          } // (undrawn: its kids stay with it, ready to be drawn)
      }
      for (const [id, d] of disp) if (!d.seen) disp.delete(id);
    },
    clear() {
      disp.clear();
      shown.clear();
    },
  };
}
