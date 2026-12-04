import { BUILDINGS, OBJECTIVES, UNITS } from "../balance";
import { TICK_RATE } from "../balance";
import { nearestReachableResource, nearestScrapTile, unitBlocker } from "../economy";
import { isVisible, knownBuildings } from "../fog";
import { isOut } from "../combat";
import { QUARTER, isMulti, rivalsOf, turnPoint } from "../sides";
import { isInfantry } from "../infantry";
import { earlyCallBonus, survivalHoldPoint, waveBudget } from "../modes/survival";
import { isWoundedVeteran, veteranRetreats } from "./veterans";
import { planMenders } from "./menders";
import { bannedBy, infantryArmy } from "../rules";
import { planSalvage } from "./salvage";
import { objectiveHolds, planObjectives } from "./objectives";
import { dodgeCalldowns, dodgingUnits, planCalldowns } from "./powers";
import { AIRBORNE_INFANTRY, condorHolds, flysGivenCondor, planCondor, wantCondor } from "./condor";
import { AIRLIFT, airliftActive, airliftHolds, airliftSquadsWanted, airliftWantsCondor, offHomeLand, planAirlift } from "./airlift";
import { AA_COVER, USELESS, aaSources, aaStrengthAt, aaWeight, effectivenessVs, seenEnemies, unitAntiAir } from "./intel";
import {
  GOLIATH_AI,
  enemyGantryBuilds,
  enemyHqGone,
  goliathBarracks,
  goliathFund,
  goliathHarvest,
  goliathHolds,
  huntGoliaths,
  liftCondors,
  liftWantsCondors,
  lostHome,
  noteGantryFailed,
  noteNoRoom,
  noteGoliathOrdered,
  noteHome,
  outpostSpot,
  outpostWanted,
  planGoliaths,
  threatValue,
  wantGantry,
  wantGoliath
} from "./goliath";
import { canWalk, goliathsOf, hasGoliath, isAnchored, repairUrgency, trainableAt, unitCost } from "../goliath";
import type {
  ArmorClass,
  Building,
  BuildingKind,
  Command,
  Domain,
  Faction,
  TargetDomain,
  Unit,
  UnitKind,
  World
} from "../types";
import {
  buildingCenter,
  canGetWithin,
  dist,
  domainOf,
  hqOf,
  isResource,
  moveClassOf,
  regionAt,
  regionLabels,
  sideFrame
} from "../world";
import { depotSite, findPlacementSpot, nextBuilding } from "./build-order";
import { DIFFICULTY, type AiState } from "./strategy";

export * from "./strategy";

const RETREAT_ARMY_VALUE = 350;
/**
 * Share of the assault threshold that must gather at the staging point
 * before a wave launches: big waves, and a lull while the next one gathers
 * (at 0.6 waves trickled out every 500–1,200 scrap, fighting never paused,
 * and the side ahead at 4:00 won 87–90%).
 */
const WAVE_LAUNCH = 0.75;
/** No raids before this: an opener's starting units guard home while both sides settle in. */
const OPENING_GRACE = 45 * TICK_RATE;
/** Enemy army value at the HQ that, if it outguns the home guard, recalls everyone. */
const HOME_ALARM_VALUE = 400;
/** Visible armed enemies this close to our buildings/harvesters are threats. */
const DEFENSE_RADIUS = 11;
const GUARD_RADIUS = 5;
const STAGE_RADIUS = 6;
/** The army (the Condor is transport, not a combat unit: ai/condor.ts flies it). */
const COMBAT_KINDS: UnitKind[] = [
  "stinger", "flak-crawler", "mortar", "mastodon", "lancer", "wasp", "raptor", "hornet", "mender",
  "trooper", "rocket-squad", "sniper"
];

const INFANTRY_KINDS: UnitKind[] = ["trooper", "rocket-squad", "sniper"];

const mirror = (w: World, x: number, y: number) => ({ x: w.width - x, y: w.height - y });

/** A free-for-all's focus holds this long before it is looked at again (s), unless that side is knocked out. */
const FOCUS_SECS = 100;
/** A raid at home this big (scrap value) turns the focus on whoever sent it, for at least this long (s). */
const GRUDGE_VALUE = 400;
const GRUDGE_SECS = 70;

/**
 * Where `rival`'s base is, from ours (`origin`, where our HQ stands or stood):
 * the map is symmetric, so it is our spot turned onto their corner (a duel's:
 * the mirror image).
 */
function homeOf(w: World, faction: Faction, rival: Faction, origin: { x: number; y: number }): { x: number; y: number } {
  return turnPoint((QUARTER[rival] - QUARTER[faction] + 4) & 3, w.width, w.height, origin.x, origin.y);
}

/**
 * A free-for-all's focus: the rival this commander builds its waves, raids
 * and strikes against. A side that raids our base earns a grudge (focus on
 * it at once); otherwise the focus holds for FOCUS_SECS, then goes to the
 * rival that looks easiest: near (its base's distance from ours), and hurt
 * (its HQ's health, when we have seen it), with a seeded shuffle so four
 * commanders don't all pile onto the same one. Knocked-out sides are skipped.
 */
function pickFocus(w: World, faction: Faction, s: AiState, origin: { x: number; y: number }, raiders: Map<Faction, number>): Faction | null {
  const rivals = rivalsOf(w, faction).filter((f) => !isOut(w, f));
  if (rivals.length === 0) return null;
  let grudge: Faction | null = null;
  let worst = GRUDGE_VALUE;
  for (const f of rivals) {
    const v = raiders.get(f) ?? 0;
    if (v >= worst) {
      worst = v;
      grudge = f;
    }
  }
  if (grudge) {
    if (s.focus !== grudge) s.focusUntil = w.tick + GRUDGE_SECS * TICK_RATE;
    s.focus = grudge;
    return grudge;
  }
  if (s.focus && rivals.includes(s.focus) && w.tick < (s.focusUntil ?? 0)) return s.focus;
  let best: Faction | null = null;
  let bestScore = Infinity;
  for (const f of rivals) {
    const home = homeOf(w, faction, f, origin);
    const hq = knownBuildings(w, faction).find((kb) => kb.kind === "hq" && kb.faction === f);
    const live = hq ? w.buildings.get(hq.id) : undefined;
    const health = live && isVisible(w, faction, hq!.tx + 1, hq!.ty + 1) ? live.hp / BUILDINGS.hq.hp : 1;
    const score = dist(origin.x, origin.y, home.x, home.y) * (0.6 + 0.4 * health) + rand(s) * 18;
    if (score < bestScore) {
      bestScore = score;
      best = f;
    }
  }
  s.focus = best;
  s.focusUntil = w.tick + FOCUS_SECS * TICK_RATE;
  return best;
}

