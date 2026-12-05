// Prettiest (design §8).
import { next, gauss } from "../rng.js";
import type { Rng } from "../rng.js";
import { clamp } from "../util.js";
import * as gen from "../genetics.js";
import type { State } from "../types.js";
import type { WeighoffPrettyBoard } from "../state.js";
import { WO, hrng } from "./ctx.js";
import { judgesFor, plantOfEntry } from "./lookups.js";

// ------------------------------------------------------------ Prettiest (design §8)
export function scorePretty(s: State) {
  const wo = s.weighoff,
    judges = judgesFor(s.clock.year),
    board: WeighoffPrettyBoard[] = [];
  const card = (x: number) => Math.round(clamp(x, 0, 10) * 10) / 10;
  for (const e of wo.entries) {
    if (e.gag) continue;
    const r = hrng(s, "pretty", e.id);
    let raw: number[];
    if (e.you) {
      const p = plantOfEntry(s, e);
      if (!p) continue;
      const f = gen.prettyFeatures(s, p);
      if (f.mustache) {
        board.push({ id: e.id, cards: null, total: 0, mustache: true });
        continue;
      }
      const sc = gen.judgeScores(
        f,
        judges.filter((j) => j !== "moss"),
      );
      raw = judges.map((j) =>
        j === "moss" ? mossCard(r) : (sc.find((x) => x.id === j)?.score ?? 0),
      );
    } else {
      const total = 30 * (e.beauty ?? 0) + WO.pretty.rivalSd * gauss(r);
      raw = judges.map((j) =>
        j === "moss" ? mossCard(r) : total / 3 + 0.35 * gauss(r),
      );
    }
    const cards = raw.map(card);
    board.push({
      id: e.id,
      cards,
      total: Math.round(cards.reduce((a, b) => a + b, 0) * 10) / 10,
    });
  }
  const ranked = board
    .filter((b) => !b.mustache)
    .sort((a, b) => b.total - a.total);
  ranked.forEach((b, i) => {
    b.place = i + 1;
  });
  const mine = ranked.filter((b) => b.id.startsWith("you"));
  wo.pretty = {
    judges,
    board,
    ranked: ranked.map((b) => b.id),
    place: mine[0]?.place ?? null,
    asleep: next(hrng(s, "moss")) < WO.pretty.judges.moss.asleep,
  };
}
// Old Moss judges by feel: 5.0 or 9.5, at random
const mossCard = (r: Rng) =>
  WO.pretty.judges.moss.scores[next(r) < 0.5 ? 0 : 1] ?? 5;
