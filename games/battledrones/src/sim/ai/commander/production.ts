import { BUILDINGS, TICK_RATE, UNITS } from "../../balance";
import { unitBlocker } from "../../economy";
import { knownBuildings } from "../../fog";
import { repairUrgency, unitCost } from "../../goliath";
import { bannedBy } from "../../rules";
import type {
  BuildingKind,
  Command,
  Faction,
  UnitKind,
  World,
} from "../../types";
import { AIRLIFT, airliftSquadsWanted, airliftWantsCondor } from "../airlift";
import { AIRBORNE_INFANTRY, flysGivenCondor, wantCondor } from "../condor";
import {
  GOLIATH_AI,
  goliathBarracks,
  goliathFund,
  liftCondors,
  liftWantsCondors,
  noteGoliathOrdered,
  wantGoliath,
} from "../goliath";
import { AA_COVER, aaWeight } from "../intel";
import { isWoundedVeteran } from "../veterans";
import { COMBAT_KINDS, INFANTRY_KINDS, fabCount, rand, value } from "./common";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** Spends scrap on units: the Gantry's Goliath, then Bays, Fab Plants and Airpads, mixed to what we have seen. */
export function planProduction(
  w: World,
  faction: Faction,
  s: AiState,
  sit: Situation,
  wanted: BuildingKind | null,
): Command[] {
  const {
    f,
    mine,
    myBuildings,
    army,
    airlifts,
    armyValue,
    infantryWar,
    count,
    queued,
    have,
    has,
    goliaths,
    hq,
    threatened,
  } = sit;
  const cmds: Command[] = [];
  // reserve scrap while an important building is still wanted
  const reserve =
    f.pending || wanted === null
      ? 0
      : wanted === "turret" || wanted === "radar"
        ? 0
        : Math.min(400, BUILDINGS[wanted].cost);
  // the Goliath savings: a share of income set aside while the Gantry waits for one (ai/goliath.ts)
  const gantry = myBuildings.find((b) => b.kind === "gantry") ?? null;
  const fundCtx = {
    gantry: !!gantry || f.pending?.kind === "gantry",
    armyValue,
    threatened,
  };
  const fund = goliathFund(w, faction, s, fundCtx);
  let spendable = f.scrap - reserve - fund;
  const liftHeld = liftCondors(w, faction, s);
  /** Queue `kind` at a producer (a building, or an anchored Goliath for squads) if we can pay its price now. */
  const produce = (b: { id: number }, kind: UnitKind | null) => {
    if (
      !kind ||
      unitBlocker(w, faction, kind) ||
      spendable < unitCost(w, faction, kind)
    )
      return;
    spendable -= unitCost(w, faction, kind);
    cmds.push({ type: "produce", faction, buildingId: b.id, unit: kind });
  };
  // --- the Gantry: a Goliath once the fund (and the bank) covers its escalating price
  if (
    gantry &&
    gantry.queue.length === 0 &&
    wantGoliath(w, faction, s, { ...fundCtx, spendable: f.scrap - reserve })
  ) {
    cmds.push({
      type: "produce",
      faction,
      buildingId: gantry.id,
      unit: "goliath",
    });
    spendable = f.scrap - reserve - unitCost(w, faction, "goliath");
    noteGoliathOrdered(w, s);
  }
  const tech = has("tech-lab");
  const enemyDefenses = knownBuildings(w, faction).filter(
    (kb) => kb.kind === "turret" || kb.kind === "sam-site",
  ).length;
  // anti-air on hand, in Flak Crawlers (intel.ts aaWeight: a Lancer 0.6, a Rocket Squad 1); rifle
  // squads (0.2 each) don't count — a few of them out with the army leave the harvesters bare
  const ownAA = COMBAT_KINDS.reduce(
    (a, k) =>
      a + (aaWeight(UNITS[k]) >= AA_COVER ? have(k) * aaWeight(UNITS[k]) : 0),
    0,
  );
  // a ground army that is mostly robot infantry: splash and rapid fire answer it, not big guns
  const infantryHeavy =
    s.seenInfantry >= 3 && s.seenInfantry >= 0.4 * s.seenGround;

  // floating scrap? keep queues two deep
  const depth = f.scrap > 700 ? 2 : 1;
  // --- Assembly Bay: robot infantry, mixed to what we've seen -------------
  // Rockets for armour (and Ironclad's Mastodon escorts), Snipers for enemy squads
  // (never on Easy), and the personality's share of Troopers. Under Infantry
  // War the Bays field the whole army: Rockets for the defences, more Snipers.
  // Island relays (ai/airlift/): squads are what holds them, so the Bays
  // come first, keep a bigger share, and make what the airlift is waiting for.
  // (Airborne: the free Condor needs squads to fly, whatever the personality)
  const infantryShare = infantryWar
    ? 1
    : Math.max(
        s.strategy.infantry ?? 0,
        flysGivenCondor(w, faction, s) ? AIRBORNE_INFANTRY : 0,
        airlifts ? AIRLIFT.infantry : 0,
      );
  const infantryValue = INFANTRY_KINDS.reduce(
    (v, k) => v + have(k) * UNITS[k].cost,
    0,
  );
  // (the whole force, island garrisons included: the share is of everything we field)
  const forceValue = airlifts
    ? value(mine.filter((u) => COMBAT_KINDS.includes(u.kind)))
    : armyValue;
  /** Robot infantry for the Bays' queues: everything (`liftOnly` false), or only the squads the airlift is waiting for. */
  const runBays = (liftOnly = false) => {
    let liftWants = airlifts
      ? airliftSquadsWanted(s) -
        INFANTRY_KINDS.reduce((n, k) => n + queued(k), 0)
      : 0;
    for (const bay of myBuildings.filter((b) => b.kind === "assembly-bay")) {
      if (bay.queue.length >= depth || (liftOnly && liftWants <= 0)) continue;
      const r = rand(s);
      const wantRockets = Math.max(
        Math.round(have("mastodon") * (s.strategy.escorts ?? 0)),
        Math.round(s.seenHeavy * 0.8),
        infantryWar ? Math.min(6, enemyDefenses) : 0,
      );
      const wantSnipers =
        s.difficulty === "easy" || !tech
          ? 0
          : Math.min(infantryWar ? 5 : 3, Math.floor(s.seenInfantry / 3));
      let kind: UnitKind;
      if (have("rocket-squad") < wantRockets) kind = "rocket-squad";
      else if (have("sniper") < wantSnipers) kind = "sniper";
      else if (
        liftWants > 0 ||
        (!liftOnly && infantryValue < infantryShare * Math.max(500, forceValue))
      )
        // (island garrisons face the enemy's drones alone: Rocket Squads once they fly)
        kind =
          ownAA < Math.ceil(s.seenAir * 0.6) ||
          r < 0.2 ||
          (airlifts && s.seenAir >= 2 && r < 0.5)
            ? "rocket-squad"
            : "trooper";
      else continue;
      liftWants--;
      produce(bay, kind);
    }
    // anchored Goliaths train the squads that stand by them (ai/goliath.ts)
    if (!liftOnly)
      for (const t of goliathBarracks(w, faction, s, () => rand(s), !!hq))
        produce(t, t.kind);
  };
  // (island relays: tanks only reach the islands' war over the bridges, at the enemy's base —
  // a capped share of the force, the rest goes to squads, Condors and the air that holds islands)
  const vehicleCap = airlifts
    ? AIRLIFT.vehicles * Math.max(1000, forceValue)
    : Infinity;
  const vehicleValue = airlifts
    ? (
        ["stinger", "flak-crawler", "mortar", "mastodon", "lancer"] as const
      ).reduce((v, k) => v + have(k) * UNITS[k].cost, 0)
    : 0;
  const runFabs = () => {
    for (const fab of myBuildings.filter((b) => b.kind === "fab-plant")) {
      if (fab.queue.length >= depth) continue;
      let kind: UnitKind = "stinger";
      const r = rand(s);
      if (vehicleValue >= vehicleCap && ownAA >= Math.ceil(s.seenAir * 0.6))
        continue;
      if (s.strategy.airOnly) {
        // home guard only: a few stingers vs raiders, flak when the skies fill
        if (ownAA < Math.ceil(s.seenAir * 0.5)) kind = "flak-crawler";
        else if (have("stinger") >= 3) continue;
      } else if (ownAA < Math.ceil(s.seenAir * 0.6))
        kind = tech && r < 0.35 ? "lancer" : "flak-crawler";
      else if (
        tech &&
        have("mortar") < Math.min(3, 1 + enemyDefenses) &&
        (enemyDefenses > 0 || r < 0.2)
      )
        kind = "mortar";
      else if (infantryHeavy && r < 0.65)
        // (a couple of Mortars for the splash; Stingers do the rest — Mortars die fast in a brawl)
        kind =
          tech &&
          have("mortar") < Math.min(3, 1 + Math.floor(s.seenInfantry / 4))
            ? "mortar"
            : "stinger";
      else if (tech && s.seenHeavy >= 2 && r < 0.6) kind = "lancer"; // lasers burn through armour
      else if (tech && (s.strategy.heavy ? r < 0.45 : r < 0.25))
        kind = "mastodon";
      else if (tech && r < (s.strategy.heavy ? 0.8 : 0.5)) kind = "lancer";
      produce(fab, kind);
    }
  };
  const runPads = () => {
    for (const pad of myBuildings.filter((b) => b.kind === "airpad")) {
      if (pad.queue.length >= depth) continue;
      // Air War mutator (no Fab Plants): play the air-only plan, and bring bombers for the defences
      const airWar = bannedBy(w, "fab-plant", faction) !== null; // (or an op's "air only")
      const airOnly = s.strategy.airOnly || airWar;
      // (island relays: the air war over the islands decides who holds them)
      const wantRaptors = Math.min(
        airWar ? 5 : airOnly ? 7 : airlifts ? AIRLIFT.raptors : 4,
        Math.ceil(s.seenAir * 0.6),
      );
      const armySize = army.length;
      // (Condors on, or held for, a Goliath's lift aren't the drop plan's or the airlift's)
      const condors = have("condor") - liftHeld.size;
      // Menders for our Goliaths (only Menders repair them): one with any, three for each hurt one
      const goliathMenders = Math.min(
        GOLIATH_AI.menders,
        Math.max(
          goliaths.length > 0 ? 1 : 0,
          goliaths.filter(
            (g) => repairUrgency(g) > 0 || g.hp < UNITS.goliath.hp * 0.85,
          ).length * 3,
        ),
      );
      let kind: UnitKind;
      if (have("scout") < 1 && w.tick - s.lastScoutTick > 60 * TICK_RATE) {
        kind = "scout";
        s.lastScoutTick = w.tick;
      } else if (
        have("raptor") < wantRaptors &&
        !unitBlocker(w, faction, "raptor")
      )
        kind = "raptor"; // (Infantry War: no fighters)
      else if (
        liftWantsCondors(w, faction, s) > queued("condor") ||
        (airlifts
          ? airliftWantsCondor(w, faction, s, condors)
          : wantCondor(
              w,
              faction,
              s,
              condors,
              count("trooper") + count("rocket-squad"),
            ))
      )
        kind = "condor";
      else if (
        have("mender") <
          Math.min(3, Math.floor(armySize / 6)) + goliathMenders ||
        (have("mender") < 1 && army.some(isWoundedVeteran))
      )
        kind = "mender";
      else if (
        tech &&
        (airOnly
          ? rand(s) < (airWar && enemyDefenses > 0 ? 0.55 : 0.4)
          : rand(s) < 0.25 + s.seenHeavy * 0.08)
      )
        kind = "hornet";
      else if (
        s.strategy.heavy &&
        !airlifts &&
        s.seenHeavy < 2 &&
        fabCount(myBuildings) > 0 &&
        rand(s) < 0.5
      )
        continue; // save for tanks (not with islands to clear)
      else kind = "wasp";
      produce(pad, kind);
    }
  };

  // (island relays: the squads the airlift is waiting for are bought first)
  if (airlifts) runBays(true);
  runFabs();
  runPads();
  runBays();
  return cmds;
}

