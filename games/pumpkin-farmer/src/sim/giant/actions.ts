// The player's actions.
import { T } from "../tuning.js";
import { makeRng, next, gauss, chance } from "../rng.js";
import { clamp, round3, hash32, fill } from "../util.js";
import { LINES, line } from "../story.js";
import { fireNow } from "../events.js";
import { has, canAfford } from "../economy.js";
import { CL } from "../lines-giant.js";
import type { State, Ctx, ActionHandlers } from "../types.js";
import type { GiantPlant } from "../state.js";
import { endCreak } from "./creaks.js";
import { CAT, GL, GT, RADIO, RANK, clean, fail, ok } from "./ctx.js";
import { startSeeds } from "./germination.js";
import { fishIn } from "./model.js";
import { alive, hasFruit, plantOf, plants } from "./plants.js";
import { weekOf } from "./rituals.js";
import { checkSwing } from "./steps.js";
import { dialOpen, nextTapeDay, takeTape, tapeDayLabel } from "./tape.js";

// ------------------------------------------------------------ actions
const needFruit = (p: GiantPlant | null) =>
  alive(p) ? null : hasFruit(p) ? "she split" : "no fruit yet";
const setting = (ctx: Ctx, key: string, value: string | boolean | null) =>
  ctx.emit({ type: "giant/setting", key, value });
