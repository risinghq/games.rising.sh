// One weekend minute, in order: arrivals, road, cars, families, checkout, farmer, events, census.
import { GATE_CLOSE } from '../calendar.js';
import * as traffic from '../traffic.js';
import type { State, Ctx } from '../types.js';
import type { Family } from '../state.js';
import { carsTick } from './cars.js';
import { browsing } from './catalogue.js';
import { checkoutTick } from './checkout.js';
import { beaTick, eventsTick } from './events.js';
import { famTick } from './family.js';
import { farmerTick } from './farmer.js';
import { arrive, roadTick } from './road.js';

// One weekend minute, in order. Called through a table so each part is compiled on its own (a rare branch in one of
// them never forces the whole minute to be recompiled).
export function arrivals(s: State, ctx: Ctx) {
  const day = s.season.day, m = s.clock.minute;
  while (day.ptr < day.sched.length && m < GATE_CLOSE) {
    const e = day.sched[day.ptr];
    if (!e || e[0] > m) break;
    day.ptr++;
    arrive(s, ctx, e);
  }
}
export function familiesTick(s: State, ctx: Ctx) {
  const fs = s.season.families;
  for (let i = fs.length - 1; i >= 0; i--) {
    const f = fs[i];
    if (f) { f.kerb = s.season.cars.length > 0 && atKerb(s, f); famTick(s, ctx, f); }
  }
}
// Folks wait at the kerb for a gap: someone about to step onto the road waits while a car is coming (and cars stop for
// anyone already on it). Your farmer never waits: the cars stop for you.
export function atKerb(s: State, f: Family) {
  if (f.z > traffic.BAND0 && f.z < traffic.BAND1) return false;                 // already on the road: keep going
  const p = f.path[f.pi];
  if (!p) return false;
  const px = p[0] ?? f.x, pz = p[1] ?? f.z;
  const below = f.z <= traffic.BAND0, edge = below ? traffic.BAND0 : traffic.BAND1;
  if ((pz <= traffic.BAND0) === below && (pz >= traffic.BAND1) === !below) return false;   // not stepping onto it
  if (Math.abs(f.z - edge) > 0.55) return false;                                 // not at the kerb yet
  const x = pz === f.z ? f.x : f.x + (px - f.x) * ((edge - f.z) / (pz - f.z));
  return traffic.coming(s.season, x);
}
// a census for the director's checks (and the concurrency histogram: families on foot that the phone draws, not those
// in cars or lost in the corn maze)
export function census(s: State) {
  const se = s.season;
  let on = 0, gawk = 0, possums = 0, want = 0, maze = 0;
  for (const f of se.families) {
    if (f.state === 'car') continue;
    if (f.state === 'maze') { maze++; continue; }
    on++;
    if (f.state === 'gawk') gawk++;
    else if (f.state === 'want') want++;
    if (f.species === 'possum' && browsing(f)) possums++;
  }
  const cs = se.census; cs.on = on + maze; cs.gawk = gawk; cs.possums = possums; cs.want = want;
  const c = se.totals.conc;
  while (c.length <= on) c.push(0);
  c[on] = (c[on] ?? 0) + 1;
}
export const TICK_PARTS: ((s: State, ctx: Ctx) => void)[] = [arrivals, roadTick, carsTick, familiesTick, checkoutTick, farmerTick, eventsTick, beaTick, census];
