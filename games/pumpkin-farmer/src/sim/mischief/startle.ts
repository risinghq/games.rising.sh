// Startles: the after hooks and the foghorn poke.
import { MISCHIEF_LINES as ML } from "../lines-mischief.js";
import type { State, Ctx } from "../types.js";
import { endVisit } from "./ctx.js";
import { pamelaHome } from "./pamela.js";
import { skunkStartle } from "./skunks.js";

// ------------------------------------------------------------ startles (the after hooks, and the foghorn poke)
// Something startled the farm ('foghorn': three foghorns; 'sail': the sail came down; 'pamela': she wandered over): Pamela
// goes home, the seal flumps off, the skunks leave in a huff and the corner is skunked for a week.
export function startle(s: State, ctx: Ctx, cause: string) {
  const m = s.mischief;
  if (!m) return;
  if (cause === "foghorn" && m.pamela.visit) pamelaHome(s, ctx, "foghorn");
  if (cause === "foghorn" && m.visit?.id === "seal_haulout") {
    ctx.emit({ type: "mischief/startle", x: m.visit.x, z: m.visit.z });
    endVisit(s, ctx, "startle", ML.seal.startle);
  }
  if (
    m.visit?.id === "skunk_shade" &&
    (cause === "foghorn" || cause === "sail" || cause === "pamela")
  )
    skunkStartle(s, ctx);
}
