// Which (variety, state) each display slot of a row holds. "The field is the store": a variety shows
// round(slots x stock / yield) pumpkins, and each fruit keeps its slot so a row never reshuffles.
import { own } from "../../sim/util.js";
import { SLOTS, VT, yieldOf } from "./constants.js";
import type { RowView, Slot } from "./types.js";

/** How many of each (variety, state) a row shows: the display rule per variety, split by state. */
export function wantedSlots(w: RowView, cap: number) {
  const want = new Map<string, number>();
  let used = 0;
  const order = Object.keys(w.by).sort((a, b) =>
    a === w.v ? -1 : b === w.v ? 1 : 0,
  );
  for (const v of order) {
    const b = w.by[v],
      total = (b?.green ?? 0) + (b?.prime ?? 0) + (b?.soft ?? 0);
    if (!b || total <= 0) continue;
    const slots = own(VT, v)?.large === false ? SLOTS.mini : SLOTS.large;
    const n = Math.min(
      cap - used,
      Math.min(slots, Math.max(1, Math.round((slots * total) / yieldOf(v)))),
    );
    if (n <= 0) break;
    used += n;
    const pr = Math.round((n * b.prime) / total),
      so = Math.min(n - pr, Math.round((n * b.soft) / total));
    const split: [number, number][] = [
      [2, pr],
      [3, so],
      [1, n - pr - so],
    ];
    for (const [c, k] of split) if (k > 0) want.set(`${v}|${c}`, k);
  }
  return want;
}

/**
 * Moves slots toward the wanted (variety, state) counts with as few visible changes as possible: ripening converts
 * in place (green -> prime -> soft), sales clear slots from the back of the order, new fruit fills from the front.
 */
export function settle(
  slots: Slot[],
  order: readonly number[],
  want: Map<string, number>,
) {
  const have = new Map<string, number>();
  const key = (sl: Slot) => `${sl.v}|${sl.c}`;
  for (const sl of slots)
    if (sl.c) have.set(key(sl), (have.get(key(sl)) || 0) + 1);
  const n = (k: string) => have.get(k) || 0,
    w = (k: string) => want.get(k) || 0;
  const vs = new Set(
    [...want.keys(), ...have.keys()].map((k) => k.split("|")[0]),
  );
  for (const v of vs)
    for (const a of [1, 2]) {
      const b = a + 1;
      let k = Math.min(
        n(`${v}|${a}`) - w(`${v}|${a}`),
        w(`${v}|${b}`) - n(`${v}|${b}`),
      );
      for (const i of order) {
        if (k <= 0) break;
        const sl = slots[i];
        if (sl && sl.v === v && sl.c === a) {
          sl.c = b;
          have.set(`${v}|${a}`, n(`${v}|${a}`) - 1);
          have.set(`${v}|${b}`, n(`${v}|${b}`) + 1);
          k--;
        }
      }
    }
  for (let j = order.length - 1; j >= 0; j--) {
    const i = order[j],
      sl = i === undefined ? undefined : slots[i];
    if (sl && sl.c && n(key(sl)) > w(key(sl))) {
      have.set(key(sl), n(key(sl)) - 1);
      sl.c = 0;
      sl.v = null;
    }
  }
  for (const [k, cnt] of want) {
    let need = cnt - n(k);
    const v = k.slice(0, k.indexOf("|")),
      c = +k.slice(k.indexOf("|") + 1);
    for (const i of order) {
      const sl = slots[i];
      if (need <= 0 || !sl) break;
      if (!sl.c) {
        sl.c = c;
        sl.v = v;
        need--;
      }
    }
    have.set(k, cnt - Math.max(0, need));
  }
}