const canHitDomain = (targets: TargetDomain, domain: Domain): boolean =>
  targets === "both" || targets === domain;

const value = (units: Unit[]) => units.reduce((v, u) => v + UNITS[u.kind].cost, 0);

function rand(s: AiState): number {
  s.rng = (s.rng * 1103515245 + 12345) & 0x7fffffff;
  return s.rng / 0x7fffffff;
}

/**
 * The enemy commander. Runs a decision pass every couple of seconds and
 * returns ordinary commands — it plays by the same rules (and fog) as the
 * player. Difficulty only changes its reaction speed and income.
 */
export function tickAi(w: World, faction: Faction, s: AiState): Command[] {
  const diff = DIFFICULTY[s.difficulty];
  w.factions[faction].incomeMult = diff.incomeMult;
  // no HQ, no commander — unless a Goliath fights on (a side is beaten only once its HQ and all
  // its Goliaths are gone: GOLIATH.md); Last Stand's waves are the director's alone (not even the dodge reflex)
  const hq = hqOf(w, faction);
  if (!hq && !hasGoliath(w, faction)) return [];
  // calldown reflex: scatter from enemy reticles every tick, not just on decision passes
  const reflex = w.winner ? [] : dodgeCalldowns(w, faction, s);
  if (w.tick - s.lastDecisionTick < diff.interval * TICK_RATE || w.winner) return reflex;
  s.lastDecisionTick = w.tick;

  const cmds: Command[] = reflex;
  const f = w.factions[faction];
  const mine = [...w.units.values()].filter((u) => u.faction === faction);
  const myBuildings = [...w.buildings.values()].filter((b) => b.faction === faction);
  const harvesters = mine.filter((u) => u.kind === "harvester");
  // (island maps: squads holding an island relay, or stranded on one, are the airlift's — ai/airlift.ts —
  // never counted toward a wave they can't walk to)
  const army = mine.filter((u) => COMBAT_KINDS.includes(u.kind) && !offHomeLand(w, faction, u));
  const airlifts = airliftActive(w, faction, s);
  const armyValue = value(army);
  const count = (k: UnitKind) => mine.filter((u) => u.kind === k).length;
  // (Goliaths are their own planner's, never the army's: ai/goliath.ts)
  const goliaths = goliathsOf(w, faction).sort((a, b) => a.id - b.id);
  // (squads training at an anchored Goliath count as queued too)
  const queued = (k: UnitKind) =>
    myBuildings.reduce((n, b) => n + b.queue.filter((q) => q.kind === k).length, 0) +
    goliaths.reduce((n, g) => n + g.goliath!.queue.filter((q) => q.kind === k).length, 0);
  const have = (k: UnitKind) => count(k) + queued(k);
  const has = (k: BuildingKind) => myBuildings.some((b) => b.kind === k);

  const seen = seenEnemies(w, faction); // through fog and Sniper concealment alike
  observeEnemy(s, seen, enemyGantryBuilds(w, faction).length);

  // where our HQ stands, or stood (Nomads: where our Goliath started): the enemy's home is its
  // mirror image, and that stays put (a free-for-all's: the focus rival's corner, homeOf)
  const origin = hq ? buildingCenter(hq) : lostHome(w, faction, s);
  if (hq) noteHome(s, origin);
  const multi = isMulti(w);
  // the base: the HQ, else (lost, or Nomads) our first dug-in Goliath, else where the HQ stood
  const baseGoliath = hq ? undefined : goliaths.find(isAnchored);
  const hqC = baseGoliath ? { x: baseGoliath.x, y: baseGoliath.y } : origin;
  // island maps: the two landmasses meet only at the bridges, and a field on
  // the enemy's side of them is theirs to defend, not ours to mine
  const islandMap = !!w.rules?.islands;
  // --- threats: armed intruders near our buildings, harvesters or Uplinks ---
  const threats = findThreats(w, faction, seen, myBuildings, harvesters);
  // (where our base is, for the raid tally below: the HQ, else a dug-in Goliath, else where the HQ stood)
  const home0 = hq ? origin : goliaths.find(isAnchored) ?? origin;
  // a free-for-all: who we're out to beat this pass (a raid on our base turns us on the raider)
  const focus = multi ? pickFocus(w, faction, s, origin, raidersAt(w, threats, home0)) : null;
  const enemyHome = focus ? homeOf(w, faction, focus, origin) : mirror(w, origin.x, origin.y);
  const ourSide = (tx: number, ty: number) =>
    dist(tx + 0.5, ty + 0.5, hqC.x, hqC.y) <= dist(tx + 0.5, ty + 0.5, enemyHome.x, enemyHome.y);
  const nearestField = nearestScrapTile(w, hqC.x, hqC.y, faction);
  const activeField = nearestField && (!islandMap || ourSide(nearestField.x, nearestField.y)) ? nearestField : null;
  /** Where the economy needs defending: the mined field, shaded toward home. */
  const guardPoint = activeField
    ? {
        x: activeField.x + 0.5 + Math.sign(hqC.x - activeField.x - 0.5) * 1.5,
        y: activeField.y + 0.5 + Math.sign(hqC.y - activeField.y - 0.5) * 1.5
      }
    : hqC;

  threats.sort((a, b) => dist(a.x, a.y, hqC.x, hqC.y) - dist(b.x, b.y, hqC.x, hqC.y));
  // (a Goliath counts for what it can still fire: ai/goliath.ts threatValue)
  const atHome = threats.filter((t) => dist(t.x, t.y, hqC.x, hqC.y) <= DEFENSE_RADIUS);
  const raidValue = atHome.reduce((v, t) => v + t.value, 0);
  const threatened = raidValue >= HOME_ALARM_VALUE;
  const enemyHqKnown = knownBuildings(w, faction).find((b) => b.kind === "hq" && (!focus || b.faction === focus));
  const enemyHqPos = enemyHqKnown ? { x: enemyHqKnown.tx + 1.5, y: enemyHqKnown.ty + 1.5 } : enemyHome;

  // --- construction: place a ready building, or start the next one -------
  // (late in a match, rich and with an army: a Gantry and whatever it needs first, ai/goliath.ts)
  // (with no HQ, lost or Nomads, there's a Gantry only while a Goliath is dug in to build round)
  const gantryWanted = (!!hq || !!baseGoliath) && wantGantry(w, faction, s, { armyValue, threatened, home: origin, enemyHome });
  /** Where a building of `kind` goes: defences by the mining line, radar forward, the Gantry behind the HQ (it is big, and always seen), the rest by the HQ. */
  const anchorFor = (kind: BuildingKind) =>
    kind === "turret" || kind === "sam-site" || (kind === "depot" && !hq)
      ? guardPoint
      : kind === "radar" ? towardEnemy(w, hqC, 4) : kind === "gantry" ? towardEnemy(w, hqC, -5) : hqC;
  // (no HQ: every building goes up in a Goliath's ring, and a full ring is skipped, not started and refunded)
  let roomless = false;
  const fits = (kind: BuildingKind) => {
    const ok = !!findPlacementSpot(w, faction, kind, anchorFor(kind));
    if (!ok) roomless = true;
    return ok;
  };
  const wanted = nextBuilding(w, faction, myBuildings, s, gantryWanted, hq ? undefined : fits);
  if (roomless) noteNoRoom(w, s); // (the base Goliath may move on to build more: ai/goliath.ts)
  if (f.pending?.ready) {
    const kind = f.pending.kind;
    // an outpost goes up in its Goliath's ring (ai/goliath.ts)
    let spot: { tx: number; ty: number } | null = outpostSpot(w, faction, s, kind, enemyHqPos);
    if (!spot && kind === "depot" && hq) {
      const site = depotSite(w, faction, hqC);
      spot = site ? site.spot : findPlacementSpot(w, faction, kind, guardPoint);
    } else if (!spot) spot = findPlacementSpot(w, faction, kind, anchorFor(kind));
    if (spot) cmds.push({ type: "placeBuilding", faction, tx: spot.tx, ty: spot.ty });
    else {
      cmds.push({ type: "cancelBuilding", faction }); // nowhere to put it
      if (kind === "gantry") noteGantryFailed(w, s);
      if (!hq) noteNoRoom(w, s);
    }
  } else if (!f.pending) {
    // an outpost for a dug-in Goliath first (cheap, and few), else the base's next building
    const outpost = outpostWanted(w, faction, s, f.scrap);
    if (outpost) cmds.push({ type: "startBuilding", faction, building: outpost });
    else if (wanted && f.scrap >= BUILDINGS[wanted].cost) {
      // (a Gantry only with room for it: else it would go up only to be refunded)
      if (wanted === "gantry" && hq && !fits("gantry")) noteGantryFailed(w, s);
      else cmds.push({ type: "startBuilding", faction, building: wanted });
    }
  }

  // --- economy: keep the harvester count mining ---------------------------
  const depots = myBuildings.filter((b) => b.kind === "depot").length;
  // (island maps: only fields on our side of the bridges; none left, no more harvesters —
  // and no search: a search for a field that isn't there floods the whole landmass)
  const fieldsLeft = !islandMap || ownFieldLeft(w, hqC, ourSide);
  const fieldFrom = (x: number, y: number) =>
    !islandMap ? nearestReachableResource(w, x, y, faction) : fieldsLeft ? nearestReachableResource(w, x, y, faction, ourSide) : null;
  // the fields our dug-in Goliaths work (ai/goliath.ts): harvesters sent out, and more built for them
  const goliathFields = goliathHarvest(w, faction, s, harvesters, () => {
    const at = fieldFrom(hqC.x, hqC.y);
    return at ? { x: at.x + 0.5, y: at.y + 0.5 } : null;
  });
  cmds.push(...goliathFields.cmds);
  const wantHarvesters = Math.max(1, s.strategy.harvesters + diff.extraHarvesters + depots + goliathFields.extra);
  // (Nomads: no HQ ever — the dug-in Goliath builds them, goliath.ts trainableAt)
  const yard = hq ? { id: hq.id, queue: hq.queue } : baseGoliath && trainableAt(w, "harvester") ? { id: baseGoliath.id, queue: baseGoliath.goliath!.queue } : null;
  if (yard && fieldsLeft && harvesters.length < wantHarvesters && yard.queue.length === 0 && f.scrap >= UNITS.harvester.cost)
    cmds.push({ type: "produce", faction, buildingId: yard.id, unit: "harvester" });
  for (const h of harvesters) {
    if (goliathFields.keep.has(h.id)) continue; // (working a Goliath's field)
    const o = h.order;
    // (a dry field sends a harvester to the nearest one it can reach: never across the bridges)
    const astray = islandMap && o.type === "harvest" && !ourSide(o.fieldX, o.fieldY);
    if (h.order.type !== "idle" && !astray) continue;
    const field = fieldFrom(h.x, h.y);
    if (field) cmds.push({ type: "harvest", faction, unitIds: [h.id], x: field.x + 0.5, y: field.y + 0.5 });
    else if (astray) {
      const [dx, dy] = sideFrame(w, faction).vec(0, 3); // (just behind the HQ, in the side's frame)
      cmds.push({ type: "move", faction, unitIds: [h.id], x: hqC.x + dx, y: hqC.y + dy });
    }
  }

  // --- production: adaptive counters to the enemy composition -------------
  // reserve scrap while an important building is still wanted
  const reserve =
    f.pending || wanted === null ? 0 : wanted === "turret" || wanted === "radar" ? 0 : Math.min(400, BUILDINGS[wanted].cost);
  // the Goliath savings: a share of income set aside while the Gantry waits for one (ai/goliath.ts)
  const gantry = myBuildings.find((b) => b.kind === "gantry") ?? null;
  const fundCtx = { gantry: !!gantry || f.pending?.kind === "gantry", armyValue, threatened };
  const fund = goliathFund(w, faction, s, fundCtx);
  let spendable = f.scrap - reserve - fund;
  const liftHeld = liftCondors(w, faction, s);
  /** Queue `kind` at a producer (a building, or an anchored Goliath for squads) if we can pay its price now. */
  const produce = (b: { id: number }, kind: UnitKind | null) => {
    if (!kind || unitBlocker(w, faction, kind) || spendable < unitCost(w, faction, kind)) return;
    spendable -= unitCost(w, faction, kind);
    cmds.push({ type: "produce", faction, buildingId: b.id, unit: kind });
  };
  // --- the Gantry: a Goliath once the fund (and the bank) covers its escalating price
  if (gantry && gantry.queue.length === 0 && wantGoliath(w, faction, s, { ...fundCtx, spendable: f.scrap - reserve })) {
    cmds.push({ type: "produce", faction, buildingId: gantry.id, unit: "goliath" });
    spendable = f.scrap - reserve - unitCost(w, faction, "goliath");
    noteGoliathOrdered(w, s);
  }
  const tech = has("tech-lab");
  const enemyDefenses = knownBuildings(w, faction).filter(
    (kb) => kb.kind === "turret" || kb.kind === "sam-site"
  ).length;
  // anti-air on hand, in Flak Crawlers (intel.ts aaWeight: a Lancer 0.6, a Rocket Squad 1); rifle
  // squads (0.2 each) don't count — a few of them out with the army leave the harvesters bare
  const ownAA = COMBAT_KINDS.reduce((a, k) => a + (aaWeight(UNITS[k]) >= AA_COVER ? have(k) * aaWeight(UNITS[k]) : 0), 0);
  // a ground army that is mostly robot infantry: splash and rapid fire answer it, not big guns
  const infantryHeavy = s.seenInfantry >= 3 && s.seenInfantry >= 0.4 * s.seenGround;

  // floating scrap? keep queues two deep
  const depth = f.scrap > 700 ? 2 : 1;
  // --- Assembly Bay: robot infantry, mixed to what we've seen -------------
  // Rockets for armour (and Ironclad's Mastodon escorts), Snipers for enemy squads
  // (never on Easy), and the personality's share of Troopers. Under Infantry
  // War the Bays field the whole army: Rockets for the defences, more Snipers.
  // Island relays (ai/airlift.ts): squads are what holds them, so the Bays
  // come first, keep a bigger share, and make what the airlift is waiting for.
  const infantryWar = infantryArmy(w, faction);
  // (Airborne: the free Condor needs squads to fly, whatever the personality)
  const infantryShare = infantryWar
    ? 1
    : Math.max(
        s.strategy.infantry ?? 0,
        flysGivenCondor(w, faction, s) ? AIRBORNE_INFANTRY : 0,
        airlifts ? AIRLIFT.infantry : 0
      );
  const infantryValue = INFANTRY_KINDS.reduce((v, k) => v + have(k) * UNITS[k].cost, 0);
  // (the whole force, island garrisons included: the share is of everything we field)
  const forceValue = airlifts ? value(mine.filter((u) => COMBAT_KINDS.includes(u.kind))) : armyValue;
  /** Robot infantry for the Bays' queues: everything (`liftOnly` false), or only the squads the airlift is waiting for. */
  const runBays = (liftOnly = false) => {
    let liftWants = airlifts ? airliftSquadsWanted(s) - INFANTRY_KINDS.reduce((n, k) => n + queued(k), 0) : 0;
    for (const bay of myBuildings.filter((b) => b.kind === "assembly-bay")) {
      if (bay.queue.length >= depth || (liftOnly && liftWants <= 0)) continue;
      const r = rand(s);
      const wantRockets = Math.max(
        Math.round(have("mastodon") * (s.strategy.escorts ?? 0)),
        Math.round(s.seenHeavy * 0.8),
        infantryWar ? Math.min(6, enemyDefenses) : 0
      );
      const wantSnipers =
        s.difficulty === "easy" || !tech ? 0 : Math.min(infantryWar ? 5 : 3, Math.floor(s.seenInfantry / 3));
      let kind: UnitKind;
      if (have("rocket-squad") < wantRockets) kind = "rocket-squad";
      else if (have("sniper") < wantSnipers) kind = "sniper";
      else if (liftWants > 0 || (!liftOnly && infantryValue < infantryShare * Math.max(500, forceValue)))
        // (island garrisons face the enemy's drones alone: Rocket Squads once they fly)
        kind = ownAA < Math.ceil(s.seenAir * 0.6) || r < 0.2 || (airlifts && s.seenAir >= 2 && r < 0.5) ? "rocket-squad" : "trooper";
      else continue;
      liftWants--;
      produce(bay, kind);
    }
    // anchored Goliaths train the squads that stand by them (ai/goliath.ts)
    if (!liftOnly) for (const t of goliathBarracks(w, faction, s, () => rand(s), !!hq)) produce(t, t.kind);
  };
  // (island relays: tanks only reach the islands' war over the bridges, at the enemy's base —
  // a capped share of the force, the rest goes to squads, Condors and the air that holds islands)
  const vehicleCap = airlifts ? AIRLIFT.vehicles * Math.max(1000, forceValue) : Infinity;
  const vehicleValue = airlifts
    ? (["stinger", "flak-crawler", "mortar", "mastodon", "lancer"] as const).reduce((v, k) => v + have(k) * UNITS[k].cost, 0)
    : 0;
  const runFabs = () => {
    for (const fab of myBuildings.filter((b) => b.kind === "fab-plant")) {
      if (fab.queue.length >= depth) continue;
      let kind: UnitKind = "stinger";
      const r = rand(s);
      if (vehicleValue >= vehicleCap && ownAA >= Math.ceil(s.seenAir * 0.6)) continue;
      if (s.strategy.airOnly) {
        // home guard only: a few stingers vs raiders, flak when the skies fill
        if (ownAA < Math.ceil(s.seenAir * 0.5)) kind = "flak-crawler";
        else if (have("stinger") >= 3) continue;
      } else if (ownAA < Math.ceil(s.seenAir * 0.6)) kind = tech && r < 0.35 ? "lancer" : "flak-crawler";
      else if (tech && have("mortar") < Math.min(3, 1 + enemyDefenses) && (enemyDefenses > 0 || r < 0.2))
        kind = "mortar";
      else if (infantryHeavy && r < 0.65)
        // (a couple of Mortars for the splash; Stingers do the rest — Mortars die fast in a brawl)
        kind = tech && have("mortar") < Math.min(3, 1 + Math.floor(s.seenInfantry / 4)) ? "mortar" : "stinger";
      else if (tech && s.seenHeavy >= 2 && r < 0.6) kind = "lancer"; // lasers burn through armour
      else if (tech && (s.strategy.heavy ? r < 0.45 : r < 0.25)) kind = "mastodon";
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
      const wantRaptors = Math.min(airWar ? 5 : airOnly ? 7 : airlifts ? AIRLIFT.raptors : 4, Math.ceil(s.seenAir * 0.6));
      const armySize = army.length;
      // (Condors on, or held for, a Goliath's lift aren't the drop plan's or the airlift's)
      const condors = have("condor") - liftHeld.size;
      // Menders for our Goliaths (only Menders repair them): one with any, three for each hurt one
      const goliathMenders = Math.min(
        GOLIATH_AI.menders,
        Math.max(goliaths.length > 0 ? 1 : 0, goliaths.filter((g) => repairUrgency(g) > 0 || g.hp < UNITS.goliath.hp * 0.85).length * 3)
      );
      let kind: UnitKind;
      if (have("scout") < 1 && w.tick - s.lastScoutTick > 60 * TICK_RATE) {
        kind = "scout";
        s.lastScoutTick = w.tick;
      }
      else if (have("raptor") < wantRaptors && !unitBlocker(w, faction, "raptor")) kind = "raptor"; // (Infantry War: no fighters)
      else if (
        liftWantsCondors(w, faction, s) > queued("condor") ||
        (airlifts
          ? airliftWantsCondor(w, faction, s, condors)
          : wantCondor(w, faction, s, condors, count("trooper") + count("rocket-squad")))
      )
        kind = "condor";
      else if (
        have("mender") < Math.min(3, Math.floor(armySize / 6)) + goliathMenders ||
        (have("mender") < 1 && army.some(isWoundedVeteran))
      )
        kind = "mender";
      else if (tech && (airOnly ? rand(s) < (airWar && enemyDefenses > 0 ? 0.55 : 0.4) : rand(s) < 0.25 + s.seenHeavy * 0.08))
        kind = "hornet";
      else if (s.strategy.heavy && !airlifts && s.seenHeavy < 2 && fabCount(myBuildings) > 0 && rand(s) < 0.5) continue; // save for tanks (not with islands to clear)
      else kind = "wasp";
      produce(pad, kind);
    }
  };

  // (island relays: the squads the airlift is waiting for are bought first)
  if (airlifts) runBays(true);
  runFabs();
  runPads();
  runBays();

  // --- scouting -----------------------------------------------------------
  for (const scout of mine.filter((u) => u.kind === "scout"))
    if (scout.order.type === "idle") {
      const leg = scoutSweep(w, hqC, s.scoutLeg++);
      cmds.push({ type: "move", faction, unitIds: [scout.id], x: leg.x, y: leg.y });
    }

  // --- expand production when scrap piles up despite full queues ---------
  // (Infantry War: the Bays are the factories; the Airpad only makes Condors, Scouts and Menders)
  const producers = myBuildings.filter((b) =>
    infantryWar ? b.kind === "assembly-bay" : b.kind === "fab-plant" || b.kind === "airpad"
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

  // --- mode transitions ----------------------------------------------------
  // the longer the match drags on (from 7:00, 6% a minute, down to half), the lower the bar for an all-in push
  const minutes = w.tick / TICK_RATE / 60;
  const lateGame = Math.max(0.5, 1 - Math.max(0, minutes - 7) * 0.06);
  // (island relays: a wave walks the long way round by the bridges, and an early one bleeds the
  // squads and air the islands need — no all-in below AIRLIFT.assaultFloor there)
  const assaultValue = airlifts ? Math.max(s.strategy.assaultValue, AIRLIFT.assaultFloor) : s.strategy.assaultValue;
  const assaultAt = assaultValue * diff.assaultMult * lateGame;
  const raiders = mine.filter(
    (u) => (u.kind === "wasp" || (s.strategy.groundRaids && u.kind === "stinger")) && u.order.type === "idle"
  );
  if (
    s.mode === "buildup" && diff.harass && raiders.length >= s.strategy.harassGroup &&
    s.seenAA <= raiders.length / 2 && w.tick >= OPENING_GRACE
  )
    s.mode = "harass";
  if (armyValue >= assaultAt && s.mode !== "assault") {
    s.mode = "assault";
    s.waveValue = armyValue;
  }
  if (s.mode === "assault" && armyValue < Math.max(RETREAT_ARMY_VALUE, s.waveValue * 0.25)) s.mode = "buildup";
  // Last Stand: there is no enemy base to raid or assault — defend
  if (w.survival) s.mode = "buildup";

  // ======================= tactics =========================================
  const used = new Set<number>(dodgingUnits(w, s)); // units running from a reticle stay put
  // squads walking up a Condor's ramp, or dropped on a raid, follow the drop plan (ai/condor.ts)
  for (const id of condorHolds(w, s)) used.add(id);
  for (const id of airliftHolds(w, s)) used.add(id);
  const idleArmy = () => army.filter((u) => u.order.type === "idle" && !used.has(u.id));

  // --- 0. wounded veterans fall back to a Mender or the HQ ----------------
  cmds.push(...veteranRetreats(faction, army, hqC, used, w));
  // --- 0b. Menders follow whoever needs them, and come home when nobody does
  // (ai/menders.ts; no wave, guard post or sweep takes them after this; our Goliaths first)
  cmds.push(...planMenders(faction, army, myBuildings, used, hqC, enemyHqPos, goliaths, w));

  // --- 1. threat response: answer unengaged intruders with counters -------
  for (const t of threats.slice(0, 3)) {
    const wantedValue = t.value * 1.5;
    // (and can hurt it: no Sniper Team sent at a tank)
    // (and can get at it: no tank sent at a squad on an island)
    const capable = idleArmy()
      .filter(
        (u) =>
          canHitDomain(UNITS[u.kind].targets, t.domain) && effectivenessVs(u.kind, UNITS[t.kind].armor, t.domain) >= USELESS &&
          canGetWithin(w, moveClassOf(u.kind), u.x, u.y, t.x, t.y, UNITS[u.kind].range)
      )
      .sort((a, b) => dist(a.x, a.y, t.x, t.y) - dist(b.x, b.y, t.x, t.y));
    const squad: number[] = [];
    let v = 0;
    for (const u of capable) {
      if (v >= wantedValue) break;
      squad.push(u.id);
      used.add(u.id);
      v += UNITS[u.kind].cost;
    }
    if (squad.length > 0) cmds.push({ type: "attack", faction, unitIds: squad, targetId: t.id });
  }

  // --- 1b. home defence: a real attack on the base recalls the army -------
  // (with quick-start openers an 8-unit push can land at 1:00; an army out
  // raiding must not leave the HQ to die)
  const homeGuard = value(army.filter((u) => dist(u.x, u.y, hqC.x, hqC.y) <= DEFENSE_RADIUS));
  if (raidValue >= HOME_ALARM_VALUE && raidValue > homeGuard) {
    s.mode = "buildup";
    const away = army.filter(
      (u) =>
        !used.has(u.id) &&
        dist(u.x, u.y, hqC.x, hqC.y) > DEFENSE_RADIUS &&
        dist(u.x, u.y, enemyHome.x, enemyHome.y) > 8 && // about to finish the job there
        atHome.some((t) => canHitDomain(UNITS[u.kind].targets, t.domain))
    );
    if (away.length > 0) {
      away.forEach((u) => used.add(u.id));
      cmds.push({ type: "attackMove", faction, unitIds: away.map((u) => u.id), x: hqC.x, y: hqC.y });
    }
  }
  // --- 1c. Goliaths: ours dig in, hold, move on, lift, walk with a wave; theirs are hunted (ai/goliath.ts)
  // (escorts and strikes already under way stay on task)
  for (const id of goliathHolds(w, s)) used.add(id);
  const staging = towardEnemy(w, hqC, 9, enemyHqPos);
  cmds.push(
    ...planGoliaths(w, faction, s, { army, used, hqC, enemyHqPos, seen, mode: s.mode, threatened, staging, guardPoint, hasHq: !!hq })
  );
  cmds.push(...huntGoliaths(w, faction, s, { army, used, seen, enemyHqPos, mode: s.mode, threatened }));

  // Uplink garrisons, capture squads and crate runners stay on task (ai/objectives.ts)
  for (const id of objectiveHolds(w, faction, s)) used.add(id);

  // --- 1d. Condor drops on the enemy's harvesters (ai/condor.ts) ----------
  // (two cheap squads picked before the guard takes its share: the drop is a deliberate commitment)
  // (island relays: every Condor flies the airlift instead, ai/airlift.ts)
  // (never a Condor on, or held for, a Goliath's lift: ai/goliath.ts)
  const skip = liftCondors(w, faction, s);
  if (airlifts) cmds.push(...planAirlift(w, faction, s, { mine, army, used, hqC, seen, threatened, skip }));
  else cmds.push(...planCondor(w, faction, s, { army, used, hqC, threatened, skip }));

  // --- 2. economy guard: a share of the army holds the mining line --------
  const guardShare = s.mode === "assault" ? 0.15 : 0.35;
  const guardValue = value(army.filter((u) => dist(u.x, u.y, guardPoint.x, guardPoint.y) <= GUARD_RADIUS));
  if (guardValue < guardShare * armyValue) {
    let need = guardShare * armyValue - guardValue;
    const recruits = idleArmy()
      .filter((u) => u.kind !== "mortar" && dist(u.x, u.y, guardPoint.x, guardPoint.y) > GUARD_RADIUS)
      .sort(
        (a, b) =>
          dist(a.x, a.y, guardPoint.x, guardPoint.y) - dist(b.x, b.y, guardPoint.x, guardPoint.y)
      );
    const squad: number[] = [];
    for (const u of recruits) {
      if (need <= 0) break;
      squad.push(u.id);
      used.add(u.id);
      need -= UNITS[u.kind].cost;
    }
    if (squad.length > 0)
      cmds.push({ type: "attackMove", faction, unitIds: squad, x: guardPoint.x, y: guardPoint.y });
  }

  // --- 2b. map objectives: take Uplinks, hold them, race for supply crates --
  cmds.push(
    ...planObjectives(w, faction, s, {
      mode: s.mode, hqC, guardPoint, guardNeed: guardShare * armyValue, army, used,
      threatened: raidValue >= HOME_ALARM_VALUE, enemyHqPos
    })
  );

  // --- 3/4. offence by mode -----------------------------------------------

  if (s.mode === "harass") {
    const group = raiders.filter((u) => !used.has(u.id));
    const raid = enemyHarvestArea(w, faction, hqC, focus ? seen.filter((u) => u.faction === focus) : seen, focus);
    const flying = group.filter((u) => UNITS[u.kind].domain === "air").length;
    // raiders don't fly into flak (seen now, or remembered): they wait for
    // the main assault instead
    if (flying > group.length / 2 && (aaStrengthAt(aaSources(w, faction, seen), raid.x, raid.y) >= AA_COVER || s.seenAA > group.length / 2))
      s.mode = "buildup";
    else if (group.length >= s.strategy.harassGroup) {
      const ids = group.map((u) => u.id);
      ids.forEach((id) => used.add(id));
      if (raid.targetId !== undefined)
        cmds.push({ type: "attack", faction, unitIds: ids, targetId: raid.targetId });
      else cmds.push({ type: "attackMove", faction, unitIds: ids, x: raid.x, y: raid.y });
    }
  } else if (s.mode === "assault") {
    // staged waves: gather at a forward point, launch together
    const staged = army.filter(
      (u) => !used.has(u.id) && dist(u.x, u.y, staging.x, staging.y) <= STAGE_RADIUS
    );
    // (a Goliath waiting there to walk with the wave counts for what it can fire, ai/goliath.ts, but
    // never for more than the army staged beside it: alone it would launch empty waves every pass,
    // and the rest of the army would never be called up to the staging point)
    const goliathStaged = goliaths.reduce(
      (v, g) => (canWalk(g) && dist(g.x, g.y, staging.x, staging.y) <= STAGE_RADIUS ? v + threatValue(g) : v),
      0
    );
    const stagedValue = value(staged) + Math.min(goliathStaged, value(staged));
    // Air War: fragile aircraft trickling in just feed the defences, so launch one big wave
    const airWar = bannedBy(w, "fab-plant", faction) !== null && !infantryWar;
    const launchAt = airWar ? assaultAt : Math.max(450, assaultAt * WAVE_LAUNCH);

    if (stagedValue >= launchAt) {
      const target = pickPriorityTarget(w, faction, seen, enemyHqPos, focus);
      // robot infantry still marching up (1.6–1.8 tiles/s) goes with the wave, not left for the next one
      const marching = army.filter(
        (u) =>
          isInfantry(u.kind) && !used.has(u.id) && u.order.type === "attackMove" &&
          dist(u.order.x, u.order.y, staging.x, staging.y) < 1 && dist(u.x, u.y, staging.x, staging.y) <= 2 * STAGE_RADIUS &&
          !staged.includes(u)
      );
      launchWave(w, cmds, faction, [...staged, ...marching], target, used);
    } else {
      for (const u of idleArmy()) {
        if (dist(u.x, u.y, enemyHqPos.x, enemyHqPos.y) < 14) {
          // already deep in enemy territory: keep fighting, don't yo-yo home
          const target = pickPriorityTarget(w, faction, seen, enemyHqPos, focus);
          launchWave(w, cmds, faction, [u], target, used);
        } else if (dist(u.x, u.y, staging.x, staging.y) > STAGE_RADIUS) {
          used.add(u.id);
          cmds.push({ type: "attackMove", faction, unitIds: [u.id], x: staging.x, y: staging.y });
        }
      }
    }
  }

  // --- Last Stand: hold a line toward the incoming wave, engage the siege ---
  if (w.survival) {
    const hold = survivalHoldPoint(w, faction);
    if (hold) {
      const squad = idleArmy()
        .filter((u) => (hold.engage ? u.kind !== "mortar" || dist(u.x, u.y, hold.x, hold.y) > 7 : true))
        .filter((u) => dist(u.x, u.y, hold.x, hold.y) > (hold.engage ? 2 : STAGE_RADIUS))
        .map((u) => u.id);
      squad.forEach((id) => used.add(id));
      if (squad.length > 0) cmds.push({ type: "attackMove", faction, unitIds: squad, x: hold.x, y: hold.y });
    }
    // strong enough for what's next and nothing on the field: bring it on
    if (earlyCallBonus(w) > 0 && armyValue >= 1.8 * waveBudget(w.survival.difficulty, w.survival.wave + 1))
      cmds.push({ type: "callWave", faction });
  }

  // --- 4b. salvage: once a fight near home is over, sweep up the wrecks ----
  cmds.push(
    ...planSalvage(w, faction, {
      army, harvesters, buildings: myBuildings, used, threatened: raidValue >= HOME_ALARM_VALUE, assault: s.mode === "assault"
    })
  );

  // --- 4c. commander calldowns (ai/powers.ts) ------------------------------
  cmds.push(...planCalldowns(w, faction, s, { mode: s.mode, hqC, guardPoint, enemyHqPos, army, threats }));

  return cmds;
}

const fabCount = (bs: Building[]) => bs.filter((b) => b.kind === "fab-plant").length;

/** Is any field left on our side (`ourSide`) of an island map, on the land our HQ stands (or stood) on? */
function ownFieldLeft(w: World, hqC: { x: number; y: number }, ourSide: (tx: number, ty: number) => boolean): boolean {
  const home = regionAt(w, Math.floor(hqC.x), Math.floor(hqC.y), "ground");
  const labels = regionLabels(w, "ground");
  for (let i = 0; i < labels.length; i++)
    if (isResource(w, i) && labels[i] === home && ourSide(i % w.width, Math.floor(i / w.width))) return true;
  return false;
}

/** A point `d` tiles from `from` toward the enemy HQ (or the map mirror). */
function towardEnemy(w: World, from: { x: number; y: number }, d: number, to?: { x: number; y: number }) {
  const target = to ?? mirror(w, from.x, from.y);
  const len = Math.max(1, dist(from.x, from.y, target.x, target.y));
  return { x: from.x + ((target.x - from.x) / len) * d, y: from.y + ((target.y - from.y) / len) * d };
}

interface PriorityTarget {
  id?: number;
  x: number;
  y: number;
  domain: Domain;
  armor: ArmorClass;
}

/**
 * Harvesters first, then production buildings, then defences, then the HQ.
 * A Gantry with a Goliath on its cradle (public: GOLIATH.md) comes before
 * all of them (killed mid-build, the progress is lost); once the enemy HQ is
 * seen gone, its Goliaths are what's left to beat, so they come first; and
 * with nothing else known, the nearest Goliath beats an empty plot.
 * A free-for-all's `focus`: that rival's first; anyone's when none of its is known.
 */
function pickPriorityTarget(w: World, faction: Faction, seen: Unit[], fallback: { x: number; y: number }, focus: Faction | null = null): PriorityTarget {
  if (focus) {
    const theirs = pickPriorityTarget(w, faction, seen.filter((u) => u.faction === focus), fallback, null);
    const ownerOf = (id?: number) => (id === undefined ? null : (w.units.get(id) ?? w.buildings.get(id))?.faction ?? knownBuildings(w, faction).find((kb) => kb.id === id)?.faction ?? null);
    if (theirs.id !== undefined && ownerOf(theirs.id) === focus) return theirs;
    const any = pickPriorityTarget(w, faction, seen, fallback, null);
    return any.id !== undefined ? any : theirs;
  }
  const building = enemyGantryBuilds(w, faction).sort(
    (a, b) => dist(a.x, a.y, fallback.x, fallback.y) - dist(b.x, b.y, fallback.x, fallback.y) || a.id - b.id
  )[0];
  if (building) return { id: building.id, x: building.x, y: building.y, domain: "ground", armor: "structure" };
  const enemyGoliaths = seen
    .filter((u) => !!u.goliath)
    .sort((a, b) => dist(a.x, a.y, fallback.x, fallback.y) - dist(b.x, b.y, fallback.x, fallback.y) || a.id - b.id);
  const goliath = enemyGoliaths[0];
  const goliathTarget = (g: Unit): PriorityTarget => ({ id: g.id, x: g.x, y: g.y, domain: domainOf(g), armor: UNITS.goliath.armor });
  if (goliath && enemyHqGone(w, faction, fallback)) return goliathTarget(goliath);
  let best: PriorityTarget | null = null;
  let bestD = Infinity;
  for (const u of seen) {
    if (u.kind !== "harvester") continue;
    const d = dist(u.x, u.y, fallback.x, fallback.y);
    if (d < bestD) {
      bestD = d;
      best = { id: u.id, x: u.x, y: u.y, domain: "ground", armor: UNITS.harvester.armor };
    }
  }
  if (best) return best;
  const known = knownBuildings(w, faction);
  for (const kinds of [["gantry", "fab-plant", "airpad", "assembly-bay", "tech-lab", "depot"], ["turret", "sam-site", "radar"], ["hq"]] as const) {
    const cands = known.filter((kb) => (kinds as readonly string[]).includes(kb.kind));
    // by footprint centre (a top-left corner is not mirror-symmetric)
    const centre = (kb: (typeof cands)[number]) => BUILDINGS[kb.kind].size / 2;
    cands.sort(
      (a, b) =>
        dist(a.tx + centre(a), a.ty + centre(a), fallback.x, fallback.y) -
        dist(b.tx + centre(b), b.ty + centre(b), fallback.x, fallback.y)
    );
    const b = cands[0];
    if (b) {
      const size = BUILDINGS[b.kind].size;
      return { id: b.id, x: b.tx + size / 2, y: b.ty + size / 2, domain: "ground", armor: "structure" };
    }
  }
  if (goliath) return goliathTarget(goliath);
  return { x: fallback.x, y: fallback.y, domain: "ground", armor: "structure" };
}

/** Send a wave at a target: attackers attack it, the rest (and anything that can't hurt it, a Sniper Team at a building) escort. */
function launchWave(
  w: World,
  cmds: Command[],
  faction: Faction,
  units: Unit[],
  target: PriorityTarget,
  used: Set<number>
): void {
  // a remembered building may have died out of sight: an attack on its id
  // idles the wave on the spot, so march on its last known position instead
  // (the same place either way; arriving re-sees the footprint, forgets the ghost)
  const id = target.id !== undefined && (w.units.has(target.id) || w.buildings.has(target.id)) ? target.id : undefined;
  const attackers: number[] = [];
  const escorts: number[] = [];
  for (const u of units) {
    used.add(u.id);
    if (id !== undefined && effectivenessVs(u.kind, target.armor, target.domain) >= USELESS) attackers.push(u.id);
    else escorts.push(u.id);
  }
  if (attackers.length > 0 && id !== undefined)
    cmds.push({ type: "attack", faction, unitIds: attackers, targetId: id });
  if (escorts.length > 0)
    cmds.push({ type: "attackMove", faction, unitIds: escorts, x: target.x, y: target.y });
}

interface Threat {
  id: number;
  x: number;
  y: number;
  kind: UnitKind;
  /** Where it is now (a Goliath on a lift is in the air). */
  domain: Domain;
  /** What it's worth as a threat (ai/goliath.ts threatValue: a Goliath by what it can still fire). */
  value: number;
}

/** Visible armed enemy units (and the Menders keeping them going) close to our buildings or harvesters. */
function findThreats(
  w: World,
  faction: Faction,
  seen: Unit[],
  myBuildings: Building[],
  harvesters: Unit[]
): Threat[] {
  const out: Threat[] = [];
  for (const u of seen) {
    if (UNITS[u.kind].dps <= 0 && !UNITS[u.kind].heal) continue;
    const nearBuilding = myBuildings.some((b) => {
      const c = buildingCenter(b);
      return dist(u.x, u.y, c.x, c.y) <= DEFENSE_RADIUS;
    });
    const nearHarvester = harvesters.some((h) => dist(u.x, u.y, h.x, h.y) <= 6);
    const nearUplink = w.objectives.uplinks.some(
      (l) => l.owner === faction && dist(u.x, u.y, l.x, l.y) <= OBJECTIVES.uplink.radius + 2
    );
    if (nearBuilding || nearHarvester || nearUplink)
      out.push({ id: u.id, x: u.x, y: u.y, kind: u.kind, domain: domainOf(u), value: threatValue(u) });
  }
  return out;
}

/**
 * Tally the enemy units we can see (`seen`: fog and Sniper concealment
 * applied) by domain, heavy armour, anti-air (in Flak, aaWeight) and robot
 * infantry. An enemy Goliath counts as GOLIATH_AI.heavyWeight heavy units
 * (the Rocket Squads, Lancers and Hornets that answer it come with that),
 * with the anti-air of the weapons it can fire now; one taking shape on a
 * Gantry (`gantryBuilds`, public) pre-arms the counters.
 */
function observeEnemy(s: AiState, seen: Unit[], gantryBuilds = 0): void {
  let air = 0;
  let ground = 0;
  let heavy = gantryBuilds * GOLIATH_AI.gantryWeight;
  let aa = 0;
  let infantry = 0;
  for (const u of seen) {
    if (u.kind === "harvester") continue;
    if (domainOf(u) === "air")
      air += u.kind === "hornet" ? 2 : u.kind === "scout" ? 0.3 : u.kind === "condor" ? 0.5 : 1;
    else ground++;
    if (u.goliath) heavy += GOLIATH_AI.heavyWeight;
    else if (UNITS[u.kind].armor === "heavy") heavy++;
    aa += unitAntiAir(u).weight;
    if (isInfantry(u.kind)) infantry++;
  }
  // ratchet up quickly, decay slowly (~1 min half-life at 2s decisions) —
  // a glimpse of a wasp pack should keep informing production for a while
  s.seenAir = Math.max(air, s.seenAir * 0.97);
  s.seenGround = Math.max(ground, s.seenGround * 0.97);
  s.seenHeavy = Math.max(heavy, s.seenHeavy * 0.97);
  s.seenAA = Math.max(aa, s.seenAA * 0.97);
  s.seenInfantry = Math.max(infantry, s.seenInfantry * 0.97);
}

/** Corner-sweep waypoints for scouts, biased toward the far half. */
function scoutSweep(w: World, c: { x: number; y: number }, leg: number): { x: number; y: number } {
  const far = mirror(w, c.x, c.y);
  const stops = [
    far,
    { x: far.x, y: c.y },
    { x: c.x, y: far.y },
    { x: w.width / 2, y: w.height / 2 }
  ];
  return stops[leg % stops.length]!;
}

/** Where the enemy probably mines: their side's scrap, or mirror of ours. */
function enemyHarvestArea(
  w: World,
  faction: Faction,
  hqC: { x: number; y: number },
  seen: Unit[],
  focus: Faction | null = null
): { x: number; y: number; targetId?: number } {
  // a Gantry with a Goliath on the cradle beats anything (killed mid-build, the build is lost)
  const gantry = enemyGantryBuilds(w, faction).sort((a, b) => dist(a.x, a.y, hqC.x, hqC.y) - dist(b.x, b.y, hqC.x, hqC.y) || a.id - b.id)[0];
  if (gantry) return { x: gantry.x, y: gantry.y, targetId: gantry.id };
  // a visible enemy harvester is the best target
  for (const u of seen) if (u.kind === "harvester") return { x: u.x, y: u.y, targetId: u.id };
  const own = nearestScrapTile(w, hqC.x, hqC.y, faction);
  // (a free-for-all: the focus rival's field, ours turned onto its corner)
  if (focus) return homeOf(w, faction, focus, own ? { x: own.x + 0.5, y: own.y + 0.5 } : hqC);
  if (own) return mirror(w, own.x + 0.5, own.y + 0.5);
  return mirror(w, hqC.x, hqC.y);
}

/** A free-for-all: each rival's threat value raiding our base (within DEFENSE_RADIUS of it), for pickFocus. */
function raidersAt(w: World, threats: readonly Threat[], home: { x: number; y: number }): Map<Faction, number> {
  const out = new Map<Faction, number>();
  for (const t of threats) {
    const f = w.units.get(t.id)?.faction;
    if (!f || dist(t.x, t.y, home.x, home.y) > DEFENSE_RADIUS) continue;
    out.set(f, (out.get(f) ?? 0) + t.value);
  }
  return out;
}

export type { Unit };
