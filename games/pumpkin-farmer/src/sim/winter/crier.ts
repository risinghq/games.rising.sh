// The Quarter Sun Crier: the year-end edition.
import { T } from "../tuning.js";
import { HALLOWEEN, label } from "../calendar.js";
import { makeRng, pick, shuffle } from "../rng.js";
import { hash32, fill, own, round3 } from "../util.js";
import { LINES, SPEAKERS, yearLog } from "../story.js";
import { CATALOGUE, count, forYear } from "../economy.js";
import { genYear, inShare } from "../weather.js";
import { PATCH_LINES as PL } from "../patch.js";
import { judgesFor } from "../weighoff.js";
import type { State, Vars } from "../types.js";
import type { WinterEdition } from "../state.js";
import { LW, MONTHS, MONTH_LONG } from "./ctx.js";
import { porchPlant } from "./porch.js";

// ------------------------------------------------------------ the Quarter Sun Crier (year-end edition)
export const tmplOf = (id: string) =>
  own(LINES.wo.crier, id) ?? own(LINES.crier, id) ?? null;
export const filled = (str: string, v: Vars | undefined) => {
  const t = fill(str, v);
  return /\{\w+\}/.test(t) ? null : t;
};
export function baseVars(s: State) {
  const p = porchPlant(s) || s.giant;
  return {
    FARM: s.meta.farmName.toUpperCase(),
    NAME: (p?.name || "HER").toUpperCase(),
    X: Math.round(inShare(s, HALLOWEEN) * 100),
  };
}
function marleneYear(s: State) {
  const days = s.weather.days || [];
  const by: Record<string, number[]> = Object.fromEntries(
    MONTHS.map((m): [string, number[]] => [m, []]),
  );
  days.forEach((d, i) => {
    const m = label(i).split(" ")[0] ?? "";
    by[m]?.push(d.f);
  });
  const mean = (a: number[] = []) =>
    a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const foggiest =
      MONTHS.slice().sort((a, b) => mean(by[b]) - mean(by[a]))[0] ?? "Oct",
    month = own(MONTH_LONG, foggiest) ?? foggiest;
  const heat = days.filter((d, i) => d.heat && !days[i - 1]?.heat).length,
    rain = days.filter((d) => d.rain).length;
  const pct = Math.round(inShare(s, HALLOWEEN) * 100);
  return {
    pct,
    month,
    heat,
    rain,
    text: fill(LW.marlene, { pct, month, heat, rain }),
    spark: MONTHS.map((m) => round3(mean(by[m]))),
  };
}
// The headline is the year's best-scored story beat that has a headline template; the next two make the briefs.
export function crierEdition(s: State): WinterEdition {
  const y = s.clock.year,
    r = makeRng(hash32(s.seed, y, "crier")),
    V = baseVars(s);
  const log = yearLog(s, y);
  const used = new Set<string>(),
    items: {
      id: string;
      score: number;
      head: string | null;
      brief: string | null;
    }[] = [];
  for (const e of log) {
    if (used.has(e.id)) continue;
    const t = tmplOf(e.id),
      vars = { ...V, ...varsOf(e.vars) };
    const head = t && filled(t.text, vars);
    const brief = filled(own(LW.briefs, e.id) ?? "", vars) || head;
    if (!head && !brief) continue;
    used.add(e.id);
    items.push({ id: e.id, score: e.score, head, brief });
  }
  const top = items.find((x) => x.head);
  const headline = top?.head || fill(LINES.crier.marlene.text, V);
  const sub = top?.id === "record" ? LINES.crier.record.alt : null;
  const briefs = items
    .filter((x) => x !== top)
    .slice(0, 2)
    .flatMap((x) => x.brief ?? []);
  // next year: the fad, the judges, Marlene's mood (Old Moss, right 70% of the time)
  const nf = s.patch?.nextFad;
  const fad = nf
    ? fill(LW.fad, {
        Variety: own(PL.names, nf.variety) ?? nf.variety,
        conf: Math.round((nf.confidence || 0) * 100),
      })
    : null;
  const judges = fill(LW.judges, {
    judges: judgesFor(y + 1)
      .map((j) => own(SPEAKERS, j)?.name ?? j)
      .join(", "),
  });
  const mood =
    y + 1 >= T.weather.archetypeFromYear
      ? fill(LW.mood, {
          hint:
            own(LINES.moss.mood, genYear(s.seed, y + 1).hint) ??
            LINES.moss.mood.normal,
        })
      : null;
  // two letters to the editor: one argues about which superstition works
  const rituals = ["talk", "hat", "moon", "radio", "secret"],
    others = Object.keys(LW.letters).filter((k) => !rituals.includes(k));
  const letters = [pick(r, rituals), pick(r, others)].map(
    (k) => own(LW.letters, k) ?? "",
  );
  const record = s.weighoff?.history?.at(-1)?.record;
  const column = record
    ? [LW.oldTimer.record]
    : shuffle(r, LW.oldTimer.lines).slice(0, 2);
  // a classified teasing something the shop has next winter that you don't own yet (new items first)
  const fy = forYear(s);
  const ads = Object.values(CATALOGUE).filter(
    (it) =>
      own(LW.classifieds, it.id) &&
      it.from <= fy &&
      count(s, it.id) < (it.max || 1) &&
      own(s.hires, it.id) !== fy,
  );
  const fresh = ads.filter((it) => it.from === fy);
  const ad = fresh.length ? pick(r, fresh) : ads.length ? pick(r, ads) : null;
  return {
    year: y,
    headline,
    sub,
    briefs,
    marlene: marleneYear(s),
    fad,
    judges,
    mood,
    letters,
    column,
    classified: (ad && own(LW.classifieds, ad.id)) || LW.classifieds.forklift,
    classifiedItem: ad?.id ?? "forklift",
  };
}
// a story beat's vars, plus UPPERCASE copies for the headline templates ({NAME}, {R} = row number)
export function varsOf(v: Vars = {}): Vars {
  const out: Vars = { ...v };
  for (const [k, x] of Object.entries(v))
    if (out[k.toUpperCase()] === undefined)
      out[k.toUpperCase()] = typeof x === "string" ? x.toUpperCase() : x;
  if (typeof v["row"] === "number" && out["R"] === undefined)
    out["R"] = v["row"] + 1;
  return out;
}
