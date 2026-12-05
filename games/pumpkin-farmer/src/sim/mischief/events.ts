// The visitors: delights in the lane (events.js).
import { aisleZ } from "../layout.js";
import { fill, own } from "../util.js";
import { bugSpot } from "../patch.js";
import { find } from "../pokes.js";
import { MISCHIEF_LINES as ML, COAT_WORDS } from "../lines-mischief.js";
import type { DirectorEvent } from "../types.js";
import {
  M,
  PM,
  SPOT,
  at,
  endVisit,
  grows,
  inMonths,
  meet,
  rowsOf,
  say,
} from "./ctx.js";
import { digCause } from "./dig.js";
import {
  brambleRow,
  pamelaCard,
  pamelaChoose,
  pamelaDefault,
  pamelaFree,
  pamelaPos,
  pamelaSpot,
  pamelaTitle,
} from "./pamela.js";
import { possumCard, possumReady, possumRow, shield } from "./possum.js";
import { sealCoat, sealSpot, sealText } from "./seal.js";

// ------------------------------------------------------------ the visitors (delights in the lane: events.js)
const visitor = (
  o: Omit<DirectorEvent, "cls" | "per" | "visit">,
): DirectorEvent => ({ cls: "delight", per: "day", visit: true, ...o });
export const EVENTS: DirectorEvent[] = [
  // Biscuit's dig (slot A in year 1, Apr 7-12): Grandpa's old biscuit tin of notes (rulings R15). He digs on a dry morning,
  // or the morning after rain when the ground is soft (not in the rain itself: that keeps him on the porch; the slot's
  // last chance doesn't wait). Years 2+: now and then in spring he digs up something silly (the wider finds pool is Wave 2).
  visitor({
    id: "biscuit_dig",
    capYear: 2,
    capByYear: [1, 2],
    cooldownDays: 20,
    when: (s) =>
      grows(s) &&
      (s.clock.year === 1 || inMonths(s, M.dig.months)) &&
      digCause(s) != null,
    base: (s) => grows(s) && (s.clock.year === 1 || inMonths(s, M.dig.months)),
    rate: (s) => (s.clock.year === 1 ? 0 : M.dig.rate),
    cause: (s) => digCause(s),
    text: () => ML.dig.arrive,
    fire(s) {
      const p = SPOT.bramble;
      s.mischief.visit = {
        id: "biscuit_dig",
        x: p.x,
        z: p.z,
        day: s.clock.day,
        tin: s.clock.year === 1 && !s.mischief.met.biscuit_dig,
      };
      meet(s, "biscuit_dig");
      return { at: at(p.x, p.z, 0.7), label: "Biscuit" };
    },
    look(s, ctx) {
      const v = s.mischief.visit,
        tin = v?.tin;
      if (v) v.until = s.clock.day + 1; // he trots off with it in the morning (the camera saw it)
      if (tin) {
        const id = ctx.say("gran", ML.dig.tin, { pause: true });
        find(s, ctx, "dig", { mine: true }); // (track D: the note answers the tap, shown at once)
        return { dialog: id };
      }
      return { caption: say(s, ctx, "dig.later", ML.dig.later) };
    },
    leftAlone(s, ctx) {
      const tin = s.mischief.visit?.tin;
      endVisit(s, ctx, "porch");
      s.mischief.porch = { day: s.clock.day + 1, tin: !!tin }; // he leaves it on the porch next morning (same result)
    },
  }),
  // The harbor seal (plan §3.2): pea soup or rain; she naps on the beach, in a planted row's damp aisle, or by the giant
  // when the sail is down; Biscuit sits guarding her; she stays until Marlene lifts (2-6 days). Tap: her coat is logged.
  visitor({
    id: "seal_haulout",
    needs: ["marlene"],
    cooldownDays: M.seal.cooldown,
    capYear: Math.max(...M.seal.cap),
    capByYear: M.seal.cap,
    when: (s) => grows(s) && (s.weather.f >= M.seal.f || !!s.weather.rain),
    rate: (s) => (s.weather.rain ? M.seal.rateRain : M.seal.rate),
    cause: (s) =>
      s.weather.rain ? "rain" : s.weather.f >= M.seal.f ? "fog" : null,
    text: (s) => sealText(s),
    fire(s, ctx) {
      const coat = sealCoat(s),
        spot = sealSpot(s);
      s.mischief.visit = {
        id: "seal_haulout",
        x: spot.x,
        z: spot.z,
        day: s.clock.day,
        coat,
        spot: spot.kind,
        row: spot.row ?? null,
      };
      // Hal announces the first one ever on the radio; the cause is real (pea soup or rain), never a fallback's claim (R4)
      if (meet(s, "seal_haulout") && s.clock.year === 1)
        ctx.say("hal", [s.weather.rain ? ML.seal.firstRain : ML.seal.first]);
      return { at: at(spot.x, spot.z, 0.7), label: "A seal" };
    },
    look(s, ctx) {
      const v = s.mischief.visit;
      ctx.emit({ type: "sound", name: "bark", pitch: 0.7 });
      if (!v?.coat) return {};
      const first = !s.mischief.coats.includes(v.coat);
      if (first) s.mischief.coats.push(v.coat);
      const coat = own(COAT_WORDS, v.coat) ?? v.coat;
      return {
        caption: fill(first ? ML.seal.met : ML.seal.again, {
          coat,
          n: s.mischief.coats.length,
        }),
      };
    },
  }),
  // The otter and her pup float in the cove on a clear spring day; Biscuit loses his mind on the shore.
  visitor({
    id: "otter_look",
    cooldownDays: 20,
    capYear: 2,
    when: (s) =>
      grows(s) && inMonths(s, M.otter.months) && s.weather.f < M.otter.f,
    base: (s) => grows(s),
    rate: () => M.otter.rate,
    cause: (s) =>
      inMonths(s, M.otter.months) && s.weather.f < M.otter.f ? "clear" : null,
    text: () => ML.otter.look,
    fire(s) {
      const p = SPOT.cove;
      s.mischief.visit = { id: "otter_look", x: p.x, z: p.z, day: s.clock.day };
      meet(s, "otter_look");
      return { at: at(p.x, p.z, -0.2), label: "An otter" };
    },
    look(s) {
      const v = s.mischief.visit;
      if (v) v.until = s.clock.day + 1;
      return { caption: ML.otter.wave };
    },
    leftAlone(s, ctx) {
      endVisit(s, ctx, "gone", ML.otter.leave);
    },
  }),
  // The possum plays dead (plan §3.2; rulings R5): a grey day, a planted row (the buggiest one). Year 1: no bubble; years
  // 2+: let her rest (her joeys herd bugs off the row) or ask what's in her pouch. Year 1's first visit is slot E (Jul 9-11),
  // before the bugs lesson, so it never shields; later visits do once bugs are unlocked.
  visitor({
    id: "possum_nap",
    needs: ["patch"],
    cooldownDays: M.possum.cooldown,
    capYear: Math.max(...M.possum.cap),
    capByYear: M.possum.cap,
    when: (s) =>
      grows(s) &&
      s.weather.f >= M.possum.f &&
      possumRow(s) != null &&
      possumReady(s),
    base: (s) => grows(s) && possumReady(s),
    rate: (s) =>
      M.possum.rate *
      (rowsOf(s).some((r) => r.bugs > 0) ? M.possum.bugsMul : 1),
    // (a grey day brings her; a planted row is where she plays dead, else "by the patch", slot E's fallback on a bare farm)
    cause: (s) =>
      rowsOf(s).some((r) => r.bugs > 0)
        ? "bugs"
        : s.weather.f >= M.possum.f
          ? "grey"
          : null,
    text: (s) => {
      const v = s.mischief.visit;
      return v?.row != null
        ? fill(ML.possum.arrive, { r: v.row + 1 })
        : ML.possum.arriveBare;
    },
    fire(s, ctx) {
      const r = possumRow(s),
        x = r != null ? bugSpot(r) + 1.4 : 1.2,
        z = r != null ? aisleZ(r) + 0.15 : -2.3;
      s.mischief.visit = {
        id: "possum_nap",
        x,
        z,
        day: s.clock.day,
        until: s.clock.day + M.possum.stay,
        row: r,
        rest: true,
        told: false,
      };
      if (meet(s, "possum_nap")) ctx.say("gran", [ML.possum.first]);
      shield(s, ctx);
      return { at: at(x, z, 0.5), label: "A possum" };
    },
    look(s, ctx) {
      const v = s.mischief.visit;
      if (s.clock.year > 1 && v?.row != null) {
        possumCard(s, ctx, v, v.row);
        return {};
      }
      return {
        dialog: ctx.say(
          "possumMom",
          [say(s, ctx, "possum.dead", ML.possum.dead)],
          { pause: true },
        ),
      };
    },
  }),
  // Skunks under the sail (plan §3.2): a heat day (or nearly no fog) with the sail up. They leave when the heat breaks;
  // lowering the sail on them, three foghorns or Pamela wandering over startles them (the corner is skunked for a week).
  visitor({
    id: "skunk_shade",
    needs: ["shade"],
    cooldownDays: M.skunks.cooldown,
    capYear: M.skunks.cap,
    chain: "heat_wave",
    when: (s) =>
      grows(s) &&
      !!s.giant?.shade &&
      (!!s.weather.heat || s.weather.f < M.skunks.f),
    rate: () => M.skunks.rate,
    cause: (s) =>
      s.giant?.shade && (s.weather.heat || s.weather.f < M.skunks.f)
        ? "heat"
        : null,
    text: () => ML.skunks.arrive,
    fire(s) {
      const p = SPOT.sail;
      s.mischief.visit = {
        id: "skunk_shade",
        x: p.x,
        z: p.z,
        day: s.clock.day,
      };
      return { at: at(p.x, p.z, 0.6), label: "Skunks" };
    },
    look(s, ctx) {
      if (meet(s, "skunk_shade"))
        return { dialog: ctx.say("gran", [ML.skunks.first], { pause: true }) };
      return { caption: say(s, ctx, "skunks.look", ML.skunks.look) };
    },
  }),
  // Pamela's summer (plan §3.3; rulings R5, R16)
  {
    id: "pamela",
    cls: "delight",
    per: "day",
    needs: ["patch"],
    capYear: Math.max(...PM.cap),
    capByYear: PM.cap,
    when: (s) => pamelaFree(s) && s.weather.f < PM.f,
    base: (s) => pamelaFree(s),
    rate: () => PM.rate,
    // the sun brings her (Marlene's out); her first escape of year 1 is slot C's, for the bramble whatever the weather (plan
    // §6.2: "slot C aside"): the bramble row is the farm state that brings her, and her bubble's title names it
    cause: (s) =>
      s.weather.f < PM.f
        ? "sun"
        : s.clock.year === 1 &&
            !s.mischief.pamela.escapes &&
            brambleRow(s) != null
          ? "bramble"
          : null,
    text: (s) => pamelaTitle(s),
    fire(s, ctx) {
      const P = s.mischief.pamela,
        spot = pamelaSpot(s),
        pos = pamelaPos(s, spot);
      P.visit = {
        spot: spot.kind,
        row: spot.row ?? null,
        x: pos.x,
        z: pos.z,
        day: s.clock.day,
        days: 0,
        choice: null,
        drift: spot.drift ?? null,
      };
      P.escapes++;
      if (meet(s, "pamela")) ctx.say("gran", [ML.pamela.first]);
      return { at: at(pos.x, pos.z, 0.9), label: "Pamela!" };
    },
    look(s, ctx) {
      if (s.mischief.pamela.visit) pamelaCard(s, ctx);
      return {};
    },
    leftAlone(s, ctx) {
      const v = s.mischief.pamela.visit;
      if (v && !v.choice) pamelaChoose(s, ctx, pamelaDefault(v), true);
    },
  },
];
