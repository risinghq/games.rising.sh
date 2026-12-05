// Fads (design §7, Y2+).
import { T } from "../tuning.js";
import { makeRng, next, pick, weighted } from "../rng.js";
import { hash32, fill } from "../util.js";
import type { State, Ctx } from "../types.js";
import type { PatchFad } from "../state.js";
import { VARIETIES, specOf } from "./ctx.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";

// ------------------------------------------------------------ fads (§7, Y2+)
export function makeFad(s: State, year: number): PatchFad | null {
  if (year < 2) return null;
  const r = makeRng(hash32(s.seed, year, "fad")),
    F = T.species.fads;
  const pool = VARIETIES.filter((v) => {
    const sp = specOf(v);
    return !!sp?.large && sp.unlock <= year;
  });
  const weights = pool.map((v): [string, number] => [
    v,
    v === "classic" ? 1 : specOf(v)?.unlock === year ? 4 : 2,
  ]);
  const variety = weighted(r, weights) ?? "classic";
  const confidence =
    Math.round(
      (F.confidence[0] + next(r) * (F.confidence[1] - F.confidence[0])) * 20,
    ) / 20;
  const held = next(r) < confidence;
  const viral =
    !held && next(r) < F.viral
      ? pick(
          r,
          pool.filter((v) => v !== variety),
        )
      : null;
  return { year, variety, confidence, held, viral, revealed: false };
}
export function revealFad(s: State, ctx: Ctx, intro: boolean) {
  const f = s.patch.fad;
  if (!f || f.revealed) return;
  f.revealed = true;
  const E = LINES.edna,
    vars = {
      VARIETY: vname(f.variety).toUpperCase(),
      VIRAL: vname(f.viral || "").toUpperCase(),
    };
  const text = fill(f.held ? E.held : f.viral ? E.flipped : E.fizzled, vars);
  ctx.say("edna", [text], intro ? {} : {});
  ctx.story("fad", f.held ? 8 : 22, {
    variety: f.variety,
    held: f.held,
    viral: f.viral,
  });
}
