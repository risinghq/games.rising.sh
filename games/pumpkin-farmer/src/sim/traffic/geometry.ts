// The road's geometry: lanes, the sand spur, poses and where a car is.
import { ROAD } from "../layout.js";
import type { Car } from "../state.js";
import { T } from "../tuning.js";
import { round3 } from "../util.js";

export const C = T.season.car;
const TPS = T.calendar.weekend.ticksPerSecond;
export const CRUISE = C.speed / TPS,
  ACC = C.accel / TPS / TPS,
  DEC = C.brake / TPS / TPS;
export const BENDV = C.bend / TPS,
  SANDV = C.sand / TPS,
  BAYV = C.bay / TPS,
  BACKV = C.back / TPS;
export const HALF = C.length / 2,
  SPACE = C.length + C.gap,
  ASK = Math.round(C.ask * TPS);
export const W = ROAD.west;
const ZN = ROAD.north;
const SPACES = [ROAD.stops.patch, ROAD.stops.stand]; // the spaces on each side, front (east) first
export const spaces = (sd: number): number[] => SPACES[sd] ?? [];
export const spaceX = (S: number[], i: number) => S[i] ?? 0;
export const stopG = (x: number) => x - W;
export const side = (c: Pick<Car, "r">) => (c.r === "stand" ? 1 : 0);

export type Pt = [number, number];
/** Where a car is on the road; see place(). */
export interface Place {
  g: number;
  ln: number;
  road: boolean;
  ask?: boolean;
}
/** Someone on foot, by family id (the farmer is 0). */
export interface Walker {
  id: number;
  x: number;
  z: number;
}
const ORIGIN: Pt = [0, 0]; // 0 the patch's side, 1 the stand's

// ------------------------------------------------------------ geometry
// Each side: straight along the lane at z0 to x E, a left bend of radius R, then north at x E + R into the fog.
const mkLane = (z0: number, [E, R]: Pt) => {
  const L1 = E - W,
    A = (Math.PI * R) / 2;
  return {
    z0,
    E,
    R,
    L1,
    A,
    X: E + R,
    ZB: z0 - R,
    MAIN: L1 + A + (z0 - R - ZN),
  };
};
const PATCH = mkLane(ROAD.z, ROAD.bend.patch);
export const STAND = mkLane(ROAD.zStand, ROAD.bend.stand);
export const laneOf = (sd: number) => (sd === 1 ? STAND : PATCH);
function lanePose(sd: number, g: number) {
  const L = laneOf(sd);
  if (g <= L.L1) return { x: W + g, z: L.z0, yaw: 0 };
  if (g < L.L1 + L.A) {
    const t = (g - L.L1) / L.R;
    return { x: L.E + L.R * Math.sin(t), z: L.ZB + L.R * Math.cos(t), yaw: t };
  }
  return { x: L.X, z: L.ZB - (g - L.L1 - L.A), yaw: Math.PI / 2 };
}
// The beach lot: off the patch's side at x AT, a right turn (radius TS) down the spur (x SPX), then a left turn (radius
// BR) into a space, nose to the sea at x SX. Out: back out (tail to the south) until facing north on the spur, up it to
// JZ, then a curve onto the patch's side partway round its bend (at angle JT).
const SD = ROAD.sand,
  AT = SD.at,
  TS = SD.turn,
  SPX = AT + TS,
  BR = SD.bay,
  SX = SD.x,
  JZ = SD.join,
  JT = SD.joinAt;
export const P0 = PATCH,
  G_SPUR = AT - W;
const TURN = (Math.PI * TS) / 2,
  SPZ = P0.z0 + TS; // where the spur's straight starts
const BAYARC = (Math.PI * BR) / 2,
  BAYIN = SX - SPX - BR;
