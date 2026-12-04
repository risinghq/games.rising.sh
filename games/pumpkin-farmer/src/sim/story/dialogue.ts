// Dialogue and cards: say, card, and the template variables.
import { T } from '../tuning.js';
import { fill, own } from '../util.js';
import type { State, Ctx, Card, CardIn, SayOpts, Vars } from '../types.js';
import type { StoryDialog } from '../state.js';
import { SPECIES } from './cast.js';
import { goal } from './goals.js';

// Template variables every line can use.
export function vars(s: State, extra?: Vars): Vars {
  const sp = own(SPECIES, s.meta.species) ?? SPECIES.possum;
  const name = s.giant?.name || 'her';
  return { surname: s.meta.surname, Surname: s.meta.surname, species: sp.one, species_pl: sp.many, farm: s.meta.farmName,
    FARM: s.meta.farmName.toUpperCase(), year: s.clock.year, name, NAME: name.toUpperCase(), ...extra };
}
export const line = (s: State, str: string, extra?: Vars) => fill(str, vars(s, extra));

// ------------------------------------------------------------ dialogue, cards, goals, log
// Set while a beat's run() executes: its dialogue is an intro (holds the clock, replayable).
let inBeat: string | null = null;
export function setInBeat(id: string | null) { inBeat = id; }
export const MAX_CHATTER = 6;

export function say(s: State, ctx: Ctx, speaker: string, lines: string | string[], opts: SayOpts = {}) {
  const L = (Array.isArray(lines) ? lines : [lines]).slice(0, T.story.linesPerCard).map((l) => line(s, l, opts.vars));
  const item: StoryDialog = { id: 'd' + ++s.story.seq, speaker, lines: L };
  if (inBeat) {
    item.beat = inBeat; item.pause = true; s.story.replay[inBeat] = { speaker, lines: L };
    // a lesson takes the stage: chatter still waiting its turn (a tip, a lapse line queued under fast-forward) is old news
    s.story.dialog = s.story.dialog.filter((d, i) => i === 0 || d.pause);
  }
  if (opts.pause) item.pause = true;
  if (opts.glide) item.glide = opts.glide;
  s.story.dialog.push(item);
  // Chatter that nobody reads must not pile up forever (intros are kept).
  while (s.story.dialog.filter((d) => !d.pause).length > MAX_CHATTER) s.story.dialog.splice(s.story.dialog.findIndex((d) => !d.pause), 1);
  if (opts.goal) goal(s, ctx, opts.goal.id, opts.goal.text, opts.goal.target, opts.goal);
  ctx.emit({ type: 'dialog', id: item.id, speaker });
  return item.id;
}

export function card(s: State, ctx: Ctx, raised: CardIn) {
  const c: Card = { id: 'c' + ++s.story.seq, ...raised };
  s.story.cards.push(c);
  if (s.clock.speed > 4) s.clock.speed = 1; // a card ends a Skip
  ctx.emit({ type: 'card', id: c.id, kind: c.kind });
  return c.id;
}
