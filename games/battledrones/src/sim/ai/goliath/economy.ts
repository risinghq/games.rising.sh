// Income and the Goliath fund: when a Goliath or a Gantry is wanted.
import { TICK_RATE } from "../../balance";
import { knownBuildings } from "../../fog";
import { goliathCost, goliathsOf } from "../../goliath";
import { bannedBy } from "../../rules";
import { type Faction, type World } from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import { fieldClusters } from "./fields";
import { memo, type Memo, type P } from "./memory";
import { GOLIATH_AI } from "./tuning";

/** Our scrap income so far (harvest, salvage, Uplinks and crates: what a player sees in their own stats). */
function incomeTally(w: World, faction: Faction): number {
  const st = w.factions[faction].stats;
  const o = w.objectives.stats[faction];
  return (
    st.scrapHarvested +
    st.scrapSalvaged +
    (o ? o.uplinkScrap + o.crateScrap : 0)
  );
}

/** Scrap a minute over the last minute (from the samples goliathFund keeps). */
export function incomeRate(m: Memo): number {
  const first = m.income[0];
  const last = m.income[m.income.length - 1];
  if (!first || !last || last.tick <= first.tick) return 0;
  return (
    ((last.total - first.total) / (last.tick - first.tick)) * TICK_RATE * 60
  );
}

export interface FundContext {
  /** A Gantry stands (or is going up). */
  gantry: boolean;
  armyValue: number;
  threatened: boolean;
}

/**
 * One pass of the Goliath savings (call once per decision pass, before
 * production): a GOLIATH_AI.save share of the income since the last pass
 * goes into the fund while a Goliath is wanted (a Gantry, room for one more,
 * an army, no attack on the base). Returns the scrap to hold back from the
 * army this pass (never more than the bank).
 */
export function goliathFund(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: FundContext,
): number {
  const m = memo(s);
  const total = incomeTally(w, faction);
  const gained = m.tally === null ? 0 : Math.max(0, total - m.tally);
  m.tally = total;
  m.income.push({ tick: w.tick, total });
  while (m.income.length > 2 && w.tick - m.income[0]!.tick > 60 * TICK_RATE)
    m.income.shift();
  const f = w.factions[faction];
  // nothing to save for (no Gantry, or room for no more), or the army comes first (the base
  // under attack, or too little army): nothing held back
  if (
    !ctx.gantry ||
    !roomForGoliath(w, faction, s) ||
    ctx.threatened ||
    ctx.armyValue < GOLIATH_AI.armyFloor
  ) {
    m.fund = Math.min(m.fund, f.scrap);
    return 0;
  }
  m.fund = Math.min(
    goliathCost(w, faction),
    m.fund + gained * GOLIATH_AI.save[s.strategy.name],
    f.scrap,
  );
  return m.fund;
}

/** Room for another Goliath (alive and on the cradle under GOLIATH_AI.max)? */
function roomForGoliath(w: World, faction: Faction, s: AiState): boolean {
  let n = goliathsOf(w, faction).length;
  for (const b of w.buildings.values())
    if (b.faction === faction)
      for (const q of b.queue) if (q.kind === "goliath") n++;
  return (
    n < (w.rules?.islands ? GOLIATH_AI.islandMax : GOLIATH_AI.max[s.difficulty])
  );
}

/**
 * Should the Gantry start a Goliath now? Room for one more, a pause since the
 * last, an army, no attack on the base, and the scrap (`spendable`, the
 * fund included) for its escalating price.
 */
export function wantGoliath(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: FundContext & { spendable: number },
): boolean {
  const m = memo(s);
  if (w.survival || ctx.threatened || ctx.armyValue < GOLIATH_AI.armyFloor)
    return false;
  if (
    !roomForGoliath(w, faction, s) ||
    w.tick - m.lastOrder < GOLIATH_AI.again * TICK_RATE
  )
    return false;
  // (another while one walks: only on an income that pays for it, not out of the last of the bank)
  if (
    goliathsOf(w, faction).length > 0 &&
    incomeRate(m) < GOLIATH_AI.gantryIncome
  )
    return false;
  return ctx.spendable >= goliathCost(w, faction);
}

/** A Goliath was queued: the fund is spent. */
export function noteGoliathOrdered(w: World, s: AiState): void {
  const m = memo(s);
  m.fund = 0;
  m.lastOrder = w.tick;
}

/**
 * Is it time for a Gantry? Not on Easy, in Last Stand or an Op, nor under
 * rules that ban the Goliath; one per side; from the personality's hour
 * (sooner once the enemy has one); with the income (or the bank) and an
 * army to show for it; never with the base under attack. The prerequisites
 * it lacks are the commander's to build first.
 */
export function wantGantry(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: { armyValue: number; threatened: boolean; home: P; enemyHome: P },
): boolean {
  if (w.survival || w.ops) return false;
  if (bannedBy(w, "gantry", faction) || bannedBy(w, "goliath", faction))
    return false;
  const f = w.factions[faction];
  const m = memo(s);
  // one standing, or going up: nothing to do (one lost: not again at once, and not a third time)
  if (
    [...w.buildings.values()].some(
      (b) => b.faction === faction && b.kind === "gantry",
    )
  ) {
    m.gantryUp = true;
    return false;
  }
  if (m.gantryUp) {
    m.gantryUp = false;
    m.gantriesLost++;
    m.gantryFail = w.tick;
  }
  if (f.pending?.kind === "gantry" || m.gantriesLost >= GOLIATH_AI.gantries)
    return false;
  if (w.tick - m.gantryFail < GOLIATH_AI.gantryRetry * TICK_RATE) return false;
  let from =
    GOLIATH_AI.gantryFrom[s.strategy.name] *
    GOLIATH_AI.gantryPace[s.difficulty];
  if (!Number.isFinite(from)) return false;
  if (knownBuildings(w, faction).some((kb) => kb.kind === "gantry"))
    from *= GOLIATH_AI.answerGantry;
  if (w.tick < from * TICK_RATE) return false;
  if (
    ctx.threatened ||
    ctx.armyValue < GOLIATH_AI.armyFloor ||
    !roomForGoliath(w, faction, s)
  )
    return false;
  // a mobile base pays only with fields left to work: not on a map already mined out
  // (the island maps' relays are what a Goliath goes for there)
  if (
    !w.rules?.islands &&
    fieldsOurSide(w, faction, m, ctx.home, ctx.enemyHome) <
      GOLIATH_AI.gantryFields
  )
    return false;
  return (
    incomeRate(m) >= GOLIATH_AI.gantryIncome || f.scrap >= GOLIATH_AI.gantryBank
  );
}

/** Scrap left (crystal at its worth) in the fields nearer our home than theirs. */
function fieldsOurSide(
  w: World,
  faction: Faction,
  m: Memo,
  home: P,
  enemyHome: P,
): number {
  let v = 0;
  for (const cl of fieldClusters(w, faction, m))
    if (
      dist(cl.c.x, cl.c.y, home.x, home.y) <=
      dist(cl.c.x, cl.c.y, enemyHome.x, enemyHome.y)
    )
      v += cl.value;
  return v;
}

/** A building found no room (no HQ: every ring is full): the base Goliath may move on (planGoliaths). */
export function noteNoRoom(w: World, s: AiState): void {
  memo(s).noRoom = w.tick;
}

/** The Gantry found no room: don't start another for a while. */
export function noteGantryFailed(w: World, s: AiState): void {
  memo(s).gantryFail = w.tick;
}
