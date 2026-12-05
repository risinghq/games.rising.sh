// Receipts (plan §3.12): the consequence of a choice, said later through the queue.
import { T } from "../tuning.js";
import type { State, Ctx, ReceiptIn } from "../types.js";
import { moment } from "./moments.js";

// ------------------------------------------------------------ [foundation] receipts (plan §3.12)
// The consequence of a choice, said later at a visible event ("Stump girl's creaking. Told you."). The choice handler files it
// with its due day; on that day it joins the moments queue (kind 'receipt', handler r.kind), at most one every
// T.story.receiptGapDays, and the handler (or its say) words it from the state then.
export function receipt(s: State, r: ReceiptIn) {
  if (!r.id) return false;
  const R = s.story.receipts;
  if (R.some((x) => x.id === r.id)) return false;
  R.push({ ...r, due: r.due ?? s.clock.day, say: r.say ?? null });
  R.sort((a, b) => a.due - b.due);
  return true;
}
export function receiptsDue(s: State, ctx: Ctx) {
  const R = s.story.receipts,
    d = s.clock.day,
    r = R[0];
  if (!r || r.due > d || s.story.moments.some((m) => m.kind === "receipt"))
    return;
  if (
    s.story.receiptDay != null &&
    d - s.story.receiptDay < T.story.receiptGapDays
  )
    return;
  R.shift();
  moment(s, ctx, {
    id: `receipt:${r.id}`,
    kind: "receipt",
    handler: r.kind,
    data: { ...r.data, receipt: r.id },
    say: r.say,
  });
}
