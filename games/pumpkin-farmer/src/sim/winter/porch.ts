// The porch: the plant waiting for the scoop.
import * as giant from '../giant.js';
import * as gen from '../genetics.js';
import type { State, Ctx } from '../types.js';

// ------------------------------------------------------------ the porch
// The one you carve: the heaviest she weighed in at, else the one that got away (if her seeds are any good), else her.
export function porchPlant(s: State) {
  const ps = giant.plants(s).filter((p) => giant.hasFruit(p));
  return ps.sort((a, b) => (b.result?.W || 0) - (a.result?.W || 0))[0] || null;
}
export function scoop(s: State, ctx: Ctx, plot: unknown) {
  const p = plot ? giant.plantOf(s, plot) : porchPlant(s);
  const seeds = p ? gen.scoopSeeds(s, ctx, p) : [];
  s.winter.plot = p?.plot ?? 1;
  s.winter.lot = seeds.map((x) => x.id);
  return { p, seeds };
}
