// Pamela.
import { T } from "../tuning.js";
import { dayOf } from "../calendar.js";
import { rowZ } from "../layout.js";
import { weighted } from "../rng.js";
import { fill, own } from "../util.js";
import { hurt, yieldOf } from "../patch.js";
import { addScar, alive } from "../giant.js";
import { MISCHIEF_LINES as ML, FRACTIONS } from "../lines-mischief.js";
import type { State, Ctx } from "../types.js";
import type { MischiefPamelaVisit } from "../state.js";
import {
  M,
  PM,
  SPOT,
  at,
  growingRow,
  grows,
  keyed,
  rowsOf,
  say,
  toast,
  u,
  yr,
} from "./ctx.js";
import { ML_LUMPS, brambleGrazed } from "./reads.js";
import { skunkStartle } from "./skunks.js";

// ------------------------------------------------------------ Pamela
const pamelaFrom = (s: State) => {
  const f = yr(PM.from, s);
  return f === undefined ? Infinity : dayOf(f);
};
export function pamelaFree(s: State) {
  const P = s.mischief.pamela;
  return (
    grows(s) &&
    !P.visit &&
    s.clock.day >= pamelaFrom(s) &&
    s.clock.day >= (P.fullUntil || 0) &&
    pamelaSpots(s).length > 0
  );
}
// the lowest bramble row (Row 5 in year 1, then Row 6 once Row 5 is bought...), while it still has bramble to eat
export function brambleRow(s: State) {
  for (const [r, row] of rowsOf(s).entries())
    if (!row.open && (s.mischief.pamela.goatDays[r] || 0) < cutDays()) return r;
  return null;
}
const cutDays = () => Math.ceil(PM.discountCap / PM.discountPerDay);
// The spots she can pick right now, weighted (plan §3.3). Year 1: only the bramble and the washing line (rulings R5, R16).
export interface PamelaSpot {
  kind: "bramble" | "washing" | "row" | "giant";
  row?: number;
  drift?: number | null;
}
function pamelaSpots(s: State): (readonly [PamelaSpot, number])[] {
  const W = PM.weights,
    out: (readonly [PamelaSpot, number])[] = [],
    b = brambleRow(s),
    y1 = s.clock.year === 1;
  if (b != null) out.push([{ kind: "bramble", row: b }, W.bramble]);
  if (!s.mischief.pamela.shawl) out.push([{ kind: "washing" }, W.washing]);
  if (y1) return out;
  rowsOf(s).forEach((r, i) => {
    if (!growingRow(r)) return;
    if (r.stage === "flowers")
      out.push([{ kind: "row", row: i }, W.rowFlowers]);
    else if (r.stage === "vines")
      out.push([{ kind: "row", row: i }, W.rowVines]);
  });
  if (
    alive(s.giant) ||
    (s.giant?.transplantDay != null && s.giant.stage !== "tin")
  ) {
    if ((s.mischief.skunkedUntil || 0) <= s.clock.day)
      out.push([{ kind: "giant" }, W.giant]);
  }
  return out;
}
export function pamelaSpot(s: State): PamelaSpot {
  const P = s.mischief.pamela,
    list = pamelaSpots(s);
  const washing: PamelaSpot = { kind: "washing" };
  // her first escape of year 1 is slot C's, into the bramble (plan §3.3)
  let spot: PamelaSpot | undefined =
    s.clock.year === 1 && P.escapes === 0
      ? list.find(([x]) => x.kind === "bramble")?.[0]
      : undefined;
  spot ??= weighted(keyed(s, "pamelaSpot"), list) ?? washing;
  // years 2+: a planted row next to the bramble she's in may tempt her (announced up front in the bubble)
  if (spot.kind === "bramble" && spot.row != null && s.clock.year > 1) {
    const n = spot.row - 1;
    if (growingRow(rowsOf(s)[n])) spot = { ...spot, drift: n };
  }
  return spot;
}
export function pamelaPos(
  s: State,
  spot: { kind: string; row?: number | null },
): { x: number; z: number } {
  const r = spot.row;
  if (spot.kind === "bramble" && r != null) {
    const k = brambleGrazed(s, r) / M.pamela.lumpsPerDay / cutDays();
    return { x: 5.6 - k * 13.5, z: rowZ(r) - 0.3 };
  }
  if (spot.kind === "row" && r != null)
    return { x: -1.2 + u(s, "pamelaX") * 4, z: rowZ(r) };
  if (spot.kind === "giant") return SPOT.giantSide;
  return { ...SPOT.washing };
}
export function pamelaTitle(s: State) {
  const v = s.mischief.pamela.visit;
  return v
    ? fill(own(ML.pamela.title, v.spot) ?? "", { r: (v.row ?? 0) + 1 })
    : "";
}
// what a day of grazing there costs, in the bubble's words (computed from T so a retune can't make it lie)
const rowBite = (s: State, r: number | null) =>
  Math.max(
    1,
    Math.round(
      yieldOf(r == null ? null : (rowsOf(s)[r]?.variety ?? null)) * PM.rowHurt,
    ),
  );
