// Old Moss's tips, from real hidden state.
import { T } from "../tuning.js";
import type { Rng } from "../rng.js";
import { next, chance, int, pick } from "../rng.js";
import { own } from "../util.js";
import { LINES, line, markChatter, fresh } from "../story.js";
import { MOSS, MOSS_NOTICE } from "../lines-mischief.js";
import type { State, Ctx, FreshEntry } from "../types.js";
import type { GiantPlant } from "../state.js";
import { CAT, D, GT, RITUALS } from "./ctx.js";
import { mainAlive } from "./plants.js";
import { secretOf } from "./rituals.js";

// ------------------------------------------------------------ Old Moss's tips (from real hidden state)
function mistimedRow(s: State) {
  const rows = s.patch?.rows || [],
    d = s.clock.day,
    w1 = D("Oct 3"),
    w4 = D("Oct 25");
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.variety == null) continue;
    const V = own(T.varieties, row.variety);
    if (!V || row.plantedDay == null || !(row.progress < V.dtm)) continue;
    const ripe = d + (V.dtm - row.progress) / 0.8;
    if (ripe + V.prime < w1) return { row: r + 1, early: true };
    if (ripe > w4) return { row: r + 1, early: false };
  }
  return null;
}
// [A] Every pool is a no-repeat pick (story.fresh, plan §3.1): the originals (story.js LINES.tips) plus lines-mischief.js's
// MOSS, keyed by topic, so Old Moss never says the same line twice in a row and a pool is used up before a line comes round
// again, across years. The hidden-state logic is unchanged: some tips are a week late, some are wrong.
export type TipKey =
  | "tense"
  | "easy"
  | "tenseLate"
  | "easyLate"
  | "dense"
  | "airy";
export type Topic =
  | "stress"
  | "rho"
  | "ritual"
  | "row"
  | "lore"
  | "notice"
  | "mood";
const tipPool = (key: TipKey) => [...LINES.tips[key], ...MOSS[key]];
function tipText(
  s: State,
  rng: Rng,
  topic: Topic,
  mode: string,
  p: GiantPlant,
  row: { row: number; early: boolean } | null,
) {
  const TP = LINES.tips,
    sec = secretOf(s);
  const wrong = mode === "wrong",
    pk = (key: string, list: readonly FreshEntry[]): string =>
      fresh(s, rng, `moss.${key}`, list) ?? "";
  if (topic === "stress") {
    const now = p.stressHist.at(-1) ?? 0,
      then = p.stressHist[0] ?? now,
      x = mode === "late" ? then : now;
    const tense = x > 0.45 !== wrong,
      key =
        mode === "late"
          ? tense
            ? "tenseLate"
            : "easyLate"
          : tense
            ? "tense"
            : "easy";
    return pk(key, tipPool(key));
  }
  if (topic === "rho") {
    const key = p.secret.rho >= 1 !== wrong ? "dense" : "airy";
    return pk(key, tipPool(key));
  }
  if (topic === "ritual") {
    s.giant.tipRitual++;
    const right = chance(rng, GT.rituals.hintRight),
      r = right
        ? sec.ritual
        : (pick(
            rng,
            RITUALS.filter((x) => x !== sec.ritual),
          ) ?? sec.ritual);
    const base = own(TP.ritual, r);
    return pk(`ritual.${r}`, [
      ...(base ? [base] : []),
      ...(own(MOSS.ritual, r) ?? []),
    ]);
  }
  if (topic === "row") {
    if (!row) return "";
    const key = row.early !== wrong ? "rowEarly" : "rowLate";
    return line(s, pk(key, [TP[key], ...MOSS[key]]), { row: row.row });
  }
  if (topic === "lore") return pk("lore", MOSS.lore);
  if (topic === "notice") return line(s, pk("notice", MOSS_NOTICE));
  s.giant.moodYear = s.clock.year; // Marlene's mood: once a year, from year 3
  const moods = Object.keys(LINES.moss.mood);
  return (
    own(
      LINES.moss.mood,
      wrong
        ? pick(
            rng,
            moods.filter((m) => m !== s.weather.archetype),
          )
        : s.weather.archetype,
    ) ?? LINES.moss.mood.normal
  );
}
export function mossTip(s: State, ctx: Ctx) {
  // its own stream: a tip that waits for a quiet moment (design §3) leaves the giant's growth exactly as it was
  const g = s.giant,
    rng = ctx.rng("chatter"),
    M = CAT.moss_tip,
    d = s.clock.day,
    p = mainAlive(s);
  markChatter(s);
  g.tipNext = d + int(rng, M.every[0], M.every[1]);
  const topics: Topic[] = [];
  if (p) topics.push("stress", "rho");
  if (g.tipRitual < GT.rituals.hintsPerYear && p)
    topics.push("ritual", "ritual");
  const row = mistimedRow(s);
  if (row) topics.push("row");
  // [A] Marlene's mood is a years-3+ line, at most once a year ("Marlene seems... herself" was said 44-48 times a career);
  // otherwise Old Moss remembers things, or notices the farm
  if (
    s.clock.year >= T.weather.archetypeFromYear &&
    g.moodYear !== s.clock.year
  )
    topics.push("mood");
  topics.push("lore");
  if (MOSS_NOTICE.some((e) => e.when(s))) topics.push("notice");
  const u = next(rng),
    mode = u < M.now ? "now" : u < M.now + M.late ? "late" : "wrong";
  const text = tipText(s, rng, pick(rng, topics), mode, p || g, row);
  // he dozes off mid-line now and then, never on a short one (plan §3.1: "Marlene seems...... zzz.")
  if (text.length >= 40 && chance(rng, M.doze)) {
    const cut = Math.max(10, Math.floor(text.length * 0.45)),
      at = text.lastIndexOf(" ", cut);
    ctx.say("moss", [text.slice(0, at > 0 ? at : cut) + LINES.tips.doze]);
    g.tipPending = {
      day: d + M.dozeDays,
      text: `${LINES.tips.dozeEnd} ${text}`,
    };
  } else ctx.say("moss", [text]);
}
// [A] Old Moss's tips go through the moments queue (mischief.js queues a 'tip' moment when one is due, rulings R2):
// tipDue says one is due; tipDoze finishes a line he dozed off in the middle of.
export function tipDue(s: State) {
  const g = s.giant;
  return (
    s.clock.phase === "grow" &&
    !!g &&
    s.clock.day >= g.tipNext &&
    (s.events.year.moss_tip || 0) < CAT.moss_tip.cap &&
    (s.clock.year > 1 || s.story.beats["giant.kelp"] !== undefined)
  );
}
export function tipDoze(s: State, ctx: Ctx) {
  const g = s.giant;
  if (!g?.tipPending || s.clock.phase !== "grow") return;
  ctx.say("moss", [g.tipPending.text]);
  g.tipPending = null;
}
