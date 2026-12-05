// The patch events: the director's catalogue.
import { T } from "../tuning.js";
import { monthOf } from "../calendar.js";
import { SWARM_SPOTS, VINE_SPOTS } from "../layout.js";
import { chance, pick } from "../rng.js";
import { clamp, fill, own } from "../util.js";
import { isActive } from "../events.js";
import { LINES as STORY } from "../story.js";
import { MISCHIEF_LINES as T_MS } from "../lines-mischief.js";
import type { SimModule, State } from "../types.js";
import type { CardChoice } from "../cards.js";
import { barnFree } from "./barn.js";
import { CAT, D, grows } from "./ctx.js";
import { syncHives } from "./hives.js";
import { PATCH_LINES as LINES } from "./lines.js";
import { projectSeason } from "./forecast.js";
import { newShiny, startSwarm, swarmSpots, swarmText } from "./shinies.js";

// [A] the swarm's look mode (plan §3.2): in year 1, before the honey lesson, a swarm is a "bee day after a sulk" (the first
// clear morning after days of pea soup) on the scarecrow's hat: a ✦ to look at, nothing to catch (swarm_look). After honey,
// and in years 2+, it is the director's catchable swarm as before (its own task pin, ui/patch.js).
const MS = T.mischief.swarm;
const swarmLook = (s: State) => s.clock.year === 1 && !s.unlocks.hives;
const afterSulk = (s: State) => {
  const d = s.clock.day,
    ds = s.weather.days;
  if (s.weather.f >= MS.clearF || d < MS.sulkDays) return false;
  for (let k = 1; k <= MS.sulkDays; k++)
    if ((ds[d - k]?.f ?? 0) < MS.sulkF) return false;
  return true;
};
export const EVENTS: NonNullable<SimModule["events"]> = [
  {
    // swarm (notable): Jun-Sep, f < 0.4, >= 4 hives. Tap within 15 s of 1x clock: a free hive (if < 6) or +6 jars.
    // ([A] in year 1 before the honey lesson the bees' swarm is a look, the swarm_look delight below, not this one)
    id: "swarm",
    cls: "notable",
    per: "day",
    cooldownDays: CAT.swarm.cooldown,
    capYear: CAT.swarm.cap,
    when: (s: State) =>
      grows(s) &&
      CAT.swarm.months.includes(monthOf(s.clock.day)) &&
      s.weather.f < CAT.swarm.f &&
      s.patch.hives >= CAT.swarm.hives &&
      !isActive(s, "swarm") &&
      !swarmLook(s),
    rate: () => CAT.swarm.rate,
    fire(s, ctx, data) {
      startSwarm(s, ctx, data.spot || pick(ctx.rng("patch"), swarmSpots()));
    },
    text: swarmText,
    tap(s, ctx) {
      const C = CAT.swarm,
        pa = s.patch;
      if (pa.hives < C.maxHives) {
        pa.freeHives++;
        syncHives(s);
        ctx.emit({
          type: "toast",
          text: fill(LINES.toast.swarmHive, { n: pa.hives }),
          cls: "good",
          icon: "hives",
        });
      } else {
        pa.honeyJars += C.jars;
        ctx.emit({
          type: "toast",
          text: fill(LINES.toast.swarmJars, { n: C.jars }),
          cls: "good",
          icon: "hives",
        });
      }
      pa.swarm = null;
      ctx.emit({ type: "patch/swarm", state: "caught" });
      ctx.emit({ type: "sound", name: "plink", pitch: 1.3 });
      ctx.story("swarm", 12, {});
    },
  },
  {
    // [A] the swarm's look (a delight): year 1 before the honey lesson, a bee day after a sulk, the bees on the scarecrow's
    // hat. A ✦ to look at (Gran: they'll go home by supper), nothing to catch.
    id: "swarm_look",
    cls: "delight",
    per: "day",
    cooldownDays: CAT.swarm.cooldown,
    capYear: 1,
    needs: ["marlene"],
    when: (s: State) =>
      grows(s) &&
      swarmLook(s) &&
      MS.months.includes(monthOf(s.clock.day)) &&
      afterSulk(s) &&
      !s.mischief?.look,
    rate: () => 1,
    cause: (s: State) => (afterSulk(s) ? "sulk" : null),
    fire(s) {
      const p = SWARM_SPOTS.scarecrow;
      s.mischief.look = {
        id: "swarm",
        x: p.x,
        y: p.y,
        z: p.z,
        day: s.clock.day,
      };
      (s.mischief.met.swarm ||= { y: 0, n: 0 }).y = s.clock.year;
      s.mischief.met.swarm.n++;
      return { at: { x: p.x, y: p.y + 0.5, z: p.z }, label: "A swarm" };
    },
    look(s, ctx) {
      s.mischief.look = null;
      return { dialog: ctx.say("gran", [T_MS.swarm.gran], { pause: true }) };
    },
    leftAlone(s, ctx) {
      s.mischief.look = null;
      ctx.emit({
        type: "toast",
        text: T_MS.swarm.home,
        cls: "",
        icon: "hives",
      });
    },
    text: () => T_MS.swarm.look,
  },
  {
    // shiny (notable): fired from cohort ripening (1 per T.events.cat.shiny.perFruit fruit), spaced by its cooldown and cap, not the director's gap
    id: "shiny",
    cls: "notable",
    per: "day",
    cooldownDays: CAT.shiny.cooldown,
    capYear: CAT.shiny.capSeason,
    when: () => false,
    rate: () => 0,
    fire(s, ctx, data) {
      newShiny(s, ctx, data);
    },
    text: (s: State) =>
      own(LINES.shiny, s.patch.shinies.at(-1)?.kind ?? "") ??
      STORY.events.shiny,
  },
  {
    // volunteer vine (story): Jun 1-20, 35% a year. A vine somewhere silly bears one pumpkin by Oct 1 (30% shiny).
    id: "volunteer_vine",
    cls: "story",
    per: "day",
    capYear: 1,
    when: (s: State) =>
      grows(s) &&
      s.clock.day >= D(CAT.volunteer_vine.window[0]) &&
      s.clock.day <= D(CAT.volunteer_vine.window[1]) &&
      !s.patch.volunteer,
    rate: () =>
      1 -
      Math.pow(
        1 - CAT.volunteer_vine.chance,
        1 /
          (D(CAT.volunteer_vine.window[1]) -
            D(CAT.volunteer_vine.window[0]) +
            1),
      ),
    fire(s, ctx) {
      const r = ctx.rng("patch");
      s.patch.volunteer = {
        spot: pick(r, Object.keys(VINE_SPOTS)),
        day: s.clock.day,
        shiny: chance(r, CAT.volunteer_vine.shiny),
        state: "growing",
      };
      ctx.emit({
        type: "patch/volunteer",
        state: "sprouted",
        spot: s.patch.volunteer.spot,
      });
      ctx.story("volunteer", 18, { spot: s.patch.volunteer.spot });
    },
    text: (s: State) =>
      own(LINES.vine, s.patch.volunteer?.spot ?? "") ??
      STORY.events.volunteer_vine,
  },
  {
    // [A] a look at the volunteer (a delight): once a vine has sprouted somewhere silly, the lane puts a ✦ over it on its
    // own odds, not its gap (`own`). Its arrival line is the vine's own toast, so this one is quiet. Tap: Gran's line.
    id: "volunteer_look",
    cls: "delight",
    per: "day",
    capYear: 1,
    own: true,
    quiet: true,
    when: (s: State) =>
      grows(s) &&
      s.patch.volunteer?.state === "growing" &&
      !s.patch.volunteer.seen,
    rate: () => 1,
    cause: (s: State) =>
      s.patch.volunteer?.state === "growing" ? "vine" : null,
    fire(s) {
      const v = s.patch.volunteer,
        sp = v && own(VINE_SPOTS, v.spot);
      if (!v || !sp) return;
      v.seen = true;
      return { at: { x: sp.x, y: sp.y + 0.6, z: sp.z }, label: "A volunteer" };
    },
    look(_s, ctx) {
      return {
        dialog: ctx.say("gran", [T_MS.volunteer.gran], { pause: true }),
      };
    },
  },
  {
    // the Parking Lot Patch offer (notable): Sep 15 (Y1: after Gran's barn lesson) if October looks short. A fallback for a
    // struggling field, so it skips the director's spacing (urgent) rather than miss its window.
    id: "parking_lot_offer",
    cls: "notable",
    per: "day",
    capYear: 1,
    urgent: true,
    when: (s: State) =>
      grows(s) &&
      s.clock.day >= D(CAT.parking_lot_offer.date) &&
      s.clock.day <= D(CAT.parking_lot_offer.until) &&
      (s.clock.year > 1 || s.clock.day >= (s.patch.barnDay ?? Infinity) + 3) &&
      projectSeason(s).largeMet < CAT.parking_lot_offer.below,
    rate: () => 1,
    fire(s, ctx) {
      const C = CAT.parking_lot_offer,
        n = clamp(Math.floor(barnFree(s) / C.lot), 1, C.maxLots);
      const choices: CardChoice[] = Array.from({ length: n }, (_, i) => ({
        id: `lots${i + 1}`,
        label: `${i + 1} lot${i ? "s" : ""} · $${C.price * (i + 1)}`,
        sub: `${C.lot * (i + 1)} Classics in the barn tomorrow`,
      }));
      choices.push({
        id: "no",
        label: "No thanks",
        sub: "Grow your own",
        primary: true,
      });
      ctx.card({
        kind: "parking_lot_offer",
        data: {
          speaker: "raccoons",
          eyebrow: "The Parking Lot Patch",
          title: LINES.raccoons.title,
          text: `${STORY.raccoons.offer} ${LINES.raccoons.text}`,
          choices,
          defaultChoice: "no",
        },
      });
    },
  },
];
