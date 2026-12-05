// Onboarding beats (design §3).
import { fill } from "../util.js";
import { LINES } from "../story.js";
import { CL } from "../lines-giant.js";
import type { SimModule, State, Beat } from "../types.js";
import { crierCard } from "./cards.js";
import { fraction } from "./consequence.js";
import { startCreak } from "./creaks.js";
import { D, GL, GLIDE, GT, Y1 } from "./ctx.js";
import { movingCard } from "./moving.js";
import { hasFruit, mainAlive, plants } from "./plants.js";

// ------------------------------------------------------------ onboarding beats (design §3)
const beat = (
  id: string,
  order: number,
  when: Beat["when"],
  run: Beat["run"],
  extra: Partial<Beat> = {},
): Beat => ({ id: `giant.${id}`, year: 1, order, when, run, ...extra });
const day = (s: State) => s.clock.day;
export const BEATS: NonNullable<SimModule["beats"]> = [
  beat(
    "seed",
    1,
    (s) => s.clock.phase === "grow",
    (_s, ctx) => {
      ctx.unlock("giant");
      ctx.say("gran", LINES.gran.seed, {
        goal: {
          id: "seed",
          target: { kind: "station", id: "giant", control: "start" },
        },
        glide: GLIDE,
      });
    },
  ),
  // [C] Moving Day replaces Gran's water lesson (plan §3.11): her card is the lesson (the forecast's first job)
  beat(
    "moving",
    3,
    (s) =>
      day(s) >= D(Y1.moving) && s.giant.stage === "sprout" && !s.giant.moving,
    (s, ctx) => {
      movingCard(s, ctx);
      s.story.replay["giant.moving"] = {
        speaker: "gran",
        lines: [CL.moving.replay],
      };
    },
    { at: Y1.moving },
  ),
  // [C] kelp is Old Moss's first visit, on Jun 5 (order between patch.plant 5 and patch.water 6, as the dates fall)
  beat(
    "kelp",
    5.5,
    (s) => day(s) >= D(Y1.kelp) && s.giant.transplantDay != null,
    (_s, ctx) => {
      ctx.unlock("feed");
      ctx.say(
        "moss",
        CL.kelp.map((l) => fill(l, { frac: fraction(GT.feed.kelp.mul - 1) })),
        {
          goal: {
            id: "kelp",
            target: { kind: "station", id: "giant", control: "feed" },
          },
          glide: GLIDE,
        },
      );
    },
    { at: Y1.kelp },
  ),
  beat(
    "pollinate",
    7,
    (s) => s.giant.stage === "flower",
    (s, ctx) => {
      ctx.say("moss", CL.dawn.moss, { glide: GLIDE });
      s.giant.cardDay = Math.max(s.giant.cardDay ?? 0, day(s) + 1);
    },
    { at: (s: State) => s.giant.flowerDay ?? null },
  ), // known from the transplant: Old Moss's tips keep clear of it
  beat(
    "cull",
    8,
    (s) => s.giant.stage === "set" && day(s) >= (s.giant.cullDay ?? 0),
    (s, ctx) => {
      ctx.say("vance", [LINES.vance.cull, GL.cullTomorrow], { glide: GLIDE });
      s.giant.cullDay = day(s) + 1;
    },
    {
      at: (s: State) =>
        s.giant.stage === "set" ? (s.giant.cullDay ?? null) : null,
    },
  ),
  // (order 10, Edna's tape lesson, is the Vine Crawl now: crawl.js, the first tape in public on Aug 1)
  beat(
    "shade",
    11,
    (s) => day(s) >= D(Y1.shade),
    (_s, ctx) => {
      ctx.unlock("shade"); // also lets Hal's heat-forecast alerts start (weather.js)
      ctx.say("hal", [LINES.hal.shade], {
        goal: {
          id: "shade",
          target: { kind: "station", id: "giant", control: "shade" },
        },
        glide: GLIDE,
      });
    },
    { at: Y1.shade, pin: true },
  ), // Hal warns the day before the scripted heat (Aug 11-13)
  beat(
    "creak",
    12,
    (s) =>
      day(s) > D(Y1.creak.after) &&
      s.story.beats["giant.shade"] !== undefined &&
      !!mainAlive(s) &&
      (plants(s).some((p) => p.creaks.some((c) => c.day > D(Y1.creak.after))) ||
        day(s) >= D(Y1.creak.practice)),
    (s, ctx) => {
      // the lesson always has a live creak: a practice one (it always heals) if hers already went quiet
      if (!s.giant.creaking && !s.giant.split)
        startCreak(s, ctx, s.giant, day(s), true);
      ctx.unlock("dial"); // [C] the water dial arrives with the creaks (plan §3.12): Ease, Normal, Push
      ctx.say("moss", CL.creak, {
        goal: {
          id: "creak",
          target: { kind: "station", id: "giant", control: "regime" },
        },
        glide: GLIDE,
      });
    },
    {
      urgent: (s: State) => plants(s).some((p) => p.creaking),
      at: Y1.creak.practice,
    },
  ), // a live creak is explained the morning after it starts
  beat(
    "crier",
    14,
    (s) => day(s) >= D(Y1.crier),
    (s, ctx) => {
      ctx.unlock("crier");
      crierCard(s, ctx);
      s.story.replay["giant.crier"] = {
        speaker: "edna",
        lines: [LINES.edna.crier],
      };
    },
    { at: Y1.crier, pin: true },
  ),
  beat(
    "rituals",
    15,
    (s) => day(s) >= D(Y1.rituals),
    (_s, ctx) => {
      ctx.unlock("rituals");
      ctx.say("moss", [LINES.moss.rituals], {
        goal: {
          id: "rituals",
          target: { kind: "station", id: "giant", control: "talk" },
        },
        glide: GLIDE,
      });
    },
    { at: Y1.rituals },
  ),
  // later years: each new layer gets its own intro, never two in the same 6 game days
  {
    id: "giant.fish",
    year: 2,
    order: 40,
    when: (s: State) => day(s) >= D(Y1.kelp),
    run(_s, ctx) {
      ctx.unlock("fish");
      ctx.say("moss", [GL.fish], { glide: GLIDE });
    },
  },
  {
    id: "giant.rotate",
    year: 2,
    order: 41,
    when: (s: State) =>
      hasFruit(s.giant) && day(s) - s.giant.setDay >= GT.rotateWindow[0],
    run(_s, ctx) {
      ctx.unlock("rotate");
      ctx.say("gran", [GL.rotate], {
        goal: {
          id: "rotate",
          text: GL.goalRotate,
          target: { kind: "station", id: "giant", control: "rotate" },
        },
        glide: GLIDE,
      });
    },
  },
  {
    id: "giant.plot2",
    years: [3, 999],
    order: 42,
    when: (s: State) => !!s.giant.plot2 && s.clock.phase === "grow",
    run(_s, ctx) {
      ctx.unlock("plot2");
      ctx.say("gran", [GL.plot2], { glide: GLIDE });
    },
  },
];
