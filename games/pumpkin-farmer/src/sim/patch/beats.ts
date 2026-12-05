// Onboarding beats (design §3).
import { T } from "../tuning.js";
import { realSeconds } from "../calendar.js";
import { round3, fill } from "../util.js";
import { LINES as STORY } from "../story.js";
import type { SimModule, State, Ctx } from "../types.js";
import { setBarnGoal } from "./barnGoal.js";
import { D, P, SY, TB, grows, rowCentre } from "./ctx.js";
import { revealFad } from "./fads.js";
import { allPlanned, bState } from "./lessonState.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import { emptyRow, lastOctLine, safetyNet } from "./plan.js";
import { repOf } from "./report.js";
import { growing, plantedRows, rowsOf } from "./rows.js";

// ------------------------------------------------------------ onboarding beats (§3)
// [B] the watering lesson follows the first sowing: any dry morning from afterSow days after it, Hal's "dry week" at forceAfterSow,
// and never before the first sowing's own beat has been seen (12 s after it: the first row going in is its own moment)
const waterFrom = (s: State) =>
  (s.patch.firstPlant ?? 0) + SY.patchWater.afterSow;
const waterForced = (s: State) =>
  (s.patch.firstPlant ?? 0) + SY.patchWater.forceAfterSow;
const sowSeen = (s: State) => s.patch.b?.sowAt ?? null;
const waterFrom1x = (s: State) =>
  Math.max(
    realSeconds(0, waterFrom(s)),
    (sowSeen(s) ?? 0) + T.story.chatterGap1x,
  );
