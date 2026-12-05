// The giant pumpkin (design §6): seed start, transplant, water regimen and swings, feed, shade, pollination at dawn,
// cull and name, growth (logistic in time x daily care quality), two-stage creaks and splits, OTT and the chart, the
// HIDDEN true weight, other risks, the superstitions (one secretly real), Old Moss's tips, the September Crier card,
// and the second plot (Y3, sim). Genetics live in genetics.js.
//
// What the player should feel at each step (design §13), and what makes it so:
//   Grandpa's tin (Apr 1)  lineage and hope. Three plain taps on her sheet (lid, nick, mat), a backup "just in case".
//   Moving Day (May 1)     [C] the forecast's first job: pick a morning from Hal's forecast; a clear one roots her in a
//                          day (a new leaf next morning), a foggy one and she sulks 3-5 days, drooping, and flowers later.
//   Kelp (Jun 5)           [C] Old Moss's first visit: a trade, money for size ("$2 a day ... about 6% heavier").
//   Pollination (Jul)      [C] count the bees: 8 out on a clear dawn (they take 92%), 1 in fog (50%); your own paws take
//                          80% any dawn; or not today. Year 1 shows no odds: the bees are the stakes.
//   Cull and name          bittersweet, then attachment: three fruits on the vine, keep one, give her a name. Vance's
//                          receipt comes at her first creak.
//   The tape (Aug)         [C] wonder in public: the first tape at the Vine Crawl, then Edna's Sunday tape and your own
//                          Measure every few days, each with a pace line ("on pace for ~800 · Vance usually ~930").
//   Shade (Aug)            read Hal's forecast: down on a heat day is x0.75 growth, x2.5 stress and sunscald; up on a
//                          foggy day costs 10%, so "always up" is the safe floor and "by the forecast" the best mean.
//   Creak (Aug-Sep)        tension and push-your-luck: every split is preceded by a creak (100%, by construction); the
//                          creak lesson brings the water dial (Ease / Normal / Push: "wetter grows faster, wetter splits");
//                          easing off (Ease, shade, no fish) makes healing likely; riding it keeps the growth.
//   Split                  heartbreak you saw coming. A blowout is The One That Got Away; a surface crack keeps hope
//                          alive until the inspection (25% secretly reach the cavity, 10% if treated).
//   September Crier        sizing up rivals; telling buys buzz and gawkers, and draws the raccoons.
//   Rituals                folklore. Exactly one is secretly real (seed-hashed), worth at most ~2%: arguable, never sure.
//   The reveal             the chart flatters Heavy water and undersells kelp: |% vs chart| ~4%, half go heavy.
//
// s.giant is the main plant (plot 1) plus the corner's shared settings. Render/UI-facing fields:
//   stage 'tin'|'started'|'sprout'|'seedling'|'vine'|'flower'|'set'|'fruit' (weigh-off/winter slices may set
//     'weighed'|'carved'|'gone'), name, seed { id, short, name, source }, t (days since set), wc (chart size, lb: what the
//     tape sees), est (latest measured chart estimate), ottShown, measures [{ day, ott, est }], bestPerDay, m (moisture),
//     swing (days left), creaking, softSpot, creaks [{ day, end, outcome, practice }], split null|'blowout'|'crack',
//     cracked, treated, scars (total marks), scarsBy { sunscald, crack, heist, scuff }, color 'O'|'S'|'T'|'W', stripe,
//     shape 'tall'|'round'|'flat', evenness, cull 'safe'|'stump'|'round'|'twins', twins, rotated, stemCrack, mustache,
//     father { kind, name, line }, hat, moon (days from full at set), vigorHint, plot2 (the same plant shape, or null)
//   corner: regime 'light'|'normal'|'heavy', feed 'none'|'kelp'|'fish'|'both', shade, motor, radio, hat (lucky hat now),
//     kelpFree (days), crier { told, est, day } | null, talks { [week]: n }, talkCount, history
//     [{ year, name, measures, result, split, creaks }] (the notebook's last-year overlay)
// HIDDEN: plant.secret = { vigor, potEff, rhoZ, cavityU, rho, wTrue } is NEVER read by src/ui or src/render (a test
//   enforces it). The sign shows "est. 1,2?? lb". Only the weigh-off slice reads the scale through trueWeight().
//
// For the weigh-off slice (next wave) — everything the inspection, Prettiest and the reveal need:
//   enterable(s) -> [plant] that can be entered (not blown out); plant fields above; publishedEstimate(s, p) (yours: the
//   latest chart estimate); chartEstimate(s, p) (the Weighmaster's own tape on the day); trueWeight(s, p) (the scale);
//   hiddenCavity(p) (a surface crack that secretly reached the cavity: EXHIBITION ONLY at inspection);
//   genetics.prettyFeatures(s, p) (colour, evenness, shape, symmetry, stem, scars, mustache); ritualsKept(s, p);
//   addScar(s, p, 'heist'|'scuff', n); markMustache(s, p); recordResult(s, p, { W, place, exhibition, dq, pct, pretty })
//   (pedigree names and next year's seed lot use it; if the slice never calls it a fallback records the true weight);
//   crierEffects(s) (buzz floor, gawkers, heist interest from telling the Crier); heistInterest(s) (Crier + fish parts).
// Out-events: giant/start, giant/germinated, giant/transplant, giant/flower, giant/set, giant/noset, giant/cull,
//   giant/measure (tape anim), giant/measured { plot, ott, est, delta, days, perDay, record }, giant/knock { pitch },
//   giant/creak { plot, practice, soft }, giant/heal, giant/split { plot, kind }, giant/soak { swing }, giant/swing,
//   giant/scald, giant/talk { phrase }, giant/thanks (UI only, never logged), giant/crier { told }, giant/rotate { crack },
//   giant/grow { plot, gain } (overnight), giant/setting { key, value }.
export { RITUALS, RADIO, GLIDE } from "./ctx.js";
export type { Fruiting } from "./ctx.js";
export { plants, plantOf, hasFruit, alive } from "./plants.js";
export {
  ottOf,
  chartOf,
  cWater,
  cLight,
  slowdown,
  target,
  stressOf,
} from "./model.js";
export { secretOf, ritualKept, ritualsKept, moonInfo } from "./rituals.js";
export {
  tape,
  enterable,
  publishedEstimate,
  chartEstimate,
  trueWeight,
  hiddenCavity,
  addScar,
  markMustache,
  recordResult,
  crierEffects,
  heistInterest,
  rivalBoasts,
} from "./weight.js";
export { rootDaysFor } from "./moving.js";
export { beesOut, rootOdds, setChanceOf } from "./odds.js";
export { estText } from "./cards.js";
export { tipDue, tipDoze } from "./tips.js";
export { knockPitch } from "./actions.js";
export { takeTape, nextTapeDay, dialOpen } from "./tape.js";
export { vanceUsual, pace } from "./pace.js";
export { botChoice } from "./bots.js";
export { commas, fraction, consequence } from "./consequence.js";
import { label, dowName } from "../calendar.js";
import { chance } from "../rng.js";
import { round3, fill, own } from "../util.js";
import { line } from "../story.js";
import { fireNow } from "../events.js";
import { has } from "../economy.js";
import * as gen from "../genetics.js";
import { CL } from "../lines-giant.js";
import type { SimModule, State, Ctx } from "../types.js";
import { ACTIONS } from "./actions.js";
import { BEATS } from "./beats.js";
import { bot } from "./bots.js";
import { crierCard, estText, fatherFor, setFruit } from "./cards.js";
import { beesOut, setChanceOf } from "./odds.js";
import { cullLabel } from "./consequence.js";
import { D, GL, GT, Y1, clean, growing } from "./ctx.js";
import { EVENTS } from "./events.js";
import { dawnStep, queued, startSeeds } from "./germination.js";
import { movingCard, rootingStep, transplant } from "./moving.js";
import { night } from "./night.js";
import { alive, hasFruit, plantOf, plants, setup } from "./plants.js";
import {
  fileReceipt,
  logChoice,
  receiptLine,
  receiptSaid,
} from "./receipts.js";
import { payFeed, refill, stageStep } from "./steps.js";
import {
  chartEstimate,
  hiddenCavity,
  recordResult,
  trueWeight,
} from "./weight.js";

