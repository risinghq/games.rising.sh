import type { Faction } from "../../sim/types";
import { commanderStory, pickTip } from "../../core/chronicle";
import { SIDE_NAME } from "../../core/side-style";
import { rivalsOf, sidesOf } from "../../sim/sides";
import type { ReportContext } from "./types";
import { escapeHtml } from "./format";

export function tipHtml(ctx: ReportContext): string | null {
  if (ctx.spectator) {
    // both commanders' story instead of a tip
    const line = (f: Faction) =>
      `<p><i class="${f}"></i><span>${escapeHtml(
        commanderStory(
          ctx.chronicle,
          ctx.world,
          f,
          `${SIDE_NAME[f]} · ${ctx.strategies?.[f] ?? ""}`,
        ),
      )}</span></p>`;
    return `<div class="aar-story">${sidesOf(ctx.world).map(line).join("")}</div>`;
  }
  if (ctx.world.ops) return null; // an op's section shows its own tip and the stars still to earn
  if (ctx.winner === null) return null; // (no result: nothing was decided to learn from)
  const c = ctx.chronicle;
  const duel = !!ctx.opponent;
  let tip = pickTip({
    pov: ctx.pov,
    won: ctx.won,
    duration: ctx.secs,
    difficulty: duel ? "" : ctx.enemy.difficulty.toLowerCase(),
    built: c.built,
    firstBuilt: c.firstBuilt,
    deaths: c.deaths,
    samples: c.samples,
    factories: c.factories,
    startGoliaths: c.startGoliaths,
    rivals: rivalsOf(ctx.world, ctx.pov),
  });
  // (a duel's congratulations: there is no harder AI to try)
  if (duel && /\bAI\b/.test(tip))
    tip = ctx.won
      ? "A clean win. Swap sides and see if you can do it again."
      : "Scout early and build counters: long-press any build button to see what beats what.";
  return `<p class="aar-tip"><b>Next time</b><span>${escapeHtml(tip)}</span></p>`;
}