export const BEATS: NonNullable<SimModule["beats"]> = [
  {
    // #5 [B] Plan October (May 20, Gran): the Planting Table, before the sowing window opens (Jun 1). Pinned: the Next-stop
    // chip has promised "May 20 · Plan October" since April, so the other lessons make way for it.
    id: "patch.plant",
    year: 1,
    order: 5,
    at: SY.plant,
    pin: true,
    when: (s: State) => grows(s) && s.clock.day >= D(SY.plant),
    run(_s, ctx) {
      ctx.unlock("patch");
      ctx.say("gran", LINES.plan, {
        goal: {
          id: "plan",
          text: LINES.goalPlan,
          target: { kind: "station", id: "patch" },
          until: D(P.window[1]),
          lapse: false,
        },
        glide: { x: -1.5, z: 3, zoom: T.ui.zoom.patch },
      });
    },
  },
  {
    // #6 [B] watering (Hal): the first dry morning from 5 days after the first sowing, forced at 8 (Hal's "dry week"), so it
    // lands while the first row is young. It may come any morning from then, so moments hold for it (soon) from 12 s before.
    id: "patch.water",
    year: 1,
    order: 6,
    at: (s: State) => (s.patch.firstPlant == null ? null : waterForced(s)),
    soon: (s: State) =>
      grows(s) &&
      s.patch.firstPlant != null &&
      sowSeen(s) != null &&
      s.clock.clock1x + T.story.chatterGap1x > waterFrom1x(s),
    when: (s: State) =>
      grows(s) &&
      s.patch.firstPlant != null &&
      sowSeen(s) != null &&
      s.clock.day >= waterFrom(s) &&
      s.clock.clock1x >= waterFrom1x(s) - 1e-6 &&
      plantedRows(s) > 0 &&
      (s.patch.moisture < SY.patchWater.below || s.clock.day >= waterForced(s)),
    run(s: State, ctx: Ctx) {
      ctx.unlock("patchWater");
      if (s.patch.moisture >= SY.patchWater.below)
        s.patch.moisture = round3(SY.patchWater.below - 0.03); // Hal's dry week
      // on a foggy morning "dry week ahead" would contradict the fog chip: Hal says what fog doesn't do instead
      const line =
        s.weather.f > 0.6 && !s.weather.heat
          ? STORY.hal.wateringFog
          : STORY.hal.watering;
      ctx.say("hal", [line, LINES.hal.water2], {
        goal: { id: "patchWater", target: { kind: "fab", id: "water" } },
      });
    },
  },
  {
    // #9 squash bugs (Jul 20, the first cluster is forced, Gran)
    id: "patch.bugs",
    year: 1,
    order: 9,
    at: SY.bugs,
    when: (s: State) =>
      grows(s) &&
      s.clock.day >= D(SY.bugs) &&
      rowsOf(s).some((row) => growing(row)),
    run(s: State, ctx: Ctx) {
      ctx.unlock("bugs");
      let r = -1,
        best = -1;
      rowsOf(s).forEach((row, i) => {
        if (growing(row) && row.progress > best) {
          best = row.progress;
          r = i;
        }
      });
      const row = rowsOf(s)[r];
      if (!row) return;
      row.bugs = Math.max(row.bugs, P.bugs.forced);
      const rep = repOf(s, row);
      if (rep) rep.clusters++;
      ctx.emit({ type: "patch/bugs", row: r });
      ctx.say("gran", [STORY.gran.bugs, LINES.gran.bugs2], {
        goal: {
          id: "bugs",
          text: fill(STORY.goals.bugs, { row: r + 1 }),
          target: {
            kind: "row",
            id: r,
            ...rowCentre(r),
            zoom: T.ui.zoom.patch,
          },
        },
        glide: { ...rowCentre(r), zoom: T.ui.zoom.patch },
      });
    },
  },
  {
    // #8b [B] the safety net (Jul 10, Gran, a bubble): an empty row on the last sowing day, one tap (rulings R14). Only on a
    // farm with an empty row. It teaches nothing new (it is a bubble, not a lesson), so it doesn't wait out the 25 s intro
    // gap (gap: false): waiting for it lost the question on about a farm in four (the dawn or the cull had just spoken) and
    // pushed the rest past the last sowing day. (Dated only while a row is empty: a fully planned farm's moments never hold
    // for it.)
    id: "patch.safety",
    year: 1,
    order: 8.5,
    gap: false,
    at: (s: State) =>
      s.unlocks.patch && !bState(s).safety && emptyRow(s) >= 0
        ? D(P.window[1])
        : null,
    when: (s: State) =>
      grows(s) &&
      !!s.unlocks.patch &&
      !bState(s).safety &&
      s.clock.day >= D(P.window[1]) &&
      s.clock.day <= D(P.window[1]) + 2 &&
      emptyRow(s) >= 0,
    run: (s, ctx) => safetyNet(s, ctx),
  },
  // #13 honey (Aug 5, a toast-only lesson) is a moment now (honeyWeek: rulings R2, R4), not a beat
  {
    // #16 the barn and season prep (Sep 20, Gran then Mayor Pouch): "Cut row N's ripe pumpkins to the barn"
    id: "patch.barn",
    year: 1,
    order: 16,
    at: SY.barn,
    pin: true, // before the season: W1 needs the barn
    when: (s: State) => grows(s) && s.clock.day >= D(SY.barn),
    run(s: State, ctx: Ctx) {
      ctx.unlock("barn");
      s.patch.barnDay = s.clock.day;
      ctx.say("gran", [LINES.gran.barn0, STORY.gran.barn, LINES.gran.barn2], {
        glide: { x: -9, z: -6, zoom: 0.8 },
      });
      ctx.say("mayor", [LINES.mayor.store1, LINES.mayor.store2]);
      if (!setBarnGoal(s, ctx)) s.patch.barnGoal = "waiting"; // nothing would go soft before W1 yet
    },
  },
  {
    // [B] years 2+, Apr 20: Gran opens the Table with last October in one line (rulings R13). If nothing is planned by Jun 1
    // her usual fills the empty rows (patch dayStart).
    id: "patch.seedLetter",
    years: [2, 999],
    order: 33,
    at: T.story.y2plus.seedLetter,
    when: (s: State) =>
      grows(s) &&
      s.clock.day >= D(T.story.y2plus.seedLetter) &&
      s.clock.day < D(TB.y2Until) &&
      !allPlanned(s),
    run(s: State, ctx: Ctx) {
      ctx.say("gran", [lastOctLine(s), LINES.letter.plan], {
        goal: {
          id: "plan2",
          text: LINES.letter.goal,
          target: { kind: "station", id: "patch" },
          until: D(TB.y2Until) - 1,
          lapse: false,
        },
        glide: { x: -1.5, z: 3, zoom: T.ui.zoom.patch },
      });
    },
  },
  {
    // Y2: White and Warty seed (Edna), with Edna's fad forecast so the bet is on the table before planting
    // (at: a dated lesson, so the moments queue keeps 12 s clear before it too)
    id: "patch.y2varieties",
    year: 2,
    order: 30,
    at: "Apr 2",
    when: (s: State) => grows(s) && s.clock.day >= D("Apr 2"),
    run(s: State, ctx: Ctx) {
      const f = s.patch.fad,
        lines = [LINES.edna.y2];
      if (f)
        lines.push(
          fill(LINES.edna.fad, {
            VARIETY: vname(f.variety).toUpperCase(),
            pct: Math.round(f.confidence * 100),
          }),
        );
      ctx.say("edna", lines);
    },
  },
  {
    // Y3: Cinderella and Blue (Edna)
    id: "patch.y3varieties",
    year: 3,
    order: 30,
    at: "Apr 2",
    when: (s: State) => grows(s) && s.clock.day >= D("Apr 2"),
    run(s: State, ctx: Ctx) {
      const f = s.patch.fad,
        lines = [LINES.edna.y3];
      if (f)
        lines.push(
          fill(LINES.edna.fad, {
            VARIETY: vname(f.variety).toUpperCase(),
            pct: Math.round(f.confidence * 100),
          }),
        );
      ctx.say("edna", lines);
    },
  },
  {
    // Y2: the Jul 1 fad reveal (Edna): held, flipped or fizzled. Later years get it as news (dayStart).
    id: "patch.fad",
    year: 2,
    order: 31,
    at: (s: State) =>
      s.patch.fad && !s.patch.fad.revealed ? D(T.species.fads.reveal) : null,
    when: (s: State) =>
      grows(s) &&
      s.clock.day >= D(T.species.fads.reveal) &&
      !!s.patch.fad &&
      !s.patch.fad.revealed,
    run(s: State, ctx: Ctx) {
      revealFad(s, ctx, true);
    },
  },
  {
    // Y2+: powdery mildew and milk spray (Old Moss), on the first mildew (forced by Jul 25 in year 2). Its forced day is its
    // `at`, so the moments queue keeps clear before it then; a chance infection earlier can't be seen coming (reported by
    // tests/balance/pacing.test.js as a lesson just after a moment).
    id: "patch.mildew",
    years: [2, 999],
    order: 32,
    at: (s: State) =>
      s.clock.year === P.mildew.fromYear && !s.unlocks.mildew
        ? D(P.mildew.forceBy)
        : null,
    when: (s: State) =>
      grows(s) &&
      s.clock.year >= P.mildew.fromYear &&
      rowsOf(s).some((row) => row.mildew > 0),
    run(s: State, ctx: Ctx) {
      ctx.unlock("mildew");
      const r = rowsOf(s).findIndex((row) => row.mildew > 0);
      ctx.say(
        "moss",
        [LINES.moss.mildew1, LINES.moss.mildew2, LINES.moss.mildew3],
        {
          goal: {
            id: "milk",
            text: fill(LINES.goals.milk, { row: r + 1 }),
            target: {
              kind: "row",
              id: r,
              ...rowCentre(r),
              zoom: T.ui.zoom.patch,
            },
          },
          glide: { ...rowCentre(r), zoom: T.ui.zoom.patch },
        },
      );
    },
  },
];
