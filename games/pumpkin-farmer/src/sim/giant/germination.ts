// The germination block (rulings R0, R18): seeds and the dawn step.
import { chance } from "../rng.js";
import * as gen from "../genetics.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant } from "../state.js";
import type { CardKind } from "../cards.js";
import { cullCard, pollinateCard, setFruit } from "./cards.js";
import { GT } from "./ctx.js";
import { plants } from "./plants.js";

// ------------------------------------------------------------ [C] the germination block (rulings R0, R18)
// Starting the seed: three plain taps on her sheet in year 1 (lid, nick, mat), or Gran on Apr 8. `file` is the number of
// strokes a filing close-up counted (a later wave's tin ritual): a good nick (T.giant.tinFile.good) is up a day early, an
// over-filed seed (>= over) a day late; no count (the plain taps, Gran, a bot) is the usual germDays.
const fileShift = (file: number | null) =>
  file == null
    ? 0
    : file >= GT.tinFile.over
      ? 1
      : file >= GT.tinFile.good[0] && file <= GT.tinFile.good[1]
        ? -1
        : 0;
export function startSeeds(s: State, ctx: Ctx, file: number | null = null) {
  const d = s.clock.day,
    rng = ctx.rng("giant");
  for (const p of plants(s)) {
    if (p.stage !== "tin") continue;
    gen.takeSeed(s, p.seed.id);
    p.stage = "started";
    p.startDay = d;
    // Germination 95%; a failure promotes the backup 4 days later. Year 1 is scripted to succeed.
    p.failed = s.clock.year > 1 && !chance(rng, GT.germination);
    p.germDay =
      d +
      (p.failed ? GT.backupDelay : Math.max(1, GT.germDays + fileShift(file)));
  }
  ctx.emit({ type: "giant/start" });
}
export const queued = (s: State, kind: CardKind, plot?: number) =>
  s.story.cards.some(
    (c) =>
      c.kind === kind &&
      (plot === undefined || ("plot" in c.data && c.data.plot === plot)),
  );
export function dawnStep(s: State, ctx: Ctx, p: GiantPlant, d: number) {
  if (
    p.stage === "flower" &&
    p.cardDay != null &&
    d >= p.cardDay &&
    !queued(s, "pollinate", p.plot)
  ) {
    if (s.clock.year === 1 && s.story.beats["giant.pollinate"] === undefined)
      return; // Old Moss introduces it first
    if (p.dawn >= GT.beesAfterDawns || p.fails >= GT.maxSetFails) {
      setFruit(s, ctx, p, { kind: "open", name: "open" }, true);
      return;
    }
    pollinateCard(s, ctx, p);
  }
  if (
    p.stage === "set" &&
    p.cullDay != null &&
    d >= p.cullDay &&
    !queued(s, "cull", p.plot)
  ) {
    if (
      s.clock.year === 1 &&
      p.plot === 1 &&
      s.story.beats["giant.cull"] === undefined
    )
      return;
    cullCard(s, ctx, p);
  }
}
