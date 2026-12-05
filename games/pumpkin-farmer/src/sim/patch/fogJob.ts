// The June fog job (rulings R8).
import type { State, Ctx } from "../types.js";
import { FJ, TB, grows, rowCentre } from "./ctx.js";
import { bState, y1 } from "./lessonState.js";
import { rowsOf } from "./rows.js";
import { ghostTargets } from "./table.js";

// ------------------------------------------------------------ the June fog job (rulings R8; FJ.on decides if it ships)
// A scheduled sowing morning in pea soup: sow anyway (a slow start: FJ.slowDays at FJ.slowMul) or wait a day (and if it is
// still pea soup tomorrow the row goes in anyway, slowly). At most FJ.perYear, never on Gran's lesson rows.
export function fogJobDue(s: State, r: number) {
  const row = rowsOf(s)[r];
  return (
    FJ.on &&
    grows(s) &&
    s.weather.f >= FJ.f &&
    bState(s).fogJobs < FJ.perYear &&
    !row?.plan?.waited &&
    !(y1(s) && TB.lesson[r])
  );
}
export function fogJobCard(s: State, ctx: Ctx, r: number) {
  const row = rowsOf(s)[r];
  if (!row?.plan) return;
  const ts = ghostTargets(s, row.plan.variety, s.clock.day),
    w = (ts[0] ?? 1) + 1;
  bState(s).fogJobs++;
  ctx.card({
    kind: "fogjob",
    data: {
      speaker: "gran",
      title: `Pea soup on row ${r + 1}'s morning`,
      row: r,
      at: { ...rowCentre(r), y: 0.5 },
      text: `Row ${r + 1}'s due in, and the seed hates a cold bed.`,
      choices: [
        {
          id: "sow",
          label: "Sow anyway",
          sub: `A slow start: W${w} gets a little less`,
        },
        { id: "wait", label: "Wait a day", sub: `W${w} slides a little later` },
      ],
      defaultChoice: "sow",
    },
  });
}