// ------------------------------------------------------------ the morning, in stages
/** The tin: a year 2+ goal to start the seed, and the start itself when she is left too long. */
function seedStart(s: State, ctx: Ctx) {
  const g = s.giant;
  const d = s.clock.day;
  if (d === 0 && s.clock.year > 1 && g.stage === "tin")
    ctx.goal("giantSeed", GL.goalSeed, {
      kind: "station",
      id: "giant",
      control: "start",
    });
  if (g.stage === "tin" && d >= GT.autoStart && s.clock.phase === "grow") {
    startSeeds(s, ctx);
    ctx.say("gran", [GL.autoStart]);
    ctx.goalDone("seed");
    ctx.goalDone("giantSeed");
  }
}

/** [C] years 2+: Moving Day is a card every May 1 (year 1's is Gran's lesson, the giant.moving beat). */
function movingDay(s: State, ctx: Ctx) {
  const g = s.giant;
  const cables = has(s, "cables") ? GT.cablesDays : 0;
  const due =
    s.clock.year > 1 &&
    s.clock.phase === "grow" &&
    !g.moving &&
    g.stage === "sprout" &&
    s.clock.day >= D(Y1.moving) - cables;
  if (due && !queued(s, "moving")) movingCard(s, ctx);
}

/**
 * [C] receipts at a visible event (rulings R9): the heat breaking (Hal, after
 * the shade), and Vance's at her first creak, or on cullBy if she never creaked.
 */
