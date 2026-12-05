// The plan is made: Gran hands over the chalk, then the planned First or her nag about the barest crate.
import { fill } from "../util.js";
import type { State, Ctx } from "../types.js";
import { shelf } from "./crates.js";
import { allPlanned, bState, isPlanned, y1 } from "./lessonState.js";
import { PATCH_LINES as LINES } from "./lines.js";
import { rowsOf } from "./rows.js";

// Gran hands over the chalk once rows 1 and 2 are planned; the goal ends when every open row has a plan, with the planned
// First (Gran's line when every crate is good) or, in year 1, her nag about the barest crate.
export function planned(s: State, ctx: Ctx, mine: boolean) {
  const b = bState(s),
    g = s.story.goal;
  if (
    y1(s) &&
    !b.handover &&
    isPlanned(rowsOf(s)[0]) &&
    isPlanned(rowsOf(s)[1])
  ) {
    b.handover = true;
    if (g?.id === "plan" && !allPlanned(s))
      ctx.goal("plan", LINES.goalCrates, g.target, {
        quiet: true,
        until: g.until,
        lapse: false,
      });
  }
  if (!allPlanned(s) || b.planned) return;
  b.planned = true; // (once a year: unplanning a row and planting it again is no news)
  ctx.goalDone("plan");
  ctx.goalDone("plan2");
  const sh = shelf(s).filter((c) => c.stage !== "past"),
    good = sh.every((c) => c.level >= 2);
  ctx.mod("firsts")?.mark?.(s, ctx, "planned", { mine, good });
  const bare = sh.slice().sort((a, c) => a.met - c.met)[0];
  if (y1(s) && !good && bare && bare.level <= 1)
    ctx.moment({
      id: `bare:${s.clock.year}`,
      kind: "tally",
      mine,
      say: ["gran", fill(LINES.table.bare, { n: bare.i + 1 })],
    });
}
