// Onboarding beats (design §3, year 1: one verb a day).
import { HIDEOUTS, aisleZ } from "../layout.js";
import { fill } from "../util.js";
import { fireNow } from "../events.js";
import { LINES } from "../story.js";
import * as patch from "../patch.js";
import type { State, Ctx, Beat } from "../types.js";
import { CAT, D, L, S, Y1, weekendNow } from "./ctx.js";
import { frontRestockRow } from "./farmer.js";

// ------------------------------------------------------------ onboarding beats (design §3, year 1: one verb a day)
const standGlide = { x: -5, z: -5.6, zoom: 1.5 };
export const BEATS: Beat[] = [
  {
    // #17 RING UP (W1 Sat): the Mayor opens the gate, Gran explains the till
    id: "season.ringUp",
    year: 1,
    order: 18,
    at: Y1.ringUp,
    when: (s: State) => weekendNow(s) && s.clock.day >= D(Y1.ringUp),
    run(_s, ctx) {
      ctx.unlock("ringup");
      ctx.say("mayor", [L.gate], { glide: standGlide });
      ctx.say("gran", [LINES.gran.ringUp, L.ringUp2], {
        goal: { id: "ringUp", target: { kind: "fab", id: "ringup" } },
      });
    },
  },
  {
    // #18 your farmer runs; want bubbles (W1 Sun): the fox who wants a white one
    id: "season.wants",
    year: 1,
    order: 19,
    at: Y1.wants,
    when: (s: State) =>
      weekendNow(s) &&
      s.clock.day >= D(Y1.wants) &&
      (s.season.families.some((f) => f.bubble?.kind === "want") ||
        s.clock.minute >= 600),
    run(s: State, ctx: Ctx) {
      ctx.unlock("wants");
      const f =
        s.season.families.find((x) => x.script === "fox" && x.bubble) ||
        s.season.families.find((x) => x.bubble?.kind === "want");
      if (f?.bubble) f.bubble.t = Math.max(f.bubble.t, S.answerWait); // the lesson's bubble waits for you
      ctx.say("gran", [LINES.gran.wants, L.wants2], {
        goal: { id: "wants", target: { kind: "pin", id: "want-0" } },
        glide: f ? { x: f.x, z: f.z, zoom: 1.3 } : undefined,
      });
    },
  },
  {
    // #19 restock (W2 Sat). If the barn is empty Gran stocks 12 "from her own little patch" so the lesson always works.
    id: "season.restock",
    year: 1,
    order: 20,
    at: Y1.restock,
    when: (s: State) => weekendNow(s) && s.clock.day >= D(Y1.restock),
    run(s: State, ctx: Ctx) {
      ctx.unlock("restock");
      const lines = [LINES.gran.restock, L.restock2];
      if (!patch.barnStock(s)) {
        s.patch.barnLots.push({
          v: "classic",
          n: S.scripted.granStock,
          age: 0,
          st: "prime",
          sa: 0,
          tr: false,
        });
        patch.refreshRows(s);
        lines.splice(1, 1, LINES.gran.ownPatch);
      }
      // Gran names the row the barn's Restock button will fill (the emptiest, front rows first), and so does the goal
      const row = (frontRestockRow(s) ?? 0) + 1;
      ctx.say("gran", lines, {
        vars: { row },
        goal: {
          id: "restock",
          text: fill(LINES.goals.restock, { row }),
          target: { kind: "station", id: "barn" },
        },
        glide: { x: -9, z: -8, zoom: 0.9 },
      });
    },
  },
  {
    // #20 wagons and strays (W2 Sun, Dez's cameo): three wagons are already out in row 4
    id: "season.wagons",
    year: 1,
    order: 21,
    at: Y1.wagons,
    when: (s: State) => weekendNow(s) && s.clock.day >= D(Y1.wagons),
    run(s: State, ctx: Ctx) {
      ctx.unlock("wagons");
      const W = s.season.wagons,
        r = S.scripted.wagonRow;
      for (let i = 0; i < S.scripted.wagons && W.free > 0; i++) {
        W.free--;
        W.strays.push({
          id: `lesson${i}`,
          x: -6 + i * 4.5,
          z: aisleZ(r) + 0.35,
          lesson: true,
        });
      }
      ctx.say("dez", [LINES.dez.wagons, L.wagons2], {
        goal: { id: "wagons", target: { kind: "pin", id: "stray-0" } },
        glide: { x: -1.5, z: aisleZ(r), zoom: 1 },
      });
    },
  },
  {
    // #21 the Route 46 meter and the levers (W3 Sat, the scripted heat wave): Hal
    id: "season.route46",
    year: 1,
    order: 22,
    at: Y1.route46,
    when: (s: State) => weekendNow(s) && s.clock.day >= D(Y1.route46),
    run(_s, ctx) {
      ctx.unlock("route46");
      ctx.say("hal", [LINES.hal.route46, L.route46b], {
        goal: { id: "route46", target: { kind: "station", id: "lot" } },
        glide: { x: -15, z: -4.6, zoom: 1.1 },
      });
    },
  },
  {
    // #22 event pins (W3 Sun, a scripted lost joey): a possum mom ("PIP!") with Biscuit barking
    id: "season.pins",
    year: 1,
    order: 23,
    at: Y1.pins,
    when: (s: State) =>
      weekendNow(s) &&
      s.clock.day >= D(Y1.pins) &&
      s.season.families.some(
        (f) =>
          f.script === "possum" &&
          ["walk", "pick", "want"].includes(f.state) &&
          s.clock.minute >= f.arr + S.scripted.joeyAfter,
      ),
    run(s: State, ctx: Ctx) {
      ctx.unlock("pins");
      const f = s.season.families.find((x) => x.script === "possum");
      if (!f) return;
      fireNow(s, ctx, "lost_joey", {
        fam: f.id,
        spot: "hayfort",
        ticks: CAT.lost_joey.lessonTicks,
      });
      ctx.markIntro();
      ctx.say("possumMom", [LINES.possumMom.lostJoey, L.joey2], {
        goal: { id: "pins", target: { kind: "pin", id: "lost_joey" } },
        glide: {
          x: (f.x + HIDEOUTS.hayfort.x) / 2,
          z: (f.z + HIDEOUTS.hayfort.z) / 2,
          zoom: 1.1,
        },
      }); // mom and the hay fort in one frame
    },
  },
  {
    // Y2: Hal announces the morning card the Friday before (the card itself would hide him)
    id: "season.y2morning",
    year: 2,
    order: 40,
    when: (s: State) =>
      s.clock.phase === "october" && s.clock.day >= D("Oct 2"),
    run(_s, ctx) {
      ctx.say("hal", [L.y2morning]);
    },
  },
  {
    // Y2: Perfect Seekers and Old-Timers (Gran), a week later
    id: "season.y2types",
    year: 2,
    order: 41,
    when: (s: State) => weekendNow(s) && s.clock.day >= D("Oct 10"),
    run(_s, ctx) {
      ctx.say("gran", [L.y2types]);
    },
  },
];
