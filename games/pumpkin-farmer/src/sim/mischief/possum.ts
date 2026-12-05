// The possum.
import { T } from "../tuning.js";
import { dayOf } from "../calendar.js";
import { fill } from "../util.js";
import { find } from "../pokes.js";
import { MISCHIEF_LINES as ML } from "../lines-mischief.js";
import type { State, Ctx } from "../types.js";
import type { MischiefVisit } from "../state.js";
import {
  M,
  at,
  bugsOf,
  endVisit,
  growingIdx,
  rowsOf,
  say,
  toast,
  u,
} from "./ctx.js";

// ------------------------------------------------------------ the possum
// year 1: her first visit is slot E's (Jul 9-11); years 2+: any grey day
export const possumReady = (s: State) =>
  s.clock.year > 1 || s.clock.day >= dayOf(T.lane.y1.slots.E[0][0]);
export function possumRow(s: State): number | null {
  const rows = growingIdx(s);
  if (!rows.length) return null;
  const buggy = rows
    .filter((i) => bugsOf(s, i) > 0)
    .sort((a, b) => bugsOf(s, b) - bugsOf(s, a));
  return buggy[0] ?? rows[Math.floor(u(s, "possumRow") * rows.length)] ?? null;
}
// While she rests (bugs unlocked): her joeys herd that row's bugs off and no cluster starts there for shieldDays.
export function shield(s: State, ctx: Ctx) {
  const v = s.mischief.visit;
  if (
    v?.id !== "possum_nap" ||
    !v.rest ||
    v.row == null ||
    !(s.unlocks.bugs || s.clock.year > 1)
  )
    return;
  const row = rowsOf(s)[v.row];
  if (!row) return;
  row.shieldUntil = Math.max(
    row.shieldUntil || 0,
    s.clock.day + M.possum.shieldDays,
  );
  if (row.bugs > 0) {
    row.bugs = Math.max(
      0,
      Math.round((row.bugs - M.possum.shrink) * 1000) / 1000,
    );
    if (!v.told) {
      v.told = true;
      toast(ctx, ML.possum.shield, "patch", "good");
    }
    if (row.bugs <= 0)
      ctx.emit({ type: "patch/bugsCleared", row: v.row, by: "possum" });
  }
}
export function possumCard(s: State, ctx: Ctx, v: MischiefVisit, row: number) {
  const bugs = !!(s.unlocks.bugs || s.clock.year > 1),
    r = row + 1;
  ctx.card({
    kind: "mischief",
    data: {
      kind: "possum",
      title: fill(ML.possum.title, { r }),
      defaultChoice: "rest",
      at: at(v.x, v.z, 0.5),
      choices: [
        {
          id: "rest",
          label: ML.possum.rest,
          sub: fill(bugs ? ML.possum.restSubBugs : ML.possum.restSub, { r }),
        },
        {
          id: "ask",
          label: ML.possum.ask,
          sub: fill(ML.possum.askSub, { n: M.possum.coupon }),
        },
      ],
    },
  });
}
export function possumAnswer(s: State, ctx: Ctx, choice: string) {
  const v = s.mischief.visit;
  if (v?.id !== "possum_nap") return;
  if (choice === "ask") {
    ctx.say("possumMom", [ML.possum.asked]);
    if (!find(s, ctx, "pouch", { mine: true })) {
      ctx.money(M.possum.coupon, "gifts");
      toast(
        ctx,
        fill(ML.possum.coupon, { n: M.possum.coupon }),
        "coin",
        "good",
      );
    }
    endVisit(s, ctx, "ask");
    return;
  }
  v.rest = true;
  ctx.say("possumMom", [say(s, ctx, "possum.dead", ML.possum.dead)]);
  shield(s, ctx);
}
