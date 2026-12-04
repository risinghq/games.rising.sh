// Season constants and small helpers shared by every part: tuning rows, calendar weekends, tick maths, the lane geometry.
import { T } from '../tuning.js';
import type { SpeciesRow } from '../tuning.js';
import { dayOf, weekendIndex as calWeekendIndex } from '../calendar.js';
import * as traffic from '../traffic.js';
import { round3, hash32, own, entries } from '../util.js';
import { LINES } from '../story.js';
import * as patch from '../patch.js';
import type { State } from '../types.js';

export const S = T.season, SP = T.species, VT = T.varieties, CAT = T.events.cat, Y1 = T.story.y1, L = LINES.season;
const dCache = new Map<string, number>();
export const D = (x: string) => { let d = dCache.get(x); if (d === undefined) dCache.set(x, (d = dayOf(x))); return d; };
export const OCT1 = D('Oct 1');
export const SPECIES = SP.list;
const SPEC: Record<string, SpeciesRow> = Object.fromEntries(SPECIES.map((k) => [k, SP[k]]));
export const spec = (sp: string) => { const r = SPEC[sp]; if (!r) throw new Error(`season: no species ${sp}`); return r; };
export const unlockLarge = (v: string) => !!own(VT, v)?.large;
export const unlockYear = (v: string) => own(VT, v)?.unlock ?? Infinity;
export const LARGE = entries(VT).filter(([, sp]) => sp.large).map(([v]) => v);
export const fail = (reason: string) => ({ ok: false, reason });
export const u01 = (...k: (string|number)[]) => hash32(...k) / 4294967296;            // stable keyed noise: crowd draws never depend on the player
export const vname = (v: string) => own(patch.LINES.names, v) || v;
export const r3 = round3;
export const vt = (v: string) => own(VT, v) ?? VT.classic;
// selling-weekend lookups by day (calendar's are a search; these run every minute for every family)
const WK_INDEX = Array.from({ length: 400 }, (_, d) => calWeekendIndex(d));
export const weekendIndex = (d: number) => (d >= 0 && d < WK_INDEX.length ? WK_INDEX[d] ?? calWeekendIndex(d) : calWeekendIndex(d));
export const isWeekend = (d: number) => weekendIndex(d) >= 0;
export const weekendNow = (s: State) => s.clock.phase === 'october' && isWeekend(s.clock.day) && !s.season?.offstage;
export const pinsOk = (s: State) => !!s.unlocks.pins || s.clock.year > 1;   // year 1: event pins wait for the W3 Sunday lesson
// Motion (design §7): T.season speeds are what the eye sees at 1x, in world units per real second; each tick moves a
// walker speed / ticksPerSecond, so the weekend's length in real time never changes how fast anyone looks.
export const TPS = T.calendar.weekend.ticksPerSecond;
export const perTick = (uPerS: number) => r3(uPerS / TPS);
export const sec = (x: number) => Math.round(x * TPS);                       // real seconds at 1x -> ticks
export const SPRINT = perTick(S.farmer.speed), HAUL = perTick(S.farmer.speed * S.farmer.wagon);
// Cars come out of Marlene along the patch and pull up at its open front (sim/traffic.js): the family steps straight into
// the patch and the car drives on, up the beach road into the fog (the car park is lost in her; beach-lot cars park on
// the sand). When the family is nearly at the till their car comes out of the fog along the stand's side of the lane and
// pulls up in front of the stand, a few steps away, about as they pay.
export const ROAD_B0 = traffic.BAND0, ROAD_B1 = traffic.BAND1;          // the lane's width on the ground
export const ROAD_Z0 = ROAD_B0 - 0.1, ROAD_Z1 = ROAD_B1 + 0.1;          // (walkers the cars look out for)
export const WAIT_SPOTS = [[-4.2, -5.95], [-3.6, -5.85], [-3.0, -5.95], [-2.4, -5.85]] satisfies [number, number][];   // on the stand's verge, by the pick-up

/** Your farmer is behind the counter with nothing else to do. */
export const atStand = (s: State) => s.season?.farmer.at === 'stand' && !s.season.farmer.tasks.length;
// A moment worth telling at the day's end: the day keeps the best one.
export function moment(s: State, score: number, text: string) {
  const d = s.season.day;
  if (!d.best || score > d.best.score) d.best = { score, text };
}
