// Moving Day (plan §3.11, rulings R7): transplant, rooting and the backup.
import { T } from '../tuning.js';
import { dowName } from '../calendar.js';
import { makeRng, gauss, int } from '../rng.js';
import { round3, hash32, fill } from '../util.js';
import * as gen from '../genetics.js';
import { CL } from '../lines-giant.js';
import { word as fogWord } from '../weather.js';
import type { State, Ctx } from '../types.js';
import type { GiantPlant } from '../state.js';
import { consequence } from './consequence.js';
import { D, GL, GT } from './ctx.js';
import { target } from './model.js';
import { filed, logChoice, receiptFresh, receiptSaid } from './receipts.js';

// ------------------------------------------------------------ [C] Moving Day (plan §3.11, rulings R7): out to her corner
// She goes out on the morning the player picked from Hal's forecast (Gran's card, May 1). That morning's ACTUAL fog sets how
// long she sulks before she roots: 1 day clear, 3 patchy, 5 foggy (T.giant.moving.rootDays). Sulking days grow nothing and
// push her first flower back (rootDays + flowerShift: -1, +1 or +3 days); her potential moves by sulkPot a day either side of
// T.giant.moving.pivot (a clear move is a head start, a foggy one a setback). The player sees it: she droops under the hoop
// house and Gran fusses every morning, or she perks up with a new leaf the next morning.
export const rootDaysFor = (f: number) => (GT.moving.rootDays.find(([lim]) => f < lim) ?? GT.moving.rootDays[2])[1];
export function transplant(s: State, ctx: Ctx, p: GiantPlant, d: number, cables: number) {
  const g = s.giant, rng = ctx.rng('giant'), f = s.weather.f, root = g.moving ? rootDaysFor(f) : 1;
  p.stage = 'seedling'; p.transplantDay = d; p.rootedDay = d + root; p.vineDay = d + root - 1 + GT.vineAfter;
  p.secret.vigor = Math.exp(GT.vigorSd * gauss(rng)) * (1 - GT.moving.sulkPot * (root - (g.moving ? GT.moving.pivot : 1)));
  const [fd, j] = GT.firstFlower;
  p.flowerDay = Math.max(d + GT.minFlowerAfter, D(fd) + int(rng, -j, j) - cables) + (g.moving ? root + GT.moving.flowerShift : 0);
  p.m = target(g.regime);
  if (p.plot === 1 && g.moving) {
    // foggier than Hal said? (the band she rooted in is worse than the one his number pointed at)
    Object.assign(g.moving, { f, rootDays: root, rootedDay: p.rootedDay, foggier: root > rootDaysFor(g.moving.fc ?? f) });
    ctx.mod('firsts')?.mark?.(s, ctx, 'moved');
    if (g.moving.foggier) ctx.moment({ id: `moving:hal:${s.clock.year}`, kind: 'moment', prio: T.moments.prio.receipt, maxWaitDays: 7, say: CL.moving.hal });
  }
  ctx.emit({ type: 'giant/transplant', plot: p.plot, rootDays: root, rootedDay: p.rootedDay, sulk: root > 1 });
}
// Moving Day's receipt lands at her first flower (plan §6 C): a toast in Gran's words, so it takes no window of its own (the
// dawn's receipt is due days later and the foundation allows one a week). Filed in the Notebook either way.
export function movingReceipt(s: State, ctx: Ctx) {
  const g = s.giant, m = g.moving;
  if (!m?.rootDays || filed(g).moving) return;
  g.receipts.moving = s.clock.day;
  const shift = m.rootDays + GT.moving.flowerShift, F = CL.moving.flower, worst = GT.moving.rootDays[2][1];
  const n = Math.abs(shift) === 1 ? 'a day' : `${Math.abs(shift)} days`;
  const text = fill(shift < 0 ? F.early : shift === 0 ? F.even : m.rootDays >= worst ? F.fog : F.late, { n });
  if (receiptFresh(s, text)) { ctx.emit({ type: 'toast', text, cls: shift < 0 ? 'good' : 'info' }); receiptSaid(s, text); }
  logChoice(s, 'receipt:moving', text);
}
// the mornings after the move: a clear one shows a new leaf; a sulky one droops, and Gran fusses until she roots
export function rootingStep(s: State, ctx: Ctx, p: GiantPlant, d: number) {
  if (p.plot !== 1 || p.transplantDay == null || p.rootedDay == null || d <= p.transplantDay || d > p.rootedDay) return;
  if (d === p.rootedDay) { ctx.emit({ type: 'giant/rooted', plot: p.plot, leaf: true, sulked: p.rootedDay - p.transplantDay > 1 }); return; }
  ctx.emit({ type: 'giant/sulk', plot: p.plot, left: p.rootedDay - d, text: ctx.fresh('giant.fuss', CL.moving.fuss, makeRng(hash32(s.seed, s.clock.year, d, 'fuss'))) ?? '' });
}
// The card: this morning (its fog is known) and the next two (Hal's forecast, give or take). Each option says, in words,
// how she'd likely root; the numbers come from the forecast and T, so the card can't promise what the weather won't give.
export const normCdf = (z: number) => { const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), e = Math.exp(-(z * z) / 2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * e; return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; };
export function rootOdds(f: number, sd = 0) {
  const R = GT.moving.rootDays, out: [number, number][] = [];
  let below = 0;
  for (const [lim, days] of R) {
    const p = lim === Infinity ? 1 : sd > 0 ? normCdf((lim - f) / sd) : f < lim ? 1 : 0;
    out.push([days, Math.max(0, p - below)]); below = Math.max(below, p);
  }
  return out;
}
export interface MovingOption { id: string; label: string; sub: string; day: number; f: number; sd: number }
export function movingOptions(s: State) {
  const d = s.clock.day, fc = s.weather.forecast || [], M = CL.moving, out: MovingOption[] = [];
  for (let k = 0; k < GT.moving.offer; k++) {
    const x = k === 0 ? { day: d, f: s.weather.f, sd: 0 } : fc[k - 1];
    if (!x) break;
    const when = fill(M.when[Math.min(k, M.when.length - 1)] ?? '', { dow: dowName(x.day, true) });
    const label = fill(k === 0 ? M.today : M.ahead, { when, word: fogWord(x.f), pct: Math.round(x.f * 100), sd: Math.round((x.sd || 0) * 100) });
    out.push({ id: String(k), label, sub: consequence(s, 'moving', { f: x.f, sd: x.sd || 0 }), day: x.day, f: x.f, sd: x.sd || 0 });
  }
  return out;
}
export function movingCard(s: State, ctx: Ctx) {
  const opts = movingOptions(s);
  ctx.card({ kind: 'moving', data: { title: CL.moving.title, eyebrow: CL.moving.eyebrow, speaker: 'gran', text: CL.moving.text,
    choices: opts.map(({ id, label, sub }) => ({ id, label, sub })), defaultChoice: '0', days: opts.map((o) => o.day), fc: opts.map((o) => o.f) } });
}
export function promoteBackup(s: State, ctx: Ctx, p: GiantPlant, d: number) {
  const seed = gen.autoPick(s, []);
  gen.takeSeed(s, seed.id);
  Object.assign(p, { seed: { id: seed.id, short: seed.short, name: seed.name, source: seed.source }, genome: seed.genome, F: seed.genome.F,
    het: !!seed.genome.het, failed: false, stage: 'started', startDay: d, germDay: d + GT.germDays });
  const ph = gen.phenotype(seed.genome);
  Object.assign(p, { color: ph.colour, shape: ph.shape, stripe: ph.stripe, evenness: round3(ph.evenness) });
  ctx.say('gran', [GL.germFail]);
}