function grazeSub(s: State, v: MischiefPamelaVisit): string {
  if (v.spot === "bramble")
    return v.drift != null
      ? fill(ML.pamela.sub.drift, { r: v.drift + 1 })
      : ML.pamela.sub.bramble;
  if (v.spot === "row")
    return fill(ML.pamela.sub.row, { n: rowBite(s, v.row) });
  return own(ML.pamela.sub, v.spot) ?? "";
}
// the "left alone" choice: she grazes where grazing is harmless, Biscuit walks her home from a row or the giant
export const pamelaDefault = (v: MischiefPamelaVisit) =>
  v.spot === "row" || v.spot === "giant" ? "whistle" : "graze";
// Both buttons look the same (rulings R5): neither is styled primary; a tap outside is the left-alone choice. Pamela has her
// say in it, the only thing she ever says (plan §2.5): "Mehh."
export function pamelaCard(s: State, ctx: Ctx) {
  const v = s.mischief.pamela.visit;
  if (!v) return;
  ctx.card({
    kind: "mischief",
    data: {
      kind: "pamela",
      spot: v.spot,
      title: pamelaTitle(s),
      text: say(s, ctx, "pamela.meh", ML.pamela.meh),
      defaultChoice: pamelaDefault(v),
      at: at(v.x, v.z, 0.9),
      choices: [
        { id: "graze", label: ML.pamela.graze, sub: grazeSub(s, v) },
        { id: "whistle", label: ML.pamela.whistle, sub: ML.pamela.whistleSub },
      ],
    },
  });
}
export function pamelaChoose(
  s: State,
  ctx: Ctx,
  choice: string,
  alone = false,
) {
  const v = s.mischief.pamela.visit;
  if (!v || v.choice) return;
  if (choice === "whistle") {
    pamelaHome(s, ctx, "whistle");
    return;
  }
  v.choice = "graze";
  grazeDay(s, ctx, !alone); // the payoff shows at once: lumps vanish, Gran says how much is clear
}
// One day of Pamela grazing her spot (at most maxDays). now: the player just chose it (Gran comments).
function grazeDay(s: State, ctx: Ctx, now = false) {
  const P = s.mischief.pamela,
    v = P.visit;
  if (!v) return;
  const r = v.row;
  v.days++;
  if (v.spot === "bramble" && r != null) {
    const n = Math.min(cutDays(), (P.goatDays[r] || 0) + 1);
    P.goatDays[r] = n;
    const pos = pamelaPos(s, { kind: v.spot, row: r });
    v.x = pos.x;
    v.z = pos.z;
    const frac =
      FRACTIONS[
        Math.min(
          FRACTIONS.length - 1,
          Math.round(((n * PM.lumpsPerDay) / ML_LUMPS) * 6),
        )
      ] ?? "";
    if (n >= cutDays()) {
      ctx.say("gran", [fill(ML.pamela.cleared, { r: r + 1 })]);
      pamelaHome(s, ctx, "full");
      return;
    }
    if (now) ctx.say("gran", [fill(ML.pamela.clear, { r: r + 1, frac })]);
    else toast(ctx, ML.pamela.bit, "patch", "good");
  } else if (v.spot === "row" && r != null) {
    const row = rowsOf(s)[r];
    if (row && growingRow(row)) {
      hurt(s, row, PM.rowHurt, "goat");
      toast(
        ctx,
        fill(ML.pamela.ate, { n: rowBite(s, r), r: r + 1 }),
        "patch",
        "warn",
      );
    }
  } else if (v.spot === "giant") {
    if (s.giant && alive(s.giant)) addScar(s, s.giant, "goat");
    if (s.mischief.visit?.id === "skunk_shade") {
      skunkStartle(s, ctx);
      pamelaHome(s, ctx, "skunks");
      return;
    }
  } else if (v.spot === "washing") {
    P.shawl = true;
    ctx.say("gran", [ML.pamela.shawl]);
    pamelaHome(s, ctx, "full");
    return;
  }
  if (v.days >= PM.maxDays) pamelaHome(s, ctx, "full");
}
// She goes home (Biscuit walks her, she's full, the bees or a foghorn sent her): the cooldown is longer after a feast.
export function pamelaHome(s: State, ctx: Ctx, why: string) {
  const P = s.mischief.pamela,
    v = P.visit;
  if (!v) return;
  P.visit = null;
  if (s.mischief.pin?.id === "pamela") s.mischief.pin = null;
  const [shortRest, longRest] = PM.cooldown;
  P.fullUntil = s.clock.day + (v.days >= PM.fullDays ? longRest : shortRest);
  if (why === "whistle") ctx.emit({ type: "mischief/whistle", x: v.x, z: v.z });
  ctx.emit({ type: "mischief/leave", id: "pamela", x: v.x, z: v.z, why });
  const texts: Record<string, string> = {
    whistle: ML.pamela.home,
    full: ML.pamela.full,
    bees: ML.pamela.bees,
    foghorn: ML.pamela.foghorn,
    skunks: ML.pamela.skunks,
    gone: ML.pamela.gone,
  };
  const text = own(texts, why);
  if (text && !(why === "full" && v.spot === "washing"))
    toast(ctx, text, "sparkle", why === "whistle" ? "good" : "");
}
// Each morning she's out: the bees may send her home on day 1 (a bee day with full hives), she may drift into the planted
// row next to the bramble (years 2+; the pin re-arms), and she grazes another day.
export function pamelaDay(s: State, ctx: Ctx) {
  const P = s.mischief.pamela,
    v = P.visit;
  if (!v || !v.choice || v.day === s.clock.day) return;
  const pa = s.patch;
  if (
    v.days === 1 &&
    s.unlocks.hives &&
    s.weather.f < T.patch.bees.f &&
    pa &&
    pa.honeyReady >= PM.beeFull * pa.hives * T.patch.hives.cap &&
    u(s, "bees") < PM.beeChase
  ) {
    pamelaHome(s, ctx, "bees");
    return;
  }
  if (
    v.spot === "bramble" &&
    v.drift != null &&
    growingRow(rowsOf(s)[v.drift]) &&
    u(s, "drift") < PM.drift
  ) {
    const r = v.drift,
      pos = { x: 4.4, z: rowZ(r) };
    Object.assign(v, {
      spot: "row",
      row: r,
      x: pos.x,
      z: pos.z,
      choice: null,
      drift: null,
    });
    toast(ctx, fill(ML.pamela.drift, { r: r + 1 }), "sparkle", "warn");
    if (!s.mischief.pin)
      s.mischief.pin = {
        id: "pamela",
        ...at(pos.x, pos.z, 0.9),
        label: "Pamela!",
        until1x: s.clock.clock1x + T.lane.pinLife1x,
      };
    return;
  }
  grazeDay(s, ctx);
}
