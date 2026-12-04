// Parking and Route 46: the lot, the lane, the meter, and a family arriving by car.
import { T } from '../tuning.js';
import { clamp, round3 } from '../util.js';
import { has, hired } from '../economy.js';
import type { State, Ctx } from '../types.js';
import type { CrowdEntry } from '../state.js';
import { L, S, SP, r3, u01 } from './ctx.js';
import { spawn } from './visit.js';

// ------------------------------------------------------------ parking and Route 46
export function parkingCap(s: State) {
  const pk = S.parking;
  const main = pk.y1 + (has(s, 'gravel') ? pk.gravel : 0) + (hired(s, 'howie') ? pk.howie : 0) + (s.season.gran.direct ? pk.gran : 0);
  return { main, beach: s.season.parking.beachOpen ? pk.beach : 0 };
}
export function syncParking(s: State) {
  const P = s.season.parking, c = parkingCap(s);
  P.used = P.main + P.beach; P.cap = c.main + c.beach;
}
export function parkSpace(s: State) {
  const P = s.season.parking, c = parkingCap(s);
  if (P.main < c.main) return 'lot';
  if (P.beachOpen && P.beach < c.beach) return 'beach';
  return null;
}
export const roadMeter = (s: State) => clamp((s.season?.road?.q || 0) / S.road.meterCars, 0, 1);
export const halActive = (s: State) => s.season.halUntil > s.clock.minute;

export function arrive(s: State, ctx: Ctx, entry: CrowdEntry) {
  const [m, i, sp, script] = entry, d = s.clock.day, y = s.clock.year;
  if (sp === 'seal') {                                             // by sea: no radio, no shuttle, no parking, no Route 46
    // ...but only one seal family hauls out at a time (T.species.seal.haulOut): with one ashore, the next stays at sea
    if (s.season.families.filter((f) => f.park === 'sea').length >= (SP.seal.haulOut ?? 1)) return;
    spawn(s, ctx, entry, 'sea'); return;
  }
  if (!script && halActive(s) && u01(s.seed, y, d, i, 'hal') >= S.tellHal.mul) { s.season.day.halSkipped++; return; }
  if (!script && s.season.shuttleOn && m >= T.shop.shuttle.from11 && u01(s.seed, y, d, i, 'bus') < T.shop.shuttle.share) { spawn(s, ctx, entry, 'shuttle'); return; }
  const lot = parkSpace(s);
  if (lot) { park(s, ctx, lot); spawn(s, ctx, entry, lot); return; }
  const heat = s.weather.heat ? S.road.heat : 1;
  const pat = (S.road.patience[0] + u01(s.seed, y, d, i, 'road') * (S.road.patience[1] - S.road.patience[0])) * heat;
  s.season.road.cars.push({ e: [...entry], pat: r3(pat) });     // a copy: the day's schedule keeps its own
  s.season.road.q = s.season.road.cars.length;
  s.season.day.queued++; s.season.totals.bind.parking++;
  ctx.emit({ type: 'season/car', kind: 'queue', lot: 'road' });
}
export function park(s: State, ctx: Ctx, lot: string) {
  const P = s.season.parking;
  if (lot === 'beach') P.beach++; else P.main++;
  syncParking(s);
  ctx.emit({ type: 'season/car', kind: 'park', lot });
}
export function roadTick(s: State, ctx: Ctx) {
  const R = s.season.road, day = s.season.day;
  for (let lot: string | null; R.cars.length && (lot = parkSpace(s));) { const c = R.cars.shift(); if (!c) break; park(s, ctx, lot); spawn(s, ctx, c.e, lot); }
  if (!R.cars.length && !R.q && !day.howl) return;
  const k = (hired(s, 'howie') ? S.road.howie : 1) * (s.season.gran.direct ? S.road.gran : 1);
  let turned = 0;
  for (const c of R.cars) { c.pat = r3(c.pat - 1 / k); if (!(c.pat > 0)) turned++; }
  if (turned) R.cars = R.cars.filter((c) => c.pat > 0);
  for (let t = 0; t < turned; t++) {
    R.turned++; day.turned++; s.season.totals.turned++; s.season.totals.bind.road++;
    s.rep.R = round3(clamp(s.rep.R + S.road.turnR, 1, 5));
    ctx.emit({ type: 'season/car', kind: 'uturn', lot: 'road' });
  }
  if (turned && (s.unlocks.route46 || s.clock.year > 1)) ctx.emit({ type: 'toast', text: L.uturn, cls: 'warn', icon: 'lot' });
  R.q = R.cars.length;
  // Hal howls on the radio at 50% and 75% of the meter (from W3 in year 1)
  const meter = roadMeter(s), lvl = meter >= S.road.howls[1] ? 2 : meter >= S.road.howls[0] ? 1 : 0;
  if (lvl > day.howl && (s.unlocks.route46 || s.clock.year > 1) && s.clock.minute - day.howlAt >= S.howlCooldown) {
    day.howl = lvl; day.howlAt = s.clock.minute;
    const pool = lvl === 2 ? L.howl75 : s.weather.f < 0.5 ? L.howl50clear : L.howl50;   // Hal looks out of the window first
    ctx.emit({ type: 'season/howl', level: lvl });
    ctx.emit({ type: 'toast', text: `Hal: ${pool[day.howlAt % pool.length]}`, cls: lvl === 2 ? 'bad' : 'warn', icon: 'radio' });
  }
  if (lvl === 0 && day.howl && R.q === 0) day.howl = 0;
}
