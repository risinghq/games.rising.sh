// The lot and the beach lot: how many cars fit, who is parked, and the road's meter.
import { clamp } from "../util.js";
import { has, hired } from "../economy.js";
import type { State, Ctx } from "../types.js";
import type { Family } from "../state.js";
import { S } from "./ctx.js";

export function parkingCap(s: State) {
  const pk = S.parking;
  const main =
    pk.y1 +
    (has(s, "gravel") ? pk.gravel : 0) +
    (hired(s, "howie") ? pk.howie : 0) +
    (s.season.gran.direct ? pk.gran : 0);
  return { main, beach: s.season.parking.beachOpen ? pk.beach : 0 };
}
export function syncParking(s: State) {
  const P = s.season.parking,
    c = parkingCap(s);
  P.used = P.main + P.beach;
  P.cap = c.main + c.beach;
}
export function parkSpace(s: State) {
  const P = s.season.parking,
    c = parkingCap(s);
  if (P.main < c.main) return "lot";
  if (P.beachOpen && P.beach < c.beach) return "beach";
  return null;
}
export const roadMeter = (s: State) =>
  clamp((s.season?.road?.q || 0) / S.road.meterCars, 0, 1);
export function park(s: State, ctx: Ctx, lot: string) {
  const P = s.season.parking;
  if (lot === "beach") P.beach++;
  else P.main++;
  syncParking(s);
  ctx.emit({ type: "season/car", kind: "park", lot });
}
// Their car has picked them up: their space in the lot (or on the sand) is free as it pulls away. (A beach-lot car
// leaves its space on the sand earlier, to come round for them; the space counts as theirs until they're in.)
export function freeSpace(s: State, ctx: Ctx, f: Family) {
  const P = s.season.parking;
  if (f.park === "lot") P.main = Math.max(0, P.main - 1);
  else if (f.park === "beach") P.beach = Math.max(0, P.beach - 1);
  syncParking(s);
  if (f.park !== "shuttle")
    ctx.emit({ type: "season/car", kind: "leave", lot: f.park });
}
