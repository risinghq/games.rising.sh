// The UI's verbs; bots use the same ones.
import { own } from "../util.js";
import { isActive } from "../events.js";
import * as patch from "../patch.js";
import type { State, ActionHandlers, ActionResult } from "../types.js";
import { panicNight } from "./cards.js";
import { onSite } from "./catalogue.js";
import { TIERS, frontFamily, queueReady, serve } from "./checkout.js";
import { mod, openWants } from "./crowd.js";
import { L, S, SP, VT, atStand, fail, vname, weekendNow } from "./ctx.js";
import { answering } from "./family.js";
import { addTask } from "./farmer.js";
import { startle } from "./incidents.js";
import { FARMER_SPOTS } from "./paths.js";
import { famById } from "./state.js";

// ------------------------------------------------------------ actions (the UI's verbs; bots use the same ones)
const weekendAct = (s: State) =>
  weekendNow(s) ? null : fail("the stand is only busy on weekends");
function counted(s: State, r: ActionResult) {
  if (r.ok) {
    s.season.day.acts++;
    s.season.acts.push(s.clock.minute);
    if (s.season.acts.length > 24) s.season.acts.shift();
  }
  return r;
}
export const ACTIONS = {
  // RING UP: serve the front family at once (taps buffer up to 2 while they walk up). Rush within 12 ticks.
  "season/ringUp": (s, _a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    if (!atStand(s)) return fail("get back to the stand first");
    const front = frontFamily(s);
    if (front && queueReady(s)) {
      serve(s, ctx, front, "you");
      return counted(s, {
        ok: true,
        served: front.id,
        rush: s.season.you.rush,
      });
    }
    if (!s.season.queue.length) return fail("nobody in line yet");
    if (s.season.you.buffer >= S.you.buffer)
      return fail("they are on their way");
    s.season.you.buffer++;
    return counted(s, { ok: true, buffered: s.season.you.buffer });
  },
  // Send your farmer to a station or a row (the station bar, a world tap, "Back to the stand").
  "season/go": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    const to = a.to;
    if (!own(FARMER_SPOTS, to) && to !== "row") return fail("nowhere to go");
    if (to === "row" && (a.row === undefined || !s.patch.rows[a.row]))
      return fail("no such row");
    if (
      s.season.farmer.at === to &&
      to !== "row" &&
      !s.season.farmer.tasks.length
    )
      return { ok: true, already: true };
    if (to === "lot" && !(s.unlocks.route46 || s.clock.year > 1))
      return fail("Hal will tell you about the lot");
    addTask(s, ctx, { k: "go", to, row: a.row });
    return counted(s, { ok: true });
  },
  "season/restock": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    if (!patch.barnStock(s)) return fail("the barn is empty");
    if (a.row != null && !s.patch.rows[a.row]?.open)
      return fail("that row is still bramble");
    if (a.row != null && patch.fullness(s, a.row) >= 1)
      return fail("that row is full");
    if (!addTask(s, ctx, { k: "restock", row: a.row ?? null }))
      return fail("your farmer has their paws full");
    return counted(s, { ok: true });
  },
  "season/cut": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    if (!s.patch.rows[a.row]?.stock.prime)
      return fail("nothing ripe in that row");
    if (!patch.barnFree(s)) return fail("the barn is full");
    if (!addTask(s, ctx, { k: "cut", row: a.row }))
      return fail("your farmer has their paws full");
    return counted(s, { ok: true });
  },
  // Answer a [?] bubble: choice 'fetch' (the barn has it) or a variety to suggest ("Try ___"); 'look' holds it a moment.
  "season/answer": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    const f = famById(s, a.id);
    if (!f?.bubble || f.bubble.kind !== "want" || f.state !== "want")
      return fail("they have moved on");
    if (!(s.unlocks.wants || s.clock.year > 1))
      return fail("Gran will show you on Sunday");
    if (a.choice === "look") {
      if (!f.bubble.looked) {
        f.bubble.looked = true;
        f.bubble.t += S.bubbleHold;
      }
      return { ok: true };
    }
    if (answering(s, f)) return fail("your farmer is already on it");
    const w = openWants(f)[0];
    if (!w) return fail("they have moved on");
    if (a.choice === "fetch") {
      if (!patch.barnStock(s, w.v)) return fail(`no ${vname(w.v)} in the barn`);
      if (!addTask(s, ctx, { k: "fetch", fam: f.id, want: w.v }))
        return fail("your farmer has their paws full");
    } else {
      if (!own(VT, a.choice) || !patch.rowsWithPrime(s, a.choice).length)
        return fail("none of those in the field");
      if (!addTask(s, ctx, { k: "try", fam: f.id, v: a.choice, want: w.v }))
        return fail("your farmer has their paws full");
    }
    f.bubble.held = S.answerWait;
    ctx.emit({
      type: "season/answer",
      id: f.id,
      ok: null,
      how: a.choice === "fetch" ? "fetch" : "try",
      v: a.choice,
    });
    return counted(s, { ok: true });
  },
  "season/stray": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    const W = s.season.wagons,
      F = s.season.farmer;
    const taken = new Set(
      F.tasks.filter((t) => t.k === "stray").map((t) => t.id),
    );
    const w = a.id
      ? W.strays.find((x) => x.id === a.id)
      : W.strays
          .filter((x) => !taken.has(x.id))
          .sort(
            (p, q) =>
              (p.x - F.x) ** 2 +
              (p.z - F.z) ** 2 -
              (q.x - F.x) ** 2 -
              (q.z - F.z) ** 2,
          )[0];
    if (!w) return fail("no stray wagons out there");
    if (!addTask(s, ctx, { k: "stray", id: w.id }))
      return fail("your farmer has their paws full");
    return counted(s, { ok: true });
  },
  // Traffic levers: the beach lot and Gran on traffic need you at the lot; "Tell Hal we're full" is a phone call.
  "season/lever": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    if (!(s.unlocks.route46 || s.clock.year > 1))
      return fail("Hal will tell you about Route 46");
    if (a.id === "hal") {
      s.season.halUntil = s.clock.minute + S.tellHal.ticks;
      ctx.emit({ type: "toast", text: L.halFull, cls: "event", icon: "radio" });
      ctx.emit({ type: "season/lever", id: "hal", on: true });
      return counted(s, { ok: true });
    }
    if (a.id !== "beach" && a.id !== "gran") return fail("no such lever");
    const cur =
      a.id === "beach" ? s.season.parking.beachOpen : s.season.gran.direct;
    const on = a.on ?? !cur;
    if (on === cur) return { ok: true, already: true };
    if (!addTask(s, ctx, { k: "lever", id: a.id, on }))
      return fail("your farmer has their paws full");
    return counted(s, { ok: true });
  },
  // Events that need your farmer: the goat, the lost joey, the toddler, the proposal, Dez.
  "season/chase": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    if (a.id === "goat" ? !s.season.goat : !isActive(s, a.id))
      return fail("it is over");
    if (
      ![
        "goat",
        "lost_joey",
        "toddler_giant",
        "proposal",
        "dez_wanders",
      ].includes(a.id)
    )
      return fail("nothing to chase");
    if (!addTask(s, ctx, { k: "chase", ev: a.id }))
      return fail("your farmer has their paws full");
    return counted(s, { ok: true });
  },
  "season/treat": (s, a, ctx) => {
    const no = weekendAct(s);
    if (no) return no;
    if (!addTask(s, ctx, { k: "treat", plot: a.plot ?? 1 }))
      return fail("your farmer has their paws full");
    return counted(s, { ok: true });
  },
  // The morning card's price board, shuttle and radio spot (Y2+). Charged when the gate opens.
  "season/plan": (s, a) => {
    if (s.clock.phase !== "october" || s.clock.year < S.tiers.fromYear)
      return fail("the price board arrives in year 2");
    if (a.tier != null) {
      if (!TIERS.includes(a.tier)) return fail("no such price");
      s.season.tier = a.tier;
    }
    if (a.shuttle != null) s.season.shuttlePlan = !!a.shuttle;
    if (a.radio != null) s.season.radioPlan = !!a.radio;
    return { ok: true };
  },
  // The lighthouse foghorn three times in five seconds: the coyote pups howl back, the harbor seals bark back and the
  // skunks startle.
  "season/foghorn": (s, _a, ctx) => {
    if (!weekendNow(s)) return { ok: true };
    for (const f of onSite(s))
      if (f.species === "coyote") mod(f, "cosy", SP.coyote.howlSat ?? 0);
    for (const f of onSite(s))
      if (f.species === "seal") mod(f, "cosy", SP.seal.barkSat ?? 0);
    const howl = onSite(s).some((f) => f.species === "coyote"),
      bark = onSite(s).some((f) => f.species === "seal");
    if (howl || bark)
      ctx.emit({
        type: "toast",
        text:
          howl && bark ? L.foghornBoth : howl ? L.foghornHowl : L.foghornBark,
        cls: "event",
        icon: "sound",
      });
    const sk = onSite(s).find((f) => f.species === "skunk");
    if (sk) startle(s, ctx, sk.x, sk.z);
    return { ok: true };
  },
  "season/panic": (s, _a, ctx) => {
    const r = panicNight(s, ctx);
    return r ? { ok: true, ...r } : fail("no panic tonight");
  },
} satisfies ActionHandlers;
