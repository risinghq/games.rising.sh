// Receipts and the Notebook's choices.
import { own } from "../util.js";
import { CL } from "../lines-giant.js";
import type { State, Ctx, GiantReceipt } from "../types.js";
import type { Giant } from "../state.js";
import { GT } from "./ctx.js";

// ------------------------------------------------------------ [C] receipts and the Notebook's choices (rulings R9)
// A receipt is filed once a year per kind at its visible event (the dawn -> SHE TOOK, the heat breaking -> the shade, her
// first creak -> the cull) and said through the moments queue (story.receipt); the Notebook keeps what you chose and what
// came of it.
// (a save from before track C, v3 or an early v4, has no receipts or Notebook choices yet: they start empty mid-year)
export const filed = (g: Giant) => (g.receipts ??= {});
export function fileReceipt(s: State, ctx: Ctx, data: GiantReceipt) {
  const g = s.giant,
    which = data.which;
  if (filed(g)[which]) return;
  g.receipts[which] = s.clock.day;
  const r = receiptLine(s, data);
  if (r && !receiptFresh(s, r[1])) {
    logChoice(s, `receipt:${which}`, r[1]);
    return;
  } // heard it lately: the Notebook only
  ctx.receipt({
    id: `${which}:${s.clock.year}`,
    kind: "giantReceipt",
    due: s.clock.day,
    data,
  });
}
// A receipt's line is said at most once in T.giant.receipts.fresh years (plan §6 C: none repeats its text within 3 years).
// The memory is s.story.heard, which outlives the year.
export function receiptFresh(s: State, text: string) {
  return !s.story.heard.some(
    ([t, y]) => t === text && s.clock.year - y < GT.receipts.fresh,
  );
}
export function receiptSaid(s: State, text: string) {
  const mem = s.story.heard;
  mem.push([text, s.clock.year]);
  if (mem.length > 40) mem.splice(0, mem.length - 40);
}
const pair = (l: readonly string[] | undefined): [string, string] | null =>
  l?.[0] !== undefined && l[1] !== undefined ? [l[0], l[1]] : null;
export function receiptLine(
  s: State,
  data: GiantReceipt,
): [string, string] | null {
  const R = CL.receipts,
    g = s.giant;
  if (data.which === "dawn")
    return pair(
      own(
        R.dawn,
        data.late
          ? "late"
          : `${data.fog ? "fog" : "clear"}${data.how === "bees" ? "Bees" : "Paws"}`,
      ),
    );
  if (data.which === "heat")
    return pair(data.scalds > 0 ? R.heat.scald : R.heat.clean);
  if (g.cull)
    return pair(own(R.cull, `${g.cull}${data.creaked ? "Creak" : "Quiet"}`));
  return null;
}
export function logChoice(s: State, id: string, text: string) {
  const c = ((s.giant.notebook ??= { choices: [] }).choices ??= []);
  c.push({ d: s.clock.day, id, text });
  if (c.length > GT.receipts.keep) c.splice(0, c.length - GT.receipts.keep);
}