/** Wants more production when scrap piles up behind full queues, SAM sites when the skies fill, turrets against robot infantry. */
export function adaptDemand(
  s: AiState,
  sit: Situation,
  wanted: BuildingKind | null,
): void {
  const { f, myBuildings, infantryWar } = sit;
  // (Infantry War: the Bays are the factories; the Airpad only makes Condors, Scouts and Menders)
  const producers = myBuildings.filter((b) =>
    infantryWar
      ? b.kind === "assembly-bay"
      : b.kind === "fab-plant" || b.kind === "airpad",
  );
  if (
    f.scrap > 1000 &&
    !f.pending &&
    wanted === null &&
    s.extraProduction < 3 &&
    producers.length > 0 &&
    producers.every((b) => b.queue.length > 0)
  )
    s.extraProduction++;

  // --- anti-air response: SAM sites when the skies fill up ---------------
  if (s.seenAir >= 4 && s.extraSams < 1) s.extraSams = 1;
  if (s.seenAir >= 8 && s.extraSams < 2) s.extraSams = 2;
  // --- …and turrets when robot infantry pours in --------------------------
  if (s.seenInfantry >= 5 && s.extraTurrets < 1) s.extraTurrets = 1;
  if (s.seenInfantry >= 9 && s.extraTurrets < 2) s.extraTurrets = 2;
}
