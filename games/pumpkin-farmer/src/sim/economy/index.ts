// Cash, the ledger, Gran's loan, the shop catalogue and hires (design §9).
//
// ctx.money(delta, cat) is the only way cash changes, so the ledger always explains the balance:
//   invariant (tested): sum(ledger.year.income) - sum(ledger.year.expense) === cash - ledger.year.cashStart
// The ledger year rolls when winter starts, so winter shopping counts against the year it is for.
//
// s.cash; s.loan = { owed, total, repaidPct, lentOn? (year * 400 + day of the last mid-season loan), warned? }; s.ledger = { year: { y, cashStart, income: {}, expense: {} }, history: [] }
// s.owned = { [item]: true | count | yearCoveredFor | { y, d } }; s.hires = { [who]: yearCoveredFor }
// Out-events: { type: 'cash', delta, cat }, { type: 'bought', item }, { type: 'hired', who, on }.
export {
  CATALOGUE,
  isItem,
  BRAMBLE_ROW,
  goatCut,
  priceOf,
} from "./catalogue.js";
export type { CatalogueItem } from "./catalogue.js";
export {
  forYear,
  has,
  count,
  hired,
  canAfford,
  blocker,
  shopFor,
} from "./owned.js";
export { money, spend, ledgerNet, billsFor } from "./ledger.js";
export { SHOP_ORDER, springCosts } from "./shopping.js";
export type { ShopPlan } from "./shopping.js";
import type { SimModule, State, Action } from "../types.js";
import type { ItemId } from "../state.js";
import { CATALOGUE, isHire, isItem, isShop, priceOf } from "./catalogue.js";
import { EC } from "./ctx.js";
import { maybeLoan, midSeason, money, payBills, rollLedger } from "./ledger.js";
import { blocker, count, forYear, has, hired, ownedBy } from "./owned.js";
import { SHOP_ORDER, springCosts } from "./shopping.js";

const fail = (reason: string) => ({ ok: false, reason });
export default {
  id: "economy",
  init(s: State) {
    s.cash = EC.startCash;
    s.loan = { owed: 0, total: 0, repaidPct: 1, warned: false };
    s.ledger = {
      year: { y: 1, cashStart: s.cash, income: {}, expense: {} },
      history: [],
    };
    s.owned = {};
    s.hires = {};
  },
  phase(s, ctx, _from, to) {
    if (to === "winter") {
      payBills(s, ctx);
      rollLedger(s);
      maybeLoan(s, ctx);
    }
  },
  dayStart(s: State, ctx) {
    if (s.clock.phase === "grow" || s.clock.phase === "october")
      midSeason(s, ctx);
  },
  actions: {
    "economy/buy": (s, a, ctx) => {
      const id = a.item;
      if (!id || !isItem(id) || !isShop(id)) return fail("unknown item");
      const it = CATALOGUE[id];
      const why = blocker(s, id);
      if (why) return fail(why);
      money(s, ctx, -priceOf(s, id), "shop");
      const y = forYear(s),
        owned = ownedBy(s),
        was = owned[id];
      if (it.per === "year") owned[id] = y;
      else if (it.per === "once")
        owned[id] = it.max > 1 ? count(s, id) + 1 : true;
      else
        owned[id] = {
          y,
          d: s.clock.day,
          n: (typeof was === "object" ? was.n : 0) + 1,
        }; // consumables: last purchase
      ctx.emit({ type: "bought", item: id });
      ctx.emit({ type: "sound", name: "ching" });
      return { ok: true };
    },
    "economy/hire": (s, a, ctx) => {
      const who = a.who;
      if (!who || !isItem(who) || !isHire(who))
        return fail("nobody by that name");
      const it = CATALOGUE[who];
      const y = forYear(s);
      if (a.on === false) {
        // changed your mind before the season: full refund
        if (!hired(s, who, y) || s.clock.phase !== "winter")
          return fail("not hired for next season");
        delete s.hires[who];
        money(s, ctx, it.price, "hires");
        ctx.emit({ type: "hired", who, on: false });
        return { ok: true };
      }
      const why = blocker(s, who);
      if (why) return fail(why);
      money(s, ctx, -it.price, "hires");
      s.hires[who] = y;
      ctx.emit({ type: "hired", who, on: true });
      return { ok: true };
    },
  },
  bot(s: State, _ctx, policy) {
    if (s.clock.phase !== "winter" || !policy.shop) return;
    const order: ItemId[] = policy.shopList ?? SHOP_ORDER[policy.shop];
    let cash = s.cash,
      rows = 0,
      plot2 = false;
    const acts: Action[] = [];
    for (const id of order) {
      const it = CATALOGUE[id];
      if (it.per === "year" && isShop(id) && has(s, id, forYear(s))) continue;
      const more = id.startsWith("row") ? 1 : 0,
        p2: boolean = plot2 || id === "plot2";
      const reserve =
        (policy.reserve ?? EC.botReserve) +
        springCosts(s, { rows: rows + more, plot2: p2 });
      if (blocker(s, id) || cash - priceOf(s, id) < reserve) continue;
      cash -= priceOf(s, id);
      rows += more;
      plot2 = p2;
      if (isHire(id)) acts.push({ type: "economy/hire", who: id });
      else if (isShop(id)) acts.push({ type: "economy/buy", item: id });
    }
    return acts;
  },
} satisfies SimModule;
