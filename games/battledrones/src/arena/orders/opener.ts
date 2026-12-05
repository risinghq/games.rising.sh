import {
  OPENER_IDS,
  isOpenerId,
  openerBlocked,
  type OpenerId,
} from "../../sim/openers";
import { refuse } from "./refusal";
import type { Order } from "./types";

export function openerOrder({ w, side, o, out }: Order): string {
  if (out.opener) refuse(`you already picked ${out.opener}`);
  const id = String(o.opener)
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  if (!isOpenerId(id))
    refuse(`no opener "${o.opener}": pick one of ${OPENER_IDS.join(", ")}`);
  const why = openerBlocked(w, side, id as OpenerId);
  if (why) refuse(why);
  out.opener = id as OpenerId;
  return `opener ${id}`;
}
