// The instanced meshes the crowd's world shares: cars (+x is the nose), wagons, carried pumpkins and pelican pouches.
// Every frame starts with begin(), puts what is visible, and ends with finish().
import * as THREE from "three";
import { BOX, PG, PM, M, VC, VARIETY } from "../kit.js";
import { own } from "../../sim/util.js";
import type { Kit } from "../types.js";
import { VCOL, WATER } from "./constants.js";
import { build, WHEELS } from "./geometry.js";

const CARS = 48,
  WAGONS = 28,
  PUMPS = 80,
  SACS = 24;
// A pelican's pumpkin rides in her pouch (design §7: pelicans never need a wagon): a sagging, stretched sack under the
// bill, open at the top so the pumpkin peeks out. Placed in crowd-model space: the pouch runs 0.3-0.95 ahead, 1.07-1.25 up.
const POUCH = {
  fwd: 0.74,
  y: 1.0,
  sag: [0.33, 0.3, 0.4] satisfies [number, number, number],
  pumpY: 0.8,
  pumpS: 1.1,
};

function instanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  n: number,
  root: THREE.Group,
  receiveShadow: boolean,
) {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.count = 0;
  im.frustumCulled = false;
  im.castShadow = false;
  im.receiveShadow = receiveShadow;
  root.add(im);
  return im;
}

