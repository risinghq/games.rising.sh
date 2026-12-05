// The year's ledger, one scrollable card.
import { T } from "../tuning.js";
import { own } from "../util.js";
import { reportCards } from "../patch.js";
import * as giant from "../giant.js";
import type { State } from "../types.js";
import type { PatchReportRow } from "../state.js";
import { LW } from "./ctx.js";
import { porchPlant } from "./porch.js";

// ------------------------------------------------------------ the ledger (one scrollable card)
const sumOf = (o: Record<string, number>) =>
  Object.values(o || {}).reduce((a, b) => a + b, 0);
export function ledgerSummary(s: State) {
  const H = s.ledger.history,
    L = H.at(-1) || {
      year: s.clock.year,
      income: s.ledger.year.income,
      expense: s.ledger.year.expense,
      net: 0,
    };
  const rows = (o: Record<string, number>) =>
    Object.entries(o || {})
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({
        cat: k,
        label: own(LW.cats, k) ?? k.charAt(0).toUpperCase() + k.slice(1),
        v,
      }));
  const st = s.season?.totals || {}; // the season slice's year totals (served, turned, walkoffs, rStart, buzzPeak, goatAte)
  const rep = s.patch?.report,
    rowsR = (rep?.rows || []).filter((R): R is PatchReportRow => !!R);
  const waste = {
    soft: rowsR.reduce(
      (a, R) => a + Math.max(0, (R.soft || 0) - (R.soldSoft || 0)),
      0,
    ),
    rotten: rowsR.reduce((a, R) => a + (R.rotten || 0), 0),
    green: rowsR.reduce((a, R) => a + (R.green || 0), 0),
    goat: st.goatAte ?? 0,
  };
  const p = porchPlant(s) || s.giant;
  const hist = s.giant?.history || [];
  return {
    year: L.year,
    income: rows(L.income),
    expense: rows(L.expense),
    totalIn: sumOf(L.income),
    totalOut: sumOf(L.expense),
    net: L.net,
    nets: H.map((h) => ({ year: h.year, net: h.net })),
    families: st.families
      ? {
          served: st.served,
          turned: st.turned ?? 0,
          walkOffs: st.walkoffs ?? 0,
        }
      : null,
    stars: [
      st.families ? st.rStart : (s.winter?.repStart ?? T.season.R.start),
      s.rep.R,
    ],
    buzzPeak: st.families ? st.buzzPeak : null,
    waste,
    cards: rep
      ? reportCards(s).flatMap((c) => ("variety" in c && c.variety ? [c] : []))
      : [],
    giant: p
      ? {
          name: p.name,
          W: p.result?.W ?? null,
          pct: p.result?.pct ?? null,
          place: p.result?.place ?? null,
          pretty: p.result?.pretty ?? null,
          exhibition: !!p.result?.exhibition,
          split: p.split,
          creaks: p.creaks?.length ?? 0,
          rituals: giant.ritualsKept(s, p),
          chart: hist.at(-1)?.measures || [],
          last: hist.at(-2)?.measures || [],
          lastName: hist.at(-2)?.name || null,
        }
      : null,
    loan: s.loan.owed > 0 ? s.loan.owed : 0,
  };
}
