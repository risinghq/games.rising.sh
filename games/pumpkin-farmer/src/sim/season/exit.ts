// A family's visit, second half: detours, the stand queue and leaving.
import { T } from '../tuning.js';
import { PLACES, NODES, aisleZ } from '../layout.js';
import * as traffic from '../traffic.js';
import { next } from '../rng.js';
import { own } from '../util.js';
import * as giant from '../giant.js';
import type { State, Ctx } from '../types.js';
import type { Family } from '../state.js';
import { carOf } from './cars.js';
import { mod } from './crowd.js';
import { S, SP, WAIT_SPOTS, r3, spec } from './ctx.js';
import { queueSpot, walkTo } from './paths.js';
import { syncParking } from './road.js';

export const DETOUR: Record<string, { node: string; state: string; ticks: () => number }> = {
  giant: { node: 'g_view', state: 'gawk', ticks: () => S.giantTicks },
  maze: { node: 'maze', state: 'maze', ticks: () => S.detour.mazeTicks },
  fort: { node: 'hayfort', state: 'fort', ticks: () => S.fort.ticks },
};
export function nextDetour(s: State, ctx: Ctx, f: Family) {
  const dz = f.dets.shift(), D = dz ? own(DETOUR, dz) : undefined, n = D ? own(NODES, D.node) : undefined;
  if (!dz || !D || !n) return toStand(s, ctx, f);
  f.state = 'walk'; f.go = dz;
  walkTo(f, n.x, n.z, D.node);
}
export function atDetour(s: State, _ctx: Ctx, f: Family, dz: string) {
  const D = own(DETOUR, dz);
  if (!D) return;
  f.state = D.state; f.t = D.ticks();
  if (dz === 'giant') {
    const est = s.giant && giant.hasFruit(s.giant) ? giant.publishedEstimate(s, s.giant) : 0, C = giant.crierEffects(s);
    if (est >= C.gawkEst) mod(f, 'gawk', C.gawkSat);
    if (f.species === 'skunk' && /fish|both/.test(s.giant?.feed || '')) mod(f, 'gawk', T.giant.fishSkunkSat);
  } else mod(f, dz, dz === 'maze' ? S.detour.mazeKids : S.detour.fortKids);   // the kids' favourite part
}
// Walk to the back of the line; patience only starts counting once they're standing in it.
export function toStand(s: State, ctx: Ctx, f: Family) {
  f.bubble = null;
  if (!f.cart.length) return leave(s, ctx, f);
  f.state = 'toQueue'; f.go = null;
  if (f.park !== 'sea') fetchCar(s, f);                            // their car gets ready to pick them up
  const p = queueSpot(s.season.queue.length);
  walkTo(f, p.x, p.z);
}
export function joinQueue(s: State, _ctx: Ctx, f: Family) {
  f.state = 'queue'; f.wait = 0;
  if (f.fort === 1) { f.fort = 2; mod(f, 'fort', S.detour.fortKids); }   // the kits are off up the hay fort (render: f.fort 2)
  f.pat = Math.round(S.queue.patience * spec(f.species).patience * (f.type === 'day' ? SP.types.dayTripper.patience : 1));
  s.season.queue.push(f.id);
}
export function leave(s: State, _ctx: Ctx, f: Family) {
  f.state = 'out'; f.bubble = null; f.go = 'exit';
  if (f.fort === 2) f.fort = 3;                                    // down from the fort, back with mom
  const qi = s.season.queue.indexOf(f.id);
  if (qi >= 0) s.season.queue.splice(qi, 1);
  // 30% leave their wagon in the field as a stray at their last row (once you've met the wagons)
  if (f.wagon) {
    f.wagon = 0;
    const W = s.season.wagons;
    const r = f.rows.at(-1);
    if (r !== undefined && (s.unlocks.wagons || s.clock.year > 1) && next(f.rng) < S.strays) {
      W.strays.push({ id: `w${s.season.seq}-${f.id}`, x: r3(-8.5 + next(f.rng) * 15), z: r3(aisleZ(r) + 0.35), lesson: false });
    } else W.free++;
  }
  if (f.park === 'sea') {                                          // down the beach and home by sea, pumpkins rolling ahead
    const W = PLACES.sea, z = r3(W.z0 + next(f.rng) * (W.z1 - W.z0));
    walkTo(f, W.up.x, W.up.z, 'beach');
    f.path.push([W.edge, r3((z + W.up.z) / 2)], [W.x, z]); f.target = { x: W.x, z }; f.go = 'sea';
    return;
  }
  // out to the stand's verge by the pick-up (over the road at a crossing if they're still on the patch's side); their car
  // is on its way
  const w = WAIT_SPOTS[f.id % WAIT_SPOTS.length];
  if (w) walkTo(f, w[0], w[1]);
  fetchCar(s, f); f.go = 'wait';
}
// Their car has picked them up: their space in the lot (or on the sand) is free as it pulls away. (A beach-lot car
// leaves its space on the sand earlier, to come round for them; the space counts as theirs until they're in.)
export function freeSpace(s: State, ctx: Ctx, f: Family) {
  const P = s.season.parking;
  if (f.park === 'lot') P.main = Math.max(0, P.main - 1);
  else if (f.park === 'beach') P.beach = Math.max(0, P.beach - 1);
  syncParking(s);
  if (f.park !== 'shuttle') ctx.emit({ type: 'season/car', kind: 'leave', lot: f.park });
}
// Their car gets ready to fetch them, once: when they head for the line at the till (a beach-lot car backs off the sand
// and goes round through Marlene as soon as they're done browsing), or as they leave without paying. It waits in the
// fog until they're nearly ready (carReady), and holds its space at the pick-up until they're in.
export function fetchCar(s: State, f: Family) {
  const se = s.season, c = carOf(s, f);
  if (c && (c.k === 'fetch' || c.k === 'round' || c.k === 'home')) return;   // already on its way
  if (f.park === 'beach' && c?.k === 'parked') Object.assign(c, { k: 'round', r: 'sand', s: 0, v: 0, t: 0 });
  else if (f.park === 'beach' && c?.r === 'beach') c.k = 'round';   // (still on its way to the sand: it backs out again from there)
  else f.car = traffic.addCar(se, f, 'fetch', 'stand').id;
}