export const ACTIONS = {
  "giant/start": (s, a, ctx) => {
    if (s.clock.phase !== "grow" || s.giant.stage !== "tin")
      return fail("the seed is already started");
    startSeeds(
      s,
      ctx,
      typeof a.file === "number" && Number.isFinite(a.file) ? a.file : null,
    );
    ctx.goalDone("seed");
    ctx.goalDone("giantSeed");
    return ok;
  },
  "giant/regime": (s, a, ctx) => {
    if (!(a.regime in RANK)) return fail("Ease, Normal or Push");
    if (s.giant.transplantDay == null)
      return fail("she is still on the heat mat");
    if (!dialOpen(s))
      return fail("Old Moss shows you the water dial when she first creaks");
    if (s.giant.creaking && s.giant.regime !== a.regime) ctx.goalDone("creak");
    if (s.giant.regime !== a.regime) s.giant.regimeDay = s.clock.day;
    s.giant.regime = a.regime;
    setting(ctx, "regime", a.regime);
    ctx.goalDone("water");
    return ok;
  },
  "giant/soak": (s, _a, ctx) => {
    const ps = plants(s).filter((p) => p.transplantDay != null);
    if (!ps.length) return fail("she is still on the heat mat");
    let swing = false;
    for (const p of ps) {
      p.m = round3(clamp(p.m + GT.soak, 0, 1));
      swing = checkSwing(s, ctx, p) || swing;
    }
    ctx.emit({ type: "giant/soak", swing });
    if (swing) ctx.emit({ type: "toast", text: GL.swing, cls: "warn" });
    ctx.goalDone("water");
    return { ok: true, swing };
  },
  "giant/feed": (s, a, ctx) => {
    const F = GT.feed[a.feed];
    if (!F) return fail("none, kelp, fish or both");
    if (!s.unlocks.feed) return fail("Old Moss has not shown you feed yet");
    if (F.fromYear && (s.clock.year < F.fromYear || !s.unlocks.fish))
      return fail("fish emulsion arrives in year 2");
    if (s.giant.creaking && fishIn(s.giant.feed) && !fishIn(a.feed))
      ctx.goalDone("creak");
    s.giant.feed = a.feed;
    s.giant.feedWanted = null; // your choice beats the automatic switch-back
    setting(ctx, "feed", a.feed);
    ctx.goalDone("kelp");
    return ok;
  },
  "giant/shade": (s, a, ctx) => {
    if (!s.unlocks.shade) return fail("the sail is still in the barn");
    s.giant.shade = a.on ?? !s.giant.shade;
    setting(ctx, "shade", s.giant.shade);
    if (s.giant.shade) {
      ctx.goalDone("shade");
      if (s.giant.creaking) ctx.goalDone("creak");
    }
    return ok;
  },
  "giant/motor": (s, a, ctx) => {
    if (!has(s, "shadeMotor")) return fail("needs the shade motor");
    s.giant.motor = !!(a.on ?? !s.giant.motor);
    setting(ctx, "motor", s.giant.motor);
    return ok;
  },
  "giant/measure": (s, a, ctx) => {
    const p = plantOf(s, a.plot),
      d = s.clock.day;
    if (!p) return fail("no such plot");
    if (!s.unlocks.measure)
      return fail("Edna brings the tape to the Vine Crawl, Aug 1");
    if (!alive(p)) return fail(needFruit(p) ?? "no fruit yet");
    // [C] she rests between tapes (rulings R4): Edna tapes her every Sunday, so your own Measure is a treat, not a chore
    if (d < nextTapeDay(p))
      return fail(
        fill(CL.measure.cooldown, { day: tapeDayLabel(s, nextTapeDay(p)) }),
      );
    const r = takeTape(s, ctx, p, "you");
    ctx.goalDone("measure");
    return { ok: true, ...r };
  },
  "giant/knock": (s, a, ctx) => {
    const p = plantOf(s, a.plot);
    if (!alive(p)) return fail(needFruit(p) ?? "no fruit yet");
    // (at the Vine Crawl the Cove hushes for it, and the card has its own words for the knock: Old Moss stays quiet)
    const crawling = s.story.cards.some((c) => c.kind === "crawl"),
      pitch = knockPitch(s, p, crawling ? T.crawl.hush : 1);
    if (!s.giant.knocks++ && !crawling) ctx.say("moss", [GL.knock]);
    ctx.emit({ type: "giant/knock", plot: p.plot, pitch });
    return { ok: true, pitch };
  },
  "giant/talk": (s, a, ctx) => {
    const g = s.giant,
      p = g,
      d = s.clock.day;
    if (p.stage === "tin" || p.stage === "started")
      return fail("talk to her once she is up");
    const phrase = clamp(a.phrase | 0, 0, LINES.rituals.talk.length - 1);
    g.talkCount++;
    if (hasFruit(p)) {
      const w = weekOf(p, d);
      g.talks[w] = (g.talks[w] || 0) + 1;
    }
    ctx.emit({
      type: "giant/talk",
      phrase,
      text: LINES.rituals.talk[phrase] ?? "",
    });
    // 1 in 60 talks, at most once a year, she says "...thanks". Never logged, never mentioned.
    if (
      !g.thanked &&
      hasFruit(p) &&
      next(makeRng(hash32(s.seed, s.clock.year, g.talkCount, "thanks"))) <
        1 / CAT.thanks.odds
    ) {
      g.thanked = true;
      ctx.emit({ type: "giant/thanks" });
    }
    if (g.talkCount >= CAT.dedication.talks) fireNow(s, ctx, "dedication");
    ctx.goalDone("rituals");
    return ok;
  },
  "giant/radio": (s, a, ctx) => {
    if (a.station != null && !RADIO.includes(a.station))
      return fail("KQSC plays shanties, smooth jazz or The Vine Borers");
    s.giant.radio = a.station || null;
    setting(ctx, "radio", s.giant.radio);
    return ok;
  },
  "giant/hat": (s, a, ctx) => {
    s.giant.hat = !!(a.on ?? !s.giant.hat);
    setting(ctx, "hat", s.giant.hat);
    return ok;
  },
  "giant/name": (s, a) => {
    const p = plantOf(s, a.plot),
      name = clean(a.name, GT.nameMax);
    if (!p?.name || !name)
      return fail(p?.name ? "she needs a name" : "name her at the cull");
    if (s.clock.phase !== "grow" && s.clock.phase !== "october")
      return fail("too late to rename her");
    p.name = name;
    return ok;
  },
  "giant/rotate": (s, a, ctx) => {
    const p = plantOf(s, a.plot),
      d = s.clock.day,
      R = GT.rotate;
    if (s.clock.year < GT.rotateFromYear)
      return fail("Gran shows you rotating next year");
    if (!alive(p)) return fail(needFruit(p) ?? "no fruit yet");
    const t = d - p.setDay;
    if (p.rotated) return fail("she has already been turned");
    if (t < GT.rotateWindow[0] || t > GT.rotateWindow[1])
      return fail(
        `only from day ${GT.rotateWindow[0]} to ${GT.rotateWindow[1]} after set`,
      );
    p.rotated = true;
    // Stem-crack chance 1% + 1% per 100 lb of estimate: earlier is safer.
    if (chance(ctx.rng("giant"), R.crack + (R.crackPer100 * p.wc) / 100)) {
      p.stemCrack = true;
      ctx.emit({
        type: "toast",
        text: line(s, GL.stemCrack, { name: p.name }),
        cls: "bad",
      });
    } else
      ctx.emit({
        type: "toast",
        text: line(s, GL.rotated, { name: p.name }),
        cls: "good",
      });
    ctx.emit({ type: "giant/rotate", plot: p.plot, crack: p.stemCrack });
    ctx.goalDone("rotate");
    return { ok: true, crack: p.stemCrack };
  },
  "giant/treat": (s, a, ctx) => {
    const p = plantOf(s, a.plot);
    if (p?.softSpot) {
      endCreak(p, s.clock.day, "treated");
      ctx.emit({ type: "toast", text: GL.softTreated, cls: "good" });
      ctx.emit({ type: "giant/heal", plot: p.plot });
      return ok;
    }
    if (!p || p.split !== "crack") return fail("nothing to treat");
    if (p.treated) return fail("already treated");
    if (!canAfford(s, GT.treat.cost)) return fail("not enough cash");
    ctx.money(-GT.treat.cost, "giant");
    p.treated = true;
    ctx.emit({ type: "toast", text: GL.treated, cls: "good" });
    return ok;
  },
} satisfies ActionHandlers;

// The knock: a pitch that follows her density (corr ~0.5), keyed by the day so knocking twice sounds the same.
// [C] hush: at the Vine Crawl the whole Cove goes quiet for your knock (T.crawl.hush): its noise is the mean of that many
// keyed draws, so the Crawl's knock is the clearest of the year. hush 1 is the everyday knock, unchanged.
export function knockPitch(s: State, p: GiantPlant, hush = 1) {
  const K = GT.knock,
    c = GT.knockCorr;
  let z = 0;
  for (let k = 0; k < hush; k++) {
    const key = [
      s.seed,
      s.clock.year,
      s.clock.day,
      p.plot,
      "knock",
      ...(k ? [k] : []),
    ]; // (k = 0: the everyday knock's key)
    z += gauss(makeRng(hash32(...key)));
  }
  const read =
    p.secret.rho - 1 + K.rhoSd * Math.sqrt(1 / (c * c) - 1) * (z / hush);
  return round3(clamp(1 - K.k * read, K.range[0], K.range[1]));
}
