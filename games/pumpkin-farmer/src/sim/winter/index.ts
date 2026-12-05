// Between years (design §9): the Halloween epilogue (porch carving that scoops out the seed lot, trick-or-treaters), then
// winter: the ledger with row report cards, the Quarter Sun Crier's year-end edition, the scrapbook page, and the winter
// hub (seeds, the Grange, the shop, the Almanac) ending in "Begin Year N+1" (winter/beginYear, game.js).
//
// What the player should feel at each step (design §13), and what makes it so:
//   Carving      self-expression, a sweet goodbye to her: finger-draw Shave (glow) and Punch (blaze), or a stencil;
//                Done lights her up on the porch. Skip is honest: the seeds are saved either way.
//   Seed lot     legacy, next year's bet: six cards pop out with plinks, each named by her official weight.
//   Trick-or-treat  a cosy coda: kits, joeys and owlets in sheets; tap them and they hop.
//   Ledger       "next year I'll plant later", never "that was unfair": every number has a reason (row report cards).
//   The Crier    pride and laughter: the year's best story is the headline, with the reveal photo; every year tells one.
//   Scrapbook    a page per year; the split years get "The One That Got Away".
//   Shop         ambition and a real choice: two things you want, money for one (the full shop lands around year 6).
//
// s.winter = { stage: 'carve'|'treats' (Halloween) | 'ledger'|'crier'|'scrapbook'|'hub' (winter) | null, year, plot (the one
//   on the porch), carved, skipped, stencil, lot: [seed ids], candy, repStart, edition (the Crier, built when winter starts) }
// s.scrapbook = [{ year, headline, name, weight, pct, place, pretty, stars, net, moment, split, exhibition, mustache }]
// Actions: winter/carve { plot?, stencil?, ink? }, winter/skipCarve { plot? }, winter/treat { group }, winter/next.
// Out-events: winter/stage { stage }, winter/carved { plot, n, skipped }, winter/treat { group, candy }.
// Helpers: crierEdition(s), ledgerSummary(s), porchPlant(s), STAGES, HALLOWEEN_STAGES.
export { HALLOWEEN_STAGES, STAGES } from "./ctx.js";
export { porchPlant } from "./porch.js";
export { crierEdition } from "./crier.js";
export { ledgerSummary } from "./ledger.js";
import { T } from "../tuning.js";
import { HALLOWEEN } from "../calendar.js";
import { makeRng, pick } from "../rng.js";
import { hash32, own, round3 } from "../util.js";
import { LINES, runBeats } from "../story.js";
import type {
  SimModule,
  State,
  Ctx,
  ActionHandler,
  ActionHandlers,
} from "../types.js";
import type { Winter } from "../state.js";
import { crierEdition } from "./crier.js";
import { LW, STAGES, fail } from "./ctx.js";
import { porchPlant, scoop } from "./porch.js";
import { page } from "./scrapbook.js";

// ------------------------------------------------------------ the module
function setStage(s: State, ctx: Ctx, st: string | null) {
  s.winter.stage = st;
  ctx.emit({ type: "winter/stage", stage: st });
}
// Carved (or skipped): the Halloween goal re-aims at its second half, quietly (genetics/choose completes it; if you pick
// nothing, Gran plants the plumpest when the year begins and the chip goes with the winter)
function seedGoal(s: State, ctx: Ctx) {
  if (s.story.goal?.id === "carve")
    ctx.goal("pickSeed", LINES.goals.pickSeed, null, { quiet: true });
}
const skipCarve: ActionHandler<"winter/skipCarve"> = (s, a, ctx) => {
  if (s.clock.phase !== "halloween" || s.winter.stage !== "carve")
    return fail("nothing to skip");
  const { seeds } = scoop(s, ctx, a.plot);
  s.winter.skipped = true;
  ctx.emit({
    type: "toast",
    text: seeds.length ? LW.skipped : LW.noSeeds,
    cls: "",
  });
  ctx.emit({
    type: "winter/carved",
    plot: s.winter.plot,
    n: seeds.length,
    skipped: true,
  });
  seedGoal(s, ctx);
  setStage(s, ctx, "treats");
  return { ok: true, seeds: seeds.map((x) => x.id) };
};
const ACTIONS = {
  "winter/carve": (s, a, ctx) => {
    if (s.clock.phase !== "halloween" || s.winter.stage !== "carve")
      return fail("the carving knife is put away");
    const { p, seeds } = scoop(s, ctx, a.plot);
    if (p) p.stage = "carved";
    Object.assign(s.winter, {
      carved: true,
      stencil: a.stencil && own(LW.stencils, a.stencil) ? a.stencil : null,
      ink: round3(Math.max(0, Math.min(1, +a.ink || 0))),
    });
    ctx.story("carved", 8, { name: p?.name || "her" });
    ctx.emit({
      type: "winter/carved",
      plot: s.winter.plot,
      n: seeds.length,
      skipped: false,
    });
    for (let i = 0; i < seeds.length; i++)
      ctx.emit({ type: "sound", name: "plink", pitch: 1 + i * 0.08 });
    seedGoal(s, ctx);
    setStage(s, ctx, "treats");
    return { ok: true, seeds: seeds.map((x) => x.id) };
  },
  "winter/skipCarve": skipCarve,
  "winter/treat": (s, a, ctx) => {
    if (s.clock.phase !== "halloween" || s.winter.stage !== "treats")
      return fail("no trick-or-treaters now");
    s.winter.candy = Math.min(999, (s.winter.candy || 0) + 1);
    ctx.emit({
      type: "winter/treat",
      group: a.group | 0,
      candy: s.winter.candy,
    });
    return { ok: true };
  },
  "winter/next": (s, a, ctx) => {
    if (s.clock.phase === "halloween") {
      if (s.winter.stage === "carve")
        return skipCarve(s, { ...a, type: "winter/skipCarve" }, ctx);
      if (s.winter.candy) ctx.story("candy", 4, { N: s.winter.candy });
      ctx.setPhase("winter");
      return { ok: true };
    }
    if (s.clock.phase !== "winter") return fail("not winter");
    const nx = STAGES[STAGES.indexOf(s.winter.stage ?? "") + 1];
    if (nx) setStage(s, ctx, nx);
    return { ok: true };
  },
} satisfies ActionHandlers;

