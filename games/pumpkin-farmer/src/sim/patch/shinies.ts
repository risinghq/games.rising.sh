// Shinies, the swarm and the volunteer vine.
import { monthOf, secondsPerDay } from "../calendar.js";
import { rowZ, SWARM_SPOTS } from "../layout.js";
import { chance, pick } from "../rng.js";
import { fill, own } from "../util.js";
import { activate, deactivate, fireNow } from "../events.js";
import type { State, Ctx } from "../types.js";
import type { PatchRow, PatchRowFruit, PatchShiny } from "../state.js";
import { CAT, specOf } from "./ctx.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import { rowsOf } from "./rows.js";

/** Where a row's squash-bug cluster sits (x): the renderer draws it there and the bug pin points at it. */
export const bugSpot = (r: number) => -7 + ((r * 5) % 7) * 2;

// ------------------------------------------------------------ shinies, swarm, volunteer vine, the parking lot (§10)
export function maybeShiny(
  s: State,
  ctx: Ctx,
  r: number,
  row: PatchRow,
  c: PatchRowFruit,
) {
  const C = CAT.shiny;
  if (!C.months.includes(monthOf(s.clock.day)) || row.shiny || !(c.n > 0))
    return;
  if (!chance(ctx.rng("patch"), c.n / C.perFruit)) return;
  fireNow(s, ctx, "shiny", { row: r, v: c.v, life: specOf(c.v)?.prime ?? 0 });
}
export function shinyEnd(s: State, id: string | undefined, state: string) {
  const sh = s.patch.shinies.find((x) => x.id === id);
  if (!sh) return;
  if (sh.state === "field") sh.state = state;
  for (const row of rowsOf(s)) if (row.shiny?.id === id) row.shiny = null;
  if (!s.patch.shinies.some((x) => x.state === "field")) deactivate(s, "shiny");
}
export function shinyCard(_s: State, ctx: Ctx, sh: PatchShiny) {
  const C = CAT.shiny,
    L = LINES.shiny,
    amt = Math.round((specOf(sh.v)?.price ?? 0) * C.sellMul);
  ctx.card({
    kind: "shiny",
    data: {
      eyebrow: `Row ${(sh.row ?? 0) + 1} · ${vname(sh.v)}`,
      title: L.title,
      text: own(L, sh.kind) ?? "",
      kind: sh.kind,
      shiny: sh.id,
      choices: [
        { id: "sell", label: L.sell, sub: fill(L.sellSub, { amt: `$${amt}` }) },
        { id: "display", label: L.display, sub: L.displaySub },
        {
          id: "auction",
          label: L.auction,
          sub: fill(L.auctionSub, {
            lo: `$${C.auction[0]}`,
            hi: `$${C.auction[1]}`,
          }),
          primary: true,
        },
      ],
      defaultChoice: "sell",
    },
  });
}
export function newShiny(
  s: State,
  ctx: Ctx,
  {
    row: r = null,
    v = "",
    life = 10,
    state = "field",
  }: { row?: number | null; v?: string; life?: number; state?: string },
) {
  // his face is a callback for growers who have met him: the Weighmaster is never seen before the first weigh-off
  const kinds = Object.keys(CAT.shiny.kinds).filter(
    (k) => k !== "weighmaster" || s.clock.year > 1,
  );
  const sh: PatchShiny = {
    id: `sh${s.clock.year}-${++s.patch.seq}`,
    row: r,
    v,
    kind: pick(ctx.rng("patch"), kinds),
    state,
    day: s.clock.day,
    until: s.clock.day + life,
    year: s.clock.year,
  };
  s.patch.shinies.push(sh);
  const target = r === null ? undefined : rowsOf(s)[r];
  if (r !== null && target && state === "field") {
    target.shiny = { id: sh.id, kind: sh.kind };
    activate(s, {
      id: "shiny",
      until: sh.until,
      x: bugSpot(r) - 2,
      z: rowZ(r),
    }); // where the camera director looks
  }
  ctx.emit({ type: "patch/shiny", id: sh.id, row: r, kind: sh.kind, state });
  ctx.story("shiny", 15, { kind: sh.kind, row: r });
  return sh;
}

export const swarmSpots = () =>
  Object.keys(SWARM_SPOTS).filter((k) => k !== "weighmasterHat");
const daysFor1x = (seconds: number, d: number) =>
  Math.max(1, Math.ceil(seconds / secondsPerDay(d)));
/** Land a swarm (the director's swarm event, or the weigh-off slice's 15% on the Weighmaster's hat). */
export function startSwarm(s: State, ctx: Ctx, spot: string) {
  const p = own(SWARM_SPOTS, spot);
  if (!p) return;
  activate(s, {
    id: "swarm",
    until: s.clock.day + daysFor1x(CAT.swarm.tapSeconds, s.clock.day),
    x: p.x,
    z: p.z,
    data: { spot, y: p.y },
  });
  s.patch.swarm = { spot, day: s.clock.day };
  ctx.emit({ type: "patch/swarm", state: "landed", spot });
  ctx.emit({ type: "sound", name: "buzz" });
}
export const swarmText = (s: State) =>
  fill(own(LINES.swarm, s.patch.swarm?.spot ?? "") ?? LINES.swarm.scarecrow, {
    name: s.giant?.name || "your giant",
  });
