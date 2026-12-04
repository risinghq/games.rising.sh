// Creating a game.
import { T } from '../tuning.js';
import { MODULES } from '../modules.js';
import * as story from '../story.js';
import { SAVE_VERSION } from '../save.js';
import type { State } from '../types.js';
import { dispatch } from './actions.js';
import { clean, reseed } from './core.js';
import { makeCtx } from './ctx.js';

// ------------------------------------------------------------ creation
export interface NewGameOpts { seed?: number | string; species?: string; surname?: string; farmName?: string }
export const isSpecies = (x: string): x is keyof typeof story.SPECIES => x in story.SPECIES;

export function createGame({ seed: seedIn = 1, species = 'possum', surname, farmName }: NewGameOpts = {}): State {
  const seed = (Number(seedIn) >>> 0) || 1;
  // The core fields only: every module's init fills in its own slice of the state below.
  const s = {
    v: SAVE_VERSION, seed,
    meta: { species: isSpecies(species) ? species : 'possum', surname: clean(surname, 18) || story.SURNAMES[seed % story.SURNAMES.length]!,
      farmName: clean(farmName, 32) || story.DEFAULT_FARM, firstPlay: true },
    rng: {},
    clock: { year: 1, day: 0, minute: 0, phase: 'newgame', sub: null, speed: 1, prevSpeed: 1, dayFrac: 0, clock1x: 0, acc: 0, skipTo: null, hands: null },
    rep: { R: T.season.R.start, buzz: 0 },
    unlocks: {},
    prefs: { autoSlowCreaks: true, relaxedRegister: false },  // sim-relevant settings (the UI mirrors them)
  } as Pick<State, 'v' | 'seed' | 'meta' | 'rng' | 'clock' | 'rep' | 'unlocks' | 'prefs'> as State;
  reseed(s);
  const ctx = makeCtx(s);
  for (const m of MODULES) m.init?.(s, ctx);
  return s;
}
// createGame + the new-farm flow's "start" in one go (tests, bots, ?new).
export function startGame(opts?: NewGameOpts) { const s = createGame(opts); dispatch(s, { type: 'newgame/start' }); return s; }