export const BACK = BAYIN + BAYARC;
export const G_JOIN = P0.L1 + P0.R * JT; // where a car off the spur joins the patch's side
// while it's waiting to join (once it has asked) and joining, the patch's side stops short of the spur's mouth
export const G_J0 = SPX - 0.55 - HALF - W + SPACE;
export const TOK_G = stopG((ROAD.crossings.at(-1) ?? ORIGIN)[0]) - HALF; // a beach-lot car waits for the spur short of the last crossing
// the join: a curve from (SPX, JZ) heading north to the bend at JT, sampled once
export const JOIN = (() => {
  const a: Pt = [SPX, JZ],
    d = lanePose(0, G_JOIN),
    b: Pt = [d.x, d.z],
    k = 0.7;
  const c1: Pt = [a[0], a[1] - k],
    c2: Pt = [b[0] - Math.cos(JT) * k, b[1] + Math.sin(JT) * k],
    pts: Pt[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16,
      m = 1 - u,
      f0 = m * m * m,
      f1 = 3 * m * m * u,
      f2 = 3 * m * u * u,
      f3 = u * u * u;
    pts.push([
      f0 * a[0] + f1 * c1[0] + f2 * c2[0] + f3 * b[0],
      f0 * a[1] + f1 * c1[1] + f2 * c2[1] + f3 * b[1],
    ]);
  }
  const cum = [0];
  let prev = pts[0] ?? a,
    total = 0;
  for (const p of pts.slice(1)) {
    total += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    cum.push(total);
    prev = p;
  }
  return { pts, cum, L: total };
})();
function joinPose(d: number) {
  const { pts, cum } = JOIN;
  let i = 1;
  while (i < pts.length - 1 && (cum[i] ?? 0) < d) i++;
  const c0 = cum[i - 1] ?? 0,
    c1 = cum[i] ?? 0,
    a = pts[i - 1] ?? ORIGIN,
    b = pts[i] ?? ORIGIN;
  const k = Math.min(1, Math.max(0, (d - c0) / (c1 - c0)));
  return {
    x: a[0] + (b[0] - a[0]) * k,
    z: a[1] + (b[1] - a[1]) * k,
    yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
  };
}
const upLen = (bz: number) => bz + BR - JZ; // up the spur from a space's mouth to where it waits to join
const inLen = (bz: number) => TURN + (bz - BR - SPZ) + BAYARC + BAYIN;
// into a space: the turn off the road, down the spur, the turn into the space, nose in
function inPose(bz: number, d: number) {
  if (d < TURN) {
    const u = d / TS;
    return {
      x: AT + TS * Math.sin(u),
      z: P0.z0 + TS - TS * Math.cos(u),
      yaw: -u,
    };
  }
  d -= TURN;
  const run = bz - BR - SPZ;
  if (d < run) return { x: SPX, z: SPZ + d, yaw: -Math.PI / 2 };
  d -= run;
  if (d < BAYARC) {
    const v = d / BR;
    return {
      x: SPX + BR - BR * Math.cos(v),
      z: bz - BR + BR * Math.sin(v),
      yaw: Math.atan2(-Math.cos(v), Math.sin(v)),
    };
  }
  return { x: SPX + BR + Math.min(d - BAYARC, BAYIN), z: bz, yaw: 0 };
}
// out of one: backing out (the car still faces the sea, then swings to face north), up the spur, the join
function outPose(bz: number, d: number) {
  if (d < BAYIN) return { x: SX - d, z: bz, yaw: 0 };
  d -= BAYIN;
  if (d < BAYARC) {
    const w = d / BR;
    return {
      x: SPX + BR - BR * Math.sin(w),
      z: bz + BR - BR * Math.cos(w),
      yaw: w,
    };
  }
  d -= BAYARC;
  const up = upLen(bz);
  if (d < up) return { x: SPX, z: bz + BR - d, yaw: Math.PI / 2 };
  d -= up;
  if (d < JOIN.L) return joinPose(d);
  return lanePose(0, G_JOIN + d - JOIN.L);
}
export const joinS = (c: Pick<Car, "bz">) => round3(BACK + upLen(c.bz)); // where on its route a car off the sand waits to join
export function routeLen(c: Pick<Car, "r" | "bz">) {
  if (c.r === "beach") return G_SPUR + inLen(c.bz);
  if (c.r === "sand") return joinS(c) + JOIN.L + P0.MAIN - G_JOIN;
  return laneOf(side(c)).MAIN;
}
/** Where a car is at distance s along its route: { x, z, yaw } of its middle (+x is the nose; yaw as THREE's rotation.y). */
export function pose(c: Pick<Car, "r" | "bz">, s: number) {
  if (c.r === "beach")
    return s <= G_SPUR ? lanePose(0, s) : inPose(c.bz, s - G_SPUR);
  if (c.r === "sand") return outPose(c.bz, s);
  return lanePose(side(c), s);
}
// Where a car is on the road: its side (ln: 0 the patch's, 1 the stand's, 2 the spur), its distance along that side
// (g), and whether it's in the way there (road). A car turning onto the spur is until it's clear of the lane; one waiting
// to join off it asks for its gap once it has waited a while (ask: cars that can still stop short of it do), and holds
// it once it goes.
export function place(c: Pick<Car, "r" | "s" | "t" | "bz">): Place {
  if (c.r === "beach") {
    if (c.s <= G_SPUR + TURN * 0.6)
      return { g: Math.min(c.s, G_SPUR + 0.5), ln: 0, road: true };
    return { g: 0, ln: 2, road: false };
  }
  if (c.r === "sand") {
    const j = joinS(c);
    if (c.s < j) return { g: 0, ln: 2, road: false };
    if (c.s === j) return { g: G_J0, ln: 0, road: c.t >= ASK, ask: true };
    if (c.s < j + JOIN.L) return { g: G_J0, ln: 0, road: true };
    return { g: G_JOIN + c.s - j - JOIN.L, ln: 0, road: true };
  }
  return { g: c.s, ln: side(c), road: true };
}
// the spur takes one car at a time: one on its way down it (from short of the last crossing) or coming out of it
export const onSpur = (c: Car) =>
  (c.r === "beach" && c.k !== "parked" && c.q < 0 && c.s > TOK_G) ||
  (c.r === "sand" && c.s > 0 && c.s < joinS(c) + JOIN.L);
export const CROSS = ROAD.crossings.map(([a, b]): Pt => [
  stopG(a) - HALF,
  stopG(b) + HALF,
]);
// the lane's width on the ground: anyone on foot between these is on it
export const BAND0 = ROAD.zStand - 0.55,
  BAND1 = ROAD.z + 0.5;