const BEATS: NonNullable<SimModule["beats"]> = [
  // design §3 #26: Old Moss (carving), Edna (the Crier), Gran (the shop)
  {
    id: "winter.carve",
    year: 1,
    order: 26,
    when: (s: State) =>
      s.clock.phase === "halloween" && s.winter.stage === "carve",
    run(_s, ctx) {
      ctx.say("moss", [LINES.moss.carving], { goal: { id: "carve" } });
    },
  },
  {
    id: "winter.crier",
    year: 1,
    order: 27,
    when: (s: State) =>
      s.clock.phase === "winter" && s.winter.stage === "crier",
    run(_s, ctx) {
      ctx.say("edna", [LW.edna]);
    },
  },
  {
    id: "winter.shop",
    year: 1,
    order: 28,
    when: (s: State) => s.clock.phase === "winter" && s.winter.stage === "hub",
    run(_s, ctx) {
      ctx.unlock("shop");
      ctx.say("gran", [LINES.gran.shop]);
    },
  },
];

function fresh(s: State): Winter {
  return {
    stage: null,
    year: s.clock.year,
    plot: 1,
    carved: false,
    skipped: false,
    stencil: null,
    ink: 0,
    lot: [],
    candy: 0,
    repStart: s.rep?.R ?? T.season.R.start,
    edition: s.winter?.edition ?? null,
  };
}

export default {
  id: "winter",
  init(s: State) {
    s.winter = fresh(s);
    s.scrapbook = [];
  },
  newYear(s: State) {
    s.winter = fresh(s);
  },
  phase(s, ctx, _from, to) {
    if (to === "halloween") {
      s.clock.day = HALLOWEEN;
      s.clock.minute = T.winter.halloweenMinute;
      s.clock.dayFrac = 0;
      s.winter.year = s.clock.year;
      s.winter.plot = porchPlant(s)?.plot ?? 1;
      setStage(s, ctx, porchPlant(s) ? "carve" : "treats");
      if (s.clock.year > 1 && porchPlant(s))
        ctx.say("moss", [
          pick(makeRng(hash32(s.seed, s.clock.year, "carve")), LW.carve.later),
        ]);
      runBeats(s, ctx);
    }
    if (to === "winter") {
      const ed = crierEdition(s);
      s.winter.edition = ed;
      s.scrapbook = [
        ...(s.scrapbook || []).slice(-(T.winter.scrapbook.keep * 2 - 1)),
        page(s, ed),
      ];
      setStage(s, ctx, "ledger");
      if (s.clock.year > 1)
        ctx.emit({
          type: "toast",
          text: LW.ednaLater,
          cls: "",
          icon: "ledger",
        });
    }
  },
  actions: ACTIONS,
  beats: BEATS,
  bot(s, _ctx, P) {
    if (s.clock.phase === "halloween") {
      if (s.winter.stage === "carve")
        return P.name === "idle"
          ? { type: "winter/skipCarve" }
          : { type: "winter/carve", stencil: "grin", ink: 0.4 };
      return { type: "winter/next" };
    }
    if (s.clock.phase === "winter") return { type: "winter/beginYear" };
  },
} satisfies SimModule;
