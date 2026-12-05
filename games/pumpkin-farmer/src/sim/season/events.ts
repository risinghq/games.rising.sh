// Per-tick event upkeep.
import { T } from "../tuning.js";
import { isSaturday } from "../calendar.js";
import { aisleZ } from "../layout.js";
import { clamp, round3, fill } from "../util.js";
import { hired } from "../economy.js";
import { deactivate, getActive } from "../events.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import { mod, openWants } from "./crowd.js";
import { CAT, L, S, moment, r3, sec } from "./ctx.js";
import { spotName } from "./incidents.js";
import { famById } from "./state.js";
import { afterBrowse, nextRow } from "./visit.js";

// ------------------------------------------------------------ per-tick event upkeep
export function eventsTick(s: State, ctx: Ctx) {
  const m = s.clock.minute,
    se = s.season;
  // Pamela eats one pumpkin every 15 ticks from her row
  const g = se.goat;
  if (g && ++g.t % CAT.goat.eatTicks === 0) {
    if (!patch.primeStock(s, g.row)) {
      const lr = patch.rowsWithPrime(s).at(-1);
      if (lr !== undefined) {
        g.row = lr;
        g.z = aisleZ(lr);
      }
    }
    if (patch.take(s, g.row, null, 1)) {
      g.ate++;
      ctx.emit({
        type: "season/goat",
        state: "eat",
        x: g.x,
        z: g.z,
        row: g.row,
      });
    }
  }
  // the joey: Biscuit barks toward him after 3 s; at the end of the window mom finds him playing dead
  const anyActive = s.events.active.length > 0;
  const j = anyActive ? getActive(s, "lost_joey") : undefined,
    jd = j?.data;
  if (j && jd) {
    if (m === jd.bark) {
      ctx.emit({ type: "cast", who: "biscuit", act: "bark" });
      ctx.emit({
        type: "season/joey",
        state: "bark",
        x: j.x ?? 0,
        z: j.z ?? 0,
        ...(jd.spot !== undefined && { spot: jd.spot }),
      });
      ctx.emit({ type: "sound", name: "bark" });
    }
    if (m >= (jd.end ?? 0)) {
      const f = famById(s, jd.fam);
      if (f) f.joey = false;
      const spot = spotName(jd.spot || "");
      ctx.emit({
        type: "toast",
        text: fill(L.joeyMissed, { spot }),
        cls: "event",
        icon: "sparkle",
      });
      ctx.emit({
        type: "season/joey",
        state: "missed",
        x: j.x ?? 0,
        z: j.z ?? 0,
      });
      deactivate(s, "lost_joey");
      se.farmer.tasks = se.farmer.tasks.filter(
        (t, i) => i === 0 || t.ev !== "lost_joey",
      );
      ctx.goalLapse("pins", false); // mom found him herself: no "Done", the toast tells it
    }
  }
  // the runaway pumpkin rolls toward the beach; splash
  const rp = se.runaway;
  if (rp) {
    const C = CAT.runaway_pumpkin,
      k = 1 - (rp.end - m) / sec(C.tapSeconds);
    rp.x = r3(C.roll[0] + (C.roll[1] - C.roll[0]) * clamp(k, 0, 1));
    const a = anyActive && getActive(s, "runaway_pumpkin");
    if (a) a.x = rp.x;
    if (m >= rp.end) {
      se.runaway = null;
      deactivate(s, "runaway_pumpkin");
      ctx.emit({ type: "season/runaway", state: "splash", x: rp.x, z: rp.z });
      ctx.emit({
        type: "toast",
        text: L.runawaySplash,
        cls: "event",
        icon: "sparkle",
      });
    }
  }
  // golden hour ends at 16:30
  if (se.golden && m >= CAT.golden_hour.to) {
    se.golden = false;
    deactivate(s, "golden_hour");
  }
  if (se.puffs.length) se.puffs = se.puffs.filter((p) => p.until > m);
  // the toddler: pose done, or ignored
  const td = anyActive ? getActive(s, "toddler_giant") : undefined,
    tdd = td?.data;
  if (td && tdd) {
    const f = famById(s, tdd.fam),
      C = CAT.toddler_giant;
    const posed =
      tdd.posing && !se.farmer.tasks.some((t) => t.ev === "toddler_giant");
    if (posed || m >= (tdd.end ?? 0)) {
      if (f) {
        if (posed) {
          mod(f, "toddler", C.sat);
          s.rep.buzz = round3(
            clamp((s.rep.buzz || 0) + C.buzz, S.buzz[0], S.buzz[1]),
          );
          moment(s, 20, L.moments.toddler);
          ctx.emit({
            type: "toast",
            text: L.toddlerPose,
            cls: "good",
            icon: "giant",
          });
        } else {
          mod(f, "toddler", C.ignore);
          ctx.emit({
            type: "toast",
            text: L.toddlerIgnored,
            cls: "warn",
            icon: "giant",
          });
        }
        f.state = "gawk";
        f.t = 1;
      }
      deactivate(s, "toddler_giant");
    }
  }
  const pe = anyActive ? getActive(s, "proposal")?.data?.end : undefined;
  if (pe !== undefined && m >= pe) deactivate(s, "proposal");
  // the whale dives; everybody wanders back, glowing
  if (se.whale && m >= se.whale.end) {
    se.whale = null;
    deactivate(s, "whale_weekend");
    for (const f of se.families) {
      if (f.state !== "whale") continue;
      mod(f, "whale", CAT.whale.returnSat);
      f.state = "walk";
      f.go = null;
      f.resume = null;
      if (openWants(f).length) nextRow(s, ctx, f);
      else afterBrowse(s, ctx, f);
    }
    ctx.emit({ type: "toast", text: L.whaleBack, cls: "good", icon: "whale" });
  }
  for (const r in se.closed) if ((se.closed[r] ?? 0) <= m) delete se.closed[r];
}

// Bea (hire): a daytime restock trip every 40 ticks when a row is under 30% (never on Sundays: she's at the dam).
export function beaTick(s: State, ctx: Ctx) {
  if (!hired(s, "bea") || !isSaturday(s.clock.day)) return;
  if (++s.season.bea < T.hires.bea.tripTicks) return;
  s.season.bea = 0;
  const r = s.patch.rows.findIndex(
    (row, i) => row.open && patch.fullness(s, i) < T.hires.bea.below,
  );
  if (r < 0 || !patch.barnStock(s)) return;
  const n = patch.restockRow(s, r, S.actions.restockN);
  if (n) ctx.emit({ type: "patch/restock", row: r, n, by: "bea" });
}
