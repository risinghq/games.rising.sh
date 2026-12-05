// Money, the ledger, bills and Gran's loan.
import { T } from "../tuning.js";
import { round2, sum } from "../util.js";
import { LINES } from "../story.js";
import type { State, Ctx } from "../types.js";
import type { LedgerYear } from "../state.js";
import { EC } from "./ctx.js";
import { canAfford } from "./owned.js";

// ------------------------------------------------------------ money and the ledger
export function money(s: State, ctx: Ctx, amount: number, cat: string) {
  const delta = round2(amount);
  if (!delta || !Number.isFinite(delta)) return 0;
  const L = s.ledger.year;
  s.cash = round2(s.cash + delta);
  if (delta > 0) L.income[cat] = round2((L.income[cat] || 0) + delta);
  else L.expense[cat] = round2((L.expense[cat] || 0) - delta);
  ctx.emit({ type: "cash", delta, cat });
  // Gran's loan is repaid automatically from 20% of season revenue.
  if (delta > 0 && s.loan.owed > 0 && EC.revenueCats.includes(cat)) {
    const pay = round2(Math.min(s.loan.owed, delta * EC.loan.repay));
    s.loan.owed = round2(s.loan.owed - pay);
    s.loan.repaidPct = s.loan.total
      ? round2(1 - s.loan.owed / s.loan.total)
      : 1;
    s.cash = round2(s.cash - pay);
    L.expense.loan = round2((L.expense.loan || 0) + pay);
  }
  return delta;
}
// Spend if affordable; false otherwise (running costs like kelp stop when the tin is empty).
export const spend = (s: State, ctx: Ctx, n: number, cat: string) =>
  canAfford(s, n) ? (money(s, ctx, -n, cat), true) : false;
export const ledgerNet = (L: LedgerYear) =>
  round2(sum(Object.values(L.income)) - sum(Object.values(L.expense)));

export function rollLedger(s: State) {
  const L = s.ledger.year;
  s.ledger.history.push({
    year: L.y,
    income: L.income,
    expense: L.expense,
    net: ledgerNet(L),
    cashStart: L.cashStart,
    cashEnd: s.cash,
  });
  s.ledger.year = { y: L.y + 1, cashStart: s.cash, income: {}, expense: {} };
}

// The farm's bills (property tax, the truck, Biscuit's kibble), paid when the year closes: a flat amount plus a little per
// tilled row. Doing nothing is never free, so an idle farm drifts into Gran's cookie tin instead of banking prize money.
export const billsFor = (s: State) =>
  EC.bills.base +
  EC.bills.perRow * (s.patch?.rows?.filter((r) => r.open).length ?? 0);
export function payBills(s: State, ctx: Ctx) {
  const n = billsFor(s);
  if (!(n > 0)) return;
  money(s, ctx, -n, "bills");
  ctx.emit({
    type: "toast",
    text: LINES.gran.bills?.replace("{amt}", `$${n}`) || `Farm bills: $${n}.`,
    cls: "",
    icon: "coin",
  });
}

// Gran's cookie tin (no game over, ever). If the bills overdrew the tin she covers that too, so winter opens with $500.
export function maybeLoan(s: State, ctx: Ctx) {
  if (s.cash >= EC.loan.below) return;
  lend(s, ctx, round2(EC.loan.amount + Math.max(0, -s.cash)), LINES.gran.loan);
}
// Mid-season the tin opens whenever you're broke at dawn, so no summer is spent unable to buy kelp, water or seed. A warning
// comes first, while there's still time to rein in. Repaid like any loan, from 20% of the season's sales.
export function midSeason(s: State, ctx: Ctx) {
  const Lo = EC.loan,
    l = s.loan,
    now = s.clock.year * 400 + s.clock.day;
  if (s.cash >= Lo.warn * 1.5) l.warned = false;
  if (s.cash < Lo.broke && now - (l.lentOn ?? -1e9) >= Lo.midGap) {
    lend(s, ctx, Lo.midAmount, LINES.gran.loanMid);
    l.lentOn = now;
    l.warned = false;
  } else if (s.cash < Lo.warn && !l.warned) {
    l.warned = true;
    ctx.alert("tinLow", {
      text: LINES.gran.tinLow.replace("{amt}", `$${Math.floor(s.cash)}`),
      cls: "warn",
    });
  }
}
function lend(s: State, ctx: Ctx, amount: number, lines: string | string[]) {
  money(s, ctx, amount, "loan");
  s.loan.owed = round2(s.loan.owed + amount);
  s.loan.total = round2(s.loan.total + amount);
  s.loan.repaidPct = round2(1 - s.loan.owed / s.loan.total);
  ctx.say("gran", lines);
  ctx.story("loan", T.story.loanCrierScore);
}
