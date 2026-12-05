import { POWER_KINDS, applyCalldown, calldownBlocker } from "../../sim/powers";
import type { PowerKind } from "../../sim/types";
import { point } from "./args";
import { refuse } from "./refusal";
import type { Order } from "./types";

export function calldownOrder({ w, fr, side, o, out }: Order): string {
  const power = String(o.calldown)
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace("skyhammer", "hammer") as PowerKind;
  if (!POWER_KINDS.includes(power))
    refuse(`no calldown "${o.calldown}": one of ${POWER_KINDS.join(", ")}`);
  const p = point(w, fr, side, o.at ?? o.to, "at");
  const why = calldownBlocker(w, side, power, p.x, p.y);
  if (why) refuse(why);
  applyCalldown(w, { type: "calldown", faction: side, power, x: p.x, y: p.y });
  out.commands.push({ type: "calldown", faction: side, power, x: p.x, y: p.y });
  return `${power} called on ${fr.tile(p.x, p.y).join(",")}`;
}