export function createPools(root: THREE.Group, world: Kit["world"]) {
  // A car is 1.5 long and 0.7 wide over its wheels, so two side by side in the road's lanes (0.9 apart) clear each
  // other in the bends too.
  const carGeo = build([
    [BOX, 0xffffff, [0, 0.36, 0], [1.5, 0.42, 0.64]],
    [BOX, 0x5d6b74, [-0.1, 0.72, 0], [0.82, 0.34, 0.58]],
    [BOX, 0xf3efe2, [0.76, 0.36, 0.2], [0.03, 0.1, 0.13]],
    [BOX, 0xf3efe2, [0.76, 0.36, -0.2], [0.03, 0.1, 0.13]],
    ...WHEELS(0.48, 0.3, 0.17, 0.1),
  ]);
  const wagonGeo = build([
    [BOX, 0xa6574a, [0, 0.38, 0], [0.9, 0.26, 0.56]],
    [BOX, 0x6e4a3a, [0.62, 0.42, 0], [0.4, 0.04, 0.04]],
    ...WHEELS(0.3, 0.27, 0.15, 0.06),
  ]);
  // PM carries Marlene's fog patch: a plain material gets three's first-person depth fog and draws fog-white from above
  const pumpMat = PM(0xffffff);
  const sacGeo = new THREE.SphereGeometry(
    1,
    10,
    6,
    0,
    Math.PI * 2,
    Math.PI * 0.42,
    Math.PI * 0.58,
  );
  const sacMat = M(0xd29a76, { side: THREE.DoubleSide });
  const cars = instanced(carGeo, VC, CARS, root, true);
  const wagons = instanced(wagonGeo, VC, WAGONS, root, true);
  const pumps = instanced(PG, pumpMat, PUMPS, root, false);
  const sacs = instanced(sacGeo, sacMat, SACS, root, false);
  const white = new THREE.Color(0xffffff),
    orange = new THREE.Color(0xe0843a);
  for (let i = 0; i < PUMPS; i++) pumps.setColorAt(i, orange);
  for (let i = 0; i < CARS; i++) cars.setColorAt(i, white);

  const M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    EC = new THREE.Euler(0, 0, 0, "YZX");
  const P = new THREE.Vector3(),
    SC = new THREE.Vector3(),
    COL = new THREE.Color(),
    AX = new THREE.Vector3();
  let nCar = 0,
    nWag = 0,
    nPump = 0,
    nSac = 0;
  const H = world.heightAt;

  // a car sits on the ground under its wheels: level on the land, pitched and rolled with the beach's slope
  function putCar(x: number, z: number, yaw: number, hex: number, lift = 0) {
    if (nCar >= CARS) return;
    const fx = Math.cos(yaw) * 0.5,
      fz = -Math.sin(yaw) * 0.5,
      sx = -fz * 0.8,
      sz = fx * 0.8; // half a wheelbase; half a track
    const hf = H(x + fx, z + fz),
      hb = H(x - fx, z - fz),
      hr = H(x + sx, z + sz),
      hl = H(x - sx, z - sz);
    EC.set(Math.atan2(hl - hr, 1.2), yaw, Math.atan2(hf - hb, 1));
    cars.setMatrixAt(
      nCar,
      M4.compose(
        P.set(x, (hf + hb + hr + hl) / 4 + lift, z),
        Q.setFromEuler(EC),
        SC.set(1, 1, 1),
      ),
    );
    cars.setColorAt(nCar++, COL.setHex(hex));
  }
  function putWagon(x: number, z: number, yaw: number) {
    if (nWag >= WAGONS) return;
    E.set(0, yaw, 0);
    wagons.setMatrixAt(
      nWag++,
      M4.compose(P.set(x, H(x, z), z), Q.setFromEuler(E), SC.set(1, 1, 1)),
    );
  }
  function putPump(x: number, y: number, z: number, v: string, s = 1) {
    if (nPump >= PUMPS) return;
    const r = (v === "mini" ? 0.14 : 0.24) * s,
      sy = own(VARIETY, v)?.sy ?? 1;
    pumps.setMatrixAt(
      nPump,
      M4.compose(P.set(x, H(x, z) + y, z), Q.identity(), SC.set(r, r * sy, r)),
    );
    pumps.setColorAt(nPump++, COL.setHex(VCOL[v] || 0xe0843a));
  }
  // A harbor seal noses her pumpkins along in front of her (and her pups their minis): on the ground, rolling with the
  // distance walked about the axis across her heading; out past the water's edge they float.
  function putRoll(
    x: number,
    z: number,
    v: string,
    s: number,
    yaw: number,
    dist: number,
  ) {
    if (nPump >= PUMPS) return;
    const r = (v === "mini" ? 0.14 : 0.24) * s,
      sy = own(VARIETY, v)?.sy ?? 1,
      g = H(x, z);
    const y =
      g < WATER - 0.05
        ? WATER - r * sy * 0.35 + Math.sin(dist * 3 + x) * 0.02
        : g + r * sy;
    Q.setFromAxisAngle(AX.set(Math.cos(yaw), 0, -Math.sin(yaw)), dist / r);
    pumps.setMatrixAt(
      nPump,
      M4.compose(P.set(x, y, z), Q, SC.set(r, r * sy, r)),
    );
    pumps.setColorAt(nPump++, COL.setHex(VCOL[v] || 0xe0843a));
  }
  function putPouch(x: number, z: number, yaw: number, v: string) {
    if (nSac >= SACS) return;
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      h = H(x, z),
      mini = v === "mini";
    const k = mini ? 0.8 : 1,
      [sx, sy, sz] = POUCH.sag;
    E.set(0, yaw, 0);
    sacs.setMatrixAt(
      nSac++,
      M4.compose(
        P.set(x + fx * POUCH.fwd, h + POUCH.y, z + fz * POUCH.fwd),
        Q.setFromEuler(E),
        SC.set(sx * k, sy * k, sz * k),
      ),
    );
    putPump(
      x + fx * (POUCH.fwd + 0.02),
      POUCH.pumpY + (mini ? 0.06 : 0),
      z + fz * (POUCH.fwd + 0.02),
      v,
      mini ? 0.75 : POUCH.pumpS,
    );
  }

  return {
    putCar,
    putWagon,
    putPump,
    putRoll,
    putPouch,
    /** Pumpkins in arms and wagons switch to their far-off twin with the patch's. */
    setPumpGeometry(geo: THREE.BufferGeometry) {
      pumps.geometry = geo;
    },
    begin() {
      nCar = 0;
      nWag = 0;
      nPump = 0;
      nSac = 0;
    },
    finish() {
      cars.count = nCar;
      cars.instanceMatrix.needsUpdate = true;
      if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
      cars.visible = nCar > 0;
      wagons.count = nWag;
      wagons.instanceMatrix.needsUpdate = true;
      wagons.visible = nWag > 0;
      pumps.count = nPump;
      pumps.instanceMatrix.needsUpdate = true;
      if (pumps.instanceColor) pumps.instanceColor.needsUpdate = true;
      pumps.visible = nPump > 0;
      sacs.count = nSac;
      sacs.instanceMatrix.needsUpdate = true;
      sacs.visible = nSac > 0;
    },
    dispose() {
      carGeo.dispose();
      wagonGeo.dispose();
      pumpMat.dispose();
      sacGeo.dispose();
      sacMat.dispose();
    },
  };
}

export type Pools = ReturnType<typeof createPools>;
