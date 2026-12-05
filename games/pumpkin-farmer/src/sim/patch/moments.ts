// Sowing days (rulings R2): one moment a morning.
import { T } from "../tuning.js";
import { label } from "../calendar.js";
import { fill } from "../util.js";
import type { SimModule, State, Ctx } from "../types.js";
import { SH, rowCentre, specOf } from "./ctx.js";
import { honeyLesson } from "./honeyLesson.js";
import { bState } from "./lessonState.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import { rowsOf } from "./rows.js";
import { rowTargets, spanText } from "./table.js";

// ------------------------------------------------------------ sowing days (rulings R2: one moment a morning)
// A row goes in (its scheduled morning, or "Plant now"): one beat with whatever else that morning holds (Grandpa's note, the
// first-row banner) under the merge key sow{day}. Skip stops on it; it waits up to sowingLateDays for its window.
export function sowing(s: State, ctx: Ctx, r: number, mine = false) {
  const row = rowsOf(s)[r],
    d = s.clock.day,
    merge = `sow${d}`;
  if (!row?.variety) return;
  (s.patch.sown ??= {})[r] = d;
  ctx.moment({
    id: `sow:${s.clock.year}:${r}`,
    kind: "sowing",
    handler: "sowing",
    merge,
    stop: true,
    mine,
    maxWaitDays: SH.sowingLateDays,
    data: {
      row: r,
      v: row.variety,
      ts: rowTargets(s, r),
      seed: specOf(row.variety)?.seed ?? 0,
    },
  });
  ctx.mod("pokes")?.find?.(s, ctx, "sowing", { merge, mine });
}
const listText = (xs: number[]) =>
  xs.length < 2 ? `${xs[0]}` : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
export const MOMENTS: NonNullable<SimModule["moments"]> = {
  sowing: {
    run(s, ctx, m, group) {
      const sows = group.flatMap((x) => (x.handler === "sowing" ? [x] : []));
      if (sows[0] !== m) return; // the morning's rows are one beat: the first says it for all
      bState(s).sowAt ??= s.clock.clock1x; // (the watering lesson waits for the year's first)
      const rs = sows.map((x) => x.data.row),
        seed = sows.reduce((a, x) => a + x.data.seed, 0),
        first = rs[0];
      if (first === undefined) return;
      const ts = [...new Set(sows.flatMap((x) => x.data.ts))];
      const text =
        rs.length === 1
          ? fill(LINES.sown, {
              r: first + 1,
              Variety: vname(m.data.v),
              targets: spanText(ts) || "late October",
              seed,
            })
          : fill(LINES.sownMany, {
              rs: listText(rs.map((r) => r + 1)),
              targets: spanText(ts) || "late October",
              seed,
            });
      ctx.emit({ type: "toast", text, cls: "good", icon: "patch" });
      ctx.emit({
        type: "patch/sowing",
        rows: rs,
        ...rowCentre(first),
        zoom: T.ui.zoom.patch,
      });
    },
    // no window came (a busy July): the morning's rows still get a line, as a plain toast with the day they went in
    drop(s, ctx, m) {
      bState(s).sowAt ??= s.clock.clock1x;
      const day = s.patch.sown?.[m.data.row];
      if (day != null)
        ctx.emit({
          type: "toast",
          text: fill(LINES.sownLate, {
            r: m.data.row + 1,
            Variety: vname(m.data.v),
            date: label(day),
            targets: spanText(m.data.ts) || "late October",
          }),
          cls: "good",
          icon: "patch",
        });
    },
  },
  // the year-1 honey lesson (a toast-only lesson: it waits for a quiet window like any moment, and is never lost)
  honeyLesson: {
    run: (s, ctx) => honeyLesson(s, ctx),
    drop: (s, ctx) => honeyLesson(s, ctx),
  },
};