function fileReceipts(s: State, ctx: Ctx) {
  const g = s.giant;
  const d = s.clock.day;
  const yday = s.weather.days[d - 1];
  if (s.weather.heat && !yday?.heat) g.wave = { from: d, scalds: 0 };
  else if (
    !s.weather.heat &&
    yday?.heat &&
    g.wave &&
    s.unlocks.shade &&
    alive(g)
  ) {
    fileReceipt(s, ctx, { which: "heat", scalds: g.wave.scalds });
    g.wave = null;
  }
  if (d >= D(GT.receipts.cullBy) && alive(g) && g.cull)
    fileReceipt(s, ctx, { which: "cull", creaked: false });
}

/** Years 2+: the September Crier's card, once. */
function crierDay(s: State, ctx: Ctx) {
  const g = s.giant;
  const d = s.clock.day;
  const due =
    s.clock.year > 1 &&
    d >= D(Y1.crier) &&
    !g.crier &&
    s.clock.phase === "grow" &&
    alive(g);
  if (!due || queued(s, "crier")) return;
  crierCard(s, ctx);
  g.crier = { told: false, est: null, day: d, pending: true };
}

/** The colour shows by August: a white or striped sport is a story. */
function showMutation(s: State, ctx: Ctx) {
  const g = s.giant;
  const shows =
    s.clock.day >= D("Aug 1") &&
    alive(g) &&
    g.genome.mut &&
    !g.mutationShown &&
    (g.color === "W" || g.stripe);
  if (!shows) return;
  g.mutationShown = true;
  g.mutation = g.color === "W" ? "white" : "stripe";
  if (fireNow(s, ctx, "mutation"))
    ctx.story("mutation", 30, { NAME: (g.name || "her").toUpperCase() });
}

/** The alert when the fruit runs dry, and its end once she has drunk. */
function thirst(s: State, ctx: Ctx) {
  const g = s.giant;
  const [lo, hi] = GT.thirsty;
  if (!g.thirsty && hasFruit(g) && g.m < lo) {
    g.thirsty = true;
    ctx.alert("giantThirsty", {
      text: line(s, GL.thirsty, { name: g.name || "Your giant" }),
      cls: "warn",
    });
  }
  if (g.thirsty && g.m >= hi) g.thirsty = false;
}

function dayStart(s: State, ctx: Ctx) {
  if (!growing(s)) return;
  const g = s.giant;
  const d = s.clock.day;
  seedStart(s, ctx);
  movingDay(s, ctx);
  for (const p of plants(s)) stageStep(s, ctx, p, d);
  for (const p of plants(s)) rootingStep(s, ctx, p, d);
  if (g.transplantDay == null) return;
  fileReceipts(s, ctx);
  if (has(s, "shadeMotor") && g.motor && s.unlocks.shade)
    g.shade = !!g.motorCall;
  payFeed(s, ctx);
  for (const p of plants(s)) if (p.transplantDay != null) refill(s, ctx, p);
  crierDay(s, ctx);
  for (const p of plants(s)) dawnStep(s, ctx, p, d);
  showMutation(s, ctx);
  thirst(s, ctx);
}

// ------------------------------------------------------------ module
export default {
  id: "giant",
  init(s) {
    setup(s, null);
  },
  newYear(s: State) {
    setup(s, s.giant);
  },
  dayStart,
  dayEnd(s: State, ctx) {
    if (!growing(s)) return;
    const g = s.giant,
      d = s.clock.day;
    for (const p of plants(s)) night(s, ctx, p, d);
    if (g.kelpFree > 0 && g.transplantDay != null) g.kelpFree--;
    g.motorCall = s.weather.forecast?.[0]?.heat ? 1 : 0;
  },
  phase(s: State, ctx: Ctx, from, to) {
    if (from === "weighoff" && to === "halloween") {
      // FALLBACK until the weigh-off slice records results: the honest scale, a hidden cavity is exhibition only
      for (const p of plants(s))
        if (hasFruit(p) && !p.result) {
          const W = trueWeight(s, p),
            E = chartEstimate(s, p);
          recordResult(s, p, {
            W: alive(p) ? W : null,
            pct: alive(p) && E ? round3(W / E - 1) : null,
            place: null,
            exhibition: hiddenCavity(p) || p.split === "blowout",
            dq: p.split === "blowout",
            fallback: true,
          });
        }
    }
    if (from === "halloween" && to === "winter") {
      const best = plants(s)
        .filter((p) => hasFruit(p) && (p.split !== "blowout" || p.seedsOk))
        .sort((a, b) => (b.result?.W || b.wc) - (a.result?.W || a.wc))[0];
      if (s.genetics.lotYear !== s.clock.year) {
        const lot = gen.scoopSeeds(s, ctx, best);
        if (!lot.length)
          ctx.emit({ type: "toast", text: GL.noSeeds, cls: "warn" });
      }
    }
    if (to === "winter") {
      const g = s.giant;
      g.history = [
        ...g.history.slice(-4),
        {
          year: s.clock.year,
          name: g.name,
          measures: g.measures.map((m) => ({
            t: m.day - (g.setDay ?? m.day),
            est: m.est,
          })),
          result: g.result
            ? {
                W: g.result.W,
                place: g.result.place ?? null,
                exhibition: !!g.result.exhibition,
              }
            : null,
          split: g.split,
          creaks: g.creaks.length,
        },
      ];
    }
  },
  actions: ACTIONS,
  cards: {
    // [C] Moving Day: the morning she goes out (this morning moves her now; a later one on that morning)
    moving(s, card, choice, ctx) {
      const g = s.giant,
        k = Math.max(
          0,
          Math.min((card.data.days || []).length - 1, +choice || 0),
        ),
        day = card.data.days?.[k] ?? s.clock.day;
      if (g.moving || g.transplantDay != null) return undefined;
      g.moving = {
        day,
        pick: k,
        fc: card.data.fc?.[k] ?? null,
        f: null,
        rootDays: null,
        rootedDay: null,
        foggier: false,
      };
      logChoice(s, "moving", card.data.choices?.[k]?.label || label(day));
      ctx.emit({
        type: "giant/moving",
        day,
        pick: k,
        text: fill(CL.moving.picked, {
          day:
            k === 0
              ? "this morning"
              : k === 1
                ? "tomorrow"
                : dowName(day, true),
        }),
      });
      if (day <= s.clock.day) {
        const cables = has(s, "cables") ? GT.cablesDays : 0;
        for (const p of plants(s))
          if (p.stage === "sprout") transplant(s, ctx, p, s.clock.day, cables);
      }
      return undefined;
    },
    pollinate(s, card, choice, ctx) {
      const p = plantOf(s, card.data.plot),
        d = s.clock.day;
      if (!p || p.setDay != null) return undefined;
      if (choice === "wait") {
        p.dawn++;
        p.cardDay = d + 1;
        ctx.emit({ type: "toast", text: GL.waited, cls: "" });
        return undefined;
      }
      const father = fatherFor(s, p, choice),
        f = s.weather.f,
        bees = choice === "open";
      if (!chance(ctx.rng("giant"), setChanceOf(f, choice))) {
        p.fails++;
        p.cardDay = d + GT.failedSetDelay;
        ctx.emit({ type: "giant/noset", plot: p.plot });
        ctx.emit({ type: "toast", text: GL.noSet, cls: "warn" });
        return undefined;
      }
      setFruit(s, ctx, p, father);
      // [C] Old Moss's receipt follows SHE TOOK (rulings R9): how she took, and whether reading the bees paid
      if (p.plot === 1) {
        const fog = beesOut(f) < GT.set.beesShown[0];
        logChoice(
          s,
          "dawn",
          `${bees ? CL.dawn.bees : CL.dawn.paws}, ${fog ? "a fog dawn" : "a clear dawn"}`,
        );
        fileReceipt(s, ctx, {
          which: "dawn",
          how: bees ? "bees" : "paws",
          fog,
          late: p.fails > 0 || p.dawn > 1,
        });
      }
      return undefined;
    },
    cull(s, card, choice, ctx, a) {
      const p = plantOf(s, card.data.plot);
      if (!p || p.stage !== "set") return undefined;
      p.cull = choice;
      p.twins = choice === "twins";
      p.secret.potEff *= own(GT.cull, choice) ?? 1;
      p.name = clean(a.name, GT.nameMax) || card.data.names?.[0] || "Big Earl";
      p.stage = "fruit";
      if (p.plot === 1)
        logChoice(s, "cull", `${cullLabel(choice)?.[0] ?? choice}: ${p.name}`);
      ctx.emit({ type: "giant/cull", plot: p.plot, choice });
      if (s.firsts?.career?.named)
        ctx.emit({
          type: "toast",
          text: line(s, GL.meet, { name: p.name }),
          cls: "good",
        }); // (MEET {NAME} the first time)
      if (choice === "twins") ctx.say("vance", [GL.twins]);
      ctx.story("named", 1, { name: p.name });
      return undefined;
    },
    crier(s, card, choice, ctx) {
      const told = choice === "tell";
      s.giant.crier = {
        told,
        est: told ? card.data.est : null,
        day: s.clock.day,
      };
      logChoice(
        s,
        "crier",
        told
          ? line(s, CL.crier.tell[0] ?? "", { est: estText(card.data.est) })
          : (CL.crier.secret[0] ?? ""),
      );
      if (told && s.rep)
        s.rep.buzz = round3(Math.max(s.rep.buzz || 0, GT.crier.buzz)); // the Cove reads it before W1
      ctx.say("edna", [told ? GL.tellCrier : GL.keepSecret]);
      ctx.emit({ type: "giant/crier", told });
      if (told) ctx.story("crierTold", 5, { est: card.data.est });
      return undefined;
    },
  },
  beats: BEATS,
  events: EVENTS,
  // [C] the receipts (filed by fileReceipt, said through the moments queue at the next quiet window)
  moments: {
    giantReceipt: {
      run(s, ctx: Ctx, m) {
        const r = receiptLine(s, m.data);
        if (!r) return;
        ctx.say(r[0], [r[1]]);
        receiptSaid(s, r[1]);
        logChoice(s, `receipt:${m.data.which}`, r[1]);
      },
      drop(s, _ctx, m) {
        const r = receiptLine(s, m.data);
        if (r) logChoice(s, `receipt:${m.data.which}`, r[1]);
      }, // filed in the Notebook
    },
  },
  // a goal lets go when its moment has passed (story.js): the honey is in, the creak went quiet or split
  goals: { creak: (s) => plants(s).some((p) => p.creaking) },
  bot,
  summary(s: State) {
    const g = s.giant;
    return {
      giantW: alive(g) ? trueWeight(s, g) : 0,
      giantEst: g.est,
      giantSplit: g.split ? 1 : 0,
      giantBlowout: g.split === "blowout" ? 1 : 0,
      giantCreaks: g.creaks.length,
    };
  },
} satisfies SimModule;
