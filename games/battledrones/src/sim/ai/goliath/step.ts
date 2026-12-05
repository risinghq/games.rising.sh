// One Goliath's phase machine.
import { BUILDINGS, TICK_RATE, UNITS } from "../../balance";
import { knownBuildings } from "../../fog";
import {
  anchorBlockedAt,
  anchorBlocker,
  canWalk,
  isAnchored,
} from "../../goliath";
import { type Command, type Faction, type Unit, type World } from "../../types";
import {
  canGetWithin,
  dist,
  moveClassOf,
  passable,
  sideFrame,
} from "../../world";
import type { AiState } from "../commander";
import { inMap } from "../condor";
import { fieldLeft } from "./fields";
import { liftStep } from "./lift";
import { value } from "../commander/common";
import { hpShare, walkable } from "./measures";
import { type Memo, type P, type Phase, type Plan } from "./memory";
import { ownBuildingsNear } from "./outposts";
import { avoidSite, setPhase } from "./phase";
import {
  chooseSite,
  enemyNear,
  spotNear,
  underGuns,
  type GoliathContext,
} from "./sites";
import { GOLIATH_AI } from "./tuning";

/** Everything one Goliath's turn reads and writes. */
interface Turn {
  w: World;
  faction: Faction;
  s: AiState;
  g: Unit;
  plan: Plan;
  ctx: GoliathContext;
  m: Memo;
  cmds: Command[];
  hp: number;
  move: (p: P) => void;
}

const PHASE_STEPS: Record<Phase, (t: Turn) => void> = {
  muster: musterStep,
  guard: musterStep,
  march: marchStep,
  dig: digStep,
  hold: holdStep,
  pack: packStep,
  siege: siegeStep,
  retreat: retreatStep,
  lift: () => {},
};

export function goliathStep(
  w: World,
  faction: Faction,
  s: AiState,
  g: Unit,
  plan: Plan,
  ctx: GoliathContext,
  m: Memo,
  cmds: Command[],
): void {
  const gs = g.goliath!;
  const hp = hpShare(g);
  const move = (p: P) => {
    const o = g.order;
    if (o.type === "move" && dist(o.x, o.y, p.x, p.y) < 0.6) return;
    if (!walkable(w, g, p)) return; // (never across the water it can't walk: an island is a lift away)
    cmds.push({ type: "move", faction, unitIds: [g.id], x: p.x, y: p.y });
    plan.moved = w.tick;
  };

  // --- on a lift (or getting one) ----------------------------------------
  if (gs.lift || plan.phase === "lift") {
    liftStep(w, faction, s, g, plan, ctx, m, cmds);
    return;
  }

  // --- hurt: fall back to the Menders and home ----------------------------
  // (walking with a wave it falls back sooner: its laser gone, the long walk home is under fire)
  const floor =
    plan.phase === "siege" ? GOLIATH_AI.siegeRetreat : GOLIATH_AI.retreatHp;
  if (
    canWalk(g) &&
    plan.phase !== "retreat" &&
    (hp < floor || !gs.weapons.cannons.online)
  ) {
    setPhase(w, plan, "retreat");
    plan.site = null;
  }
  // anchored and losing: pack up and go (packing takes a while: only once it's plainly losing)
  if (isAnchored(g) && plan.phase === "hold") {
    const threat = enemyNear(ctx.seen, g, GOLIATH_AI.danger);
    const local =
      UNITS.goliath.cost * hp +
      value(ctx.army.filter((u) => dist(u.x, u.y, g.x, g.y) <= 6)) +
      ownBuildingsNear(w, faction, g, 6).reduce(
        (v, b) => v + (BUILDINGS[b.kind].dps > 0 ? BUILDINGS[b.kind].cost : 0),
        0,
      );
    if (
      threat > GOLIATH_AI.loseEdge * local &&
      hp < 0.6 &&
      ctx.hasHq &&
      walkable(w, g, ctx.hqC)
    ) {
      cmds.push({ type: "packUp", faction, unitIds: [g.id] });
      plan.next = "retreat";
      avoidSite(w, m, plan.site);
      setPhase(w, plan, "pack");
      return;
    }
  }

  PHASE_STEPS[plan.phase]({ w, faction, s, g, plan, ctx, m, cmds, hp, move });
}

/** Muster and guard: pick a site and head for it, or stand guard. */
function musterStep({
  w,
  faction,
  s,
  g,
  plan,
  ctx,
  m,
  cmds,
  hp,
  move,
}: Turn): void {
  const gs = g.goliath!;
  if (gs.mode === "anchored" || gs.mode === "anchoring") {
    // dug in (handed over anchored, or it settled on its own): hold here
    plan.site = plan.site ?? {
      kind: "front",
      at: { x: g.x, y: g.y },
      field: null,
      value: 0,
      score: 0,
      lift: false,
    };
    setPhase(w, plan, gs.mode === "anchored" ? "hold" : "dig");
    return;
  }
  if (gs.mode === "packing") return;
  if (
    plan.phase === "guard" &&
    w.tick - plan.since < GOLIATH_AI.recheck * TICK_RATE
  )
    return;
  // siege personalities fall in with a wave going by
  if (joinsWave(w, s, g, ctx, m, hp)) {
    setPhase(w, plan, "siege");
    return;
  }
  const site = chooseSite(w, faction, s, g, ctx, m);
  plan.site = site;
  if (
    !site &&
    ctx.mode === "assault" &&
    ctx.hasHq &&
    hp >= GOLIATH_AI.resumeHp
  ) {
    // nowhere worth digging in, and an assault on: whatever the personality, it walks with
    // the waves rather than stand idle at home
    setPhase(w, plan, "siege");
    return;
  }
  if (!site) {
    // nowhere worth digging in: stand guard by the home field (or, the HQ gone, dig in there)
    const at = ctx.hasHq
      ? ctx.guardPoint
      : spotNear(w, faction, ctx.guardPoint, 0, 8, (p) =>
          dist(p.x, p.y, ctx.guardPoint.x, ctx.guardPoint.y),
        );
    if (!ctx.hasHq && at) {
      plan.site = {
        kind: "front",
        at,
        field: null,
        value: 0,
        score: 0,
        lift: false,
      };
      setPhase(w, plan, "march");
      move(at);
      return;
    }
    setPhase(w, plan, "guard");
    plan.since = w.tick; // (a look round again GOLIATH_AI.recheck from now, not every pass)
    if (dist(g.x, g.y, ctx.guardPoint.x, ctx.guardPoint.y) > 4)
      move(ctx.guardPoint);
    return;
  }
  if (site.lift) {
    setPhase(w, plan, "lift");
    plan.carriers = [];
    plan.lifting = false;
    liftStep(w, faction, s, g, plan, ctx, m, cmds);
    return;
  }
  setPhase(w, plan, "march");
  move(site.at);
  return;
}

/** March: walk to the site, then dig in. */
function marchStep({
  w,
  faction,
  g,
  plan,
  ctx,
  m,
  cmds,
  hp,
  move,
}: Turn): void {
  const gs = g.goliath!;
  const site = plan.site;
  if (!site || gs.mode !== "walking") {
    setPhase(w, plan, "muster");
    return;
  }
  // re-check now and then: taken by the enemy, under its guns?
  if (w.tick - plan.checked > GOLIATH_AI.recheck * TICK_RATE) {
    plan.checked = w.tick;
    const known = knownBuildings(w, faction);
    if (
      underGuns(known, site.at) ||
      enemyNear(ctx.seen, site.at, 6) > UNITS.goliath.cost * hp * 1.5
    ) {
      avoidSite(w, m, site);
      setPhase(w, plan, "muster");
      return;
    }
  }
  const d = dist(g.x, g.y, site.at.x, site.at.y);
  if (d > 1.2) {
    if (g.order.type === "idle" && w.tick - plan.moved > 2 * TICK_RATE) {
      // stopped short (blocked, or pushed off): again, a few times
      if (++plan.tries > 4) {
        avoidSite(w, m, site);
        setPhase(w, plan, "muster");
        return;
      }
      cmds.push({
        type: "move",
        faction,
        unitIds: [g.id],
        x: site.at.x,
        y: site.at.y,
      });
      plan.moved = w.tick;
    } else move(site.at);
    return;
  }
  if (g.order.type !== "idle") return;
  const why = anchorBlocker(w, g);
  if (!why) {
    cmds.push({ type: "anchor", faction, unitIds: [g.id] });
    setPhase(w, plan, "dig");
    return;
  }
  if (why === "Unit in the way") {
    // our own units on its feet step aside (an enemy there: fight it out first)
    shoveAside(w, faction, g, ctx, cmds);
    if (++plan.tries > 6) {
      avoidSite(w, m, site);
      setPhase(w, plan, "muster");
    }
    return;
  }
  // (it stopped a little off the spot: the nearest open ground, else another site)
  const relay =
    site.relayId !== undefined
      ? w.objectives.uplinks.find((l) => l.id === site.relayId)
      : undefined;
  const offRelay = (p: P) =>
    !relay || dist(p.x, p.y, relay.x, relay.y) >= GOLIATH_AI.relayMin;
  const alt = spotNear(
    w,
    faction,
    g,
    0,
    2.5,
    (p) => dist(p.x, p.y, g.x, g.y) + (offRelay(p) ? 0 : 99),
  );
  if (
    alt &&
    offRelay(alt) &&
    anchorBlockedAt(w, faction, alt.x, alt.y, g.id) === null &&
    plan.tries < 3
  ) {
    plan.tries++;
    site.at = alt;
    cmds.push({ type: "move", faction, unitIds: [g.id], x: alt.x, y: alt.y });
    plan.moved = w.tick;
  } else {
    avoidSite(w, m, site);
    setPhase(w, plan, "muster");
  }
  return;
}

/** Dig in: wait for the anchor to settle. */
function digStep({ w, g, plan }: Turn): void {
  const gs = g.goliath!;
  if (gs.mode === "anchored") setPhase(w, plan, "hold");
  else if (gs.mode === "walking")
    setPhase(w, plan, plan.site ? "march" : "muster");
  return;
}

/** Hold: dug in; decide when to pack up and move on. */
function holdStep({ w, faction, s, g, plan, ctx, m, cmds, hp }: Turn): void {
  const gs = g.goliath!;
  if (gs.mode !== "anchored") {
    setPhase(w, plan, gs.mode === "walking" ? "muster" : plan.phase);
    return;
  }
  const site = plan.site;
  // no HQ (lost, or Nomads): this is the base. It stays — unless its field is dry, or its
  // ring is full and the field thin, and a field worth it lies within reach: then it moves
  // on, while nothing threatens it (it's a drop-off and a barracks again within a minute)
  if (!ctx.hasHq) {
    if (w.tick - plan.checked < GOLIATH_AI.recheck * TICK_RATE) return;
    plan.checked = w.tick;
    const left = fieldLeft(w, g, GOLIATH_AI.baseField);
    const full = w.tick - m.noRoom < GOLIATH_AI.recheck * 2 * TICK_RATE;
    if (!(left < GOLIATH_AI.leaveBelow || (full && left < GOLIATH_AI.siteMin)))
      return;
    if (ctx.threatened || enemyNear(ctx.seen, g, GOLIATH_AI.danger + 3) > 0)
      return;
    const next = chooseSite(w, faction, s, g, ctx, m);
    if (
      !next ||
      next.kind !== "field" ||
      next.lift ||
      dist(g.x, g.y, next.at.x, next.at.y) > GOLIATH_AI.baseMove
    )
      return;
    cmds.push({ type: "packUp", faction, unitIds: [g.id] });
    plan.site = next;
    plan.next = "march";
    setPhase(w, plan, "pack");
    return;
  }
  // a siege personality packs up to fall in with a wave going by (a forward post is on its way)
  if (
    site?.kind !== "relay" &&
    joinsWave(w, s, g, ctx, m, hp, site?.kind === "front")
  ) {
    cmds.push({ type: "packUp", faction, unitIds: [g.id] });
    plan.next = "siege";
    setPhase(w, plan, "pack");
    return;
  }
  // the field ran dry: move on
  if (
    site?.kind === "field" &&
    site.field &&
    fieldLeft(w, site.field, 5) < GOLIATH_AI.leaveBelow
  ) {
    cmds.push({ type: "packUp", faction, unitIds: [g.id] });
    plan.next = "muster";
    avoidSite(w, m, site);
    setPhase(w, plan, "pack");
    return;
  }
  // a forward post (or a dug-in guard) moves to a field that pays far better
  if (
    site &&
    site.kind === "front" &&
    w.tick - plan.checked > GOLIATH_AI.recheck * TICK_RATE
  ) {
    plan.checked = w.tick;
    const better = chooseSite(w, faction, s, g, ctx, m);
    if (
      better &&
      better.kind !== "front" &&
      !better.lift &&
      better.value >= GOLIATH_AI.siteMin * GOLIATH_AI.better
    ) {
      cmds.push({ type: "packUp", faction, unitIds: [g.id] });
      plan.next = "muster";
      setPhase(w, plan, "pack");
    }
  }
  return;
}

/** Pack: wait for the walker, then go where the plan says. */
function packStep({ w, faction, g, plan, cmds, move }: Turn): void {
  const gs = g.goliath!;
  if (gs.mode === "walking") {
    const next = plan.next;
    plan.next = "muster";
    if (next === "march" && plan.site) {
      setPhase(w, plan, "march");
      move(plan.site.at);
      return;
    }
    plan.site = null;
    setPhase(w, plan, next);
  } else if (gs.mode === "anchored")
    cmds.push({ type: "packUp", faction, unitIds: [g.id] }); // (the order was lost: again)
  return;
}

/** Siege: walk a few tiles behind the wave. */
function siegeStep({ w, faction, g, plan, ctx, m, cmds, move }: Turn): void {
  const gs = g.goliath!;
  if (ctx.mode !== "assault" || !ctx.hasHq || gs.mode !== "walking") {
    setPhase(w, plan, "muster");
    return;
  }
  const company = value(
    ctx.army.filter(
      (u) => u.kind !== "mender" && dist(u.x, u.y, g.x, g.y) <= 8,
    ),
  );
  const deep =
    dist(g.x, g.y, ctx.enemyHqPos.x, ctx.enemyHqPos.y) < GOLIATH_AI.deep;
  if (deep && company < GOLIATH_AI.company) {
    // alone in their base: back to the nearest group of ours (or the staging point)
    const friends = ctx.army.filter(
      (u) =>
        u.kind !== "mender" &&
        dist(u.x, u.y, ctx.enemyHqPos.x, ctx.enemyHqPos.y) >
          dist(g.x, g.y, ctx.enemyHqPos.x, ctx.enemyHqPos.y),
    );
    friends.sort(
      (a, b) =>
        dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y) || a.id - b.id,
    );
    const to = friends[0] ?? ctx.staging;
    if (dist(g.x, g.y, to.x, to.y) > 3) move({ x: to.x, y: to.y });
    return;
  }
  // with the wave, a few tiles behind its lead (its mortars outreach the defences it shells),
  // never out in front of it; no wave out yet: the staging point
  const lead = waveLead(
    ctx,
    new Set([...m.plans.values()].flatMap((p) => p.escorts)),
  );
  // (no wave out: it waits for the next at the staging point, where it counts toward it —
  // commander.ts — rather than walk back to dig in and pack up again)
  let goal = ctx.staging;
  if (lead) {
    const back = Math.max(0.5, dist(lead.x, lead.y, ctx.hqC.x, ctx.hqC.y));
    goal = {
      x: lead.x + ((ctx.hqC.x - lead.x) / back) * GOLIATH_AI.behind,
      y: lead.y + ((ctx.hqC.y - lead.y) / back) * GOLIATH_AI.behind,
    };
  }
  if (dist(g.x, g.y, goal.x, goal.y) <= 2 || !walkable(w, g, goal)) return;
  const o = g.order;
  if (o.type === "attackMove" && dist(o.x, o.y, goal.x, goal.y) < 2) return;
  cmds.push({
    type: "attackMove",
    faction,
    unitIds: [g.id],
    x: goal.x,
    y: goal.y,
  });
  return;
}

/** Retreat: fall back toward home and the Menders. */
function retreatStep({ w, faction, g, plan, ctx, cmds, hp, move }: Turn): void {
  const gs = g.goliath!;
  if (!canWalk(g)) return;
  if (hp >= GOLIATH_AI.resumeHp && gs.weapons.cannons.online) {
    setPhase(w, plan, "muster");
    return;
  }
  const home = ctx.hasHq ? ctx.hqC : ctx.guardPoint;
  const d = dist(g.x, g.y, home.x, home.y);
  // just short of home, toward where it is (the Menders come to it: ai/menders.ts)
  const k = d > 4 ? 4 / d : 0;
  const to = { x: home.x + (g.x - home.x) * k, y: home.y + (g.y - home.y) * k };
  // (no walking home from an island: it digs in where it stands, and the Menders fly to it)
  const stranded = !walkable(w, g, to);
  if (dist(g.x, g.y, to.x, to.y) > 1.5 && !stranded) move(to);
  else if ((!ctx.hasHq || stranded) && anchorBlocker(w, g) === null) {
    cmds.push({ type: "anchor", faction, unitIds: [g.id] }); // (no HQ: it dig in where it is safe and becomes the base)
    plan.site = {
      kind: "front",
      at: { x: g.x, y: g.y },
      field: null,
      value: 0,
      score: 0,
      lift: false,
    };
    setPhase(w, plan, "dig");
  }
  return;
}

/**
 * Does Goliath `g` (a siege personality's, healthy, the HQ standing) fall in
 * with our wave now: one is out, its lead within GOLIATH_AI.join tiles (a
 * Goliath walks at a tank's half speed: it joins a wave going by its post,
 * it doesn't chase one across the map)?
 */
function joinsWave(
  w: World,
  s: AiState,
  g: Unit,
  ctx: GoliathContext,
  m: Memo,
  hp: number,
  idle = false,
): boolean {
  if (ctx.mode !== "assault" || !ctx.hasHq || hp < GOLIATH_AI.resumeHp)
    return false;
  // (late on, a Goliath with nothing better to hold — a forward post — joins the assault whatever
  // the personality: dried-out fields and trickling waves otherwise stall into a 25-minute draw)
  if (idle && w.tick >= GOLIATH_AI.lateSiege * 60 * TICK_RATE) return true;
  if (!GOLIATH_AI.siege[s.strategy.name]) return false;
  const lead = waveLead(
    ctx,
    new Set([...m.plans.values()].flatMap((p) => p.escorts)),
  );
  return !!lead && dist(lead.x, lead.y, g.x, g.y) <= GOLIATH_AI.join;
}

/**
 * Where our wave's lead is: the strongest group of ours (worth GOLIATH_AI.company
 * within 6 tiles at least) out past the staging point, attacking or
 * attack-moving (escorts aside). Null with no wave out.
 */
function waveLead(ctx: GoliathContext, escorts: ReadonlySet<number>): P | null {
  const out = dist(ctx.staging.x, ctx.staging.y, ctx.hqC.x, ctx.hqC.y) + 2;
  const pushing = ctx.army.filter(
    (u) =>
      u.kind !== "mender" &&
      !escorts.has(u.id) &&
      (u.order.type === "attack" || u.order.type === "attackMove") &&
      dist(u.x, u.y, ctx.hqC.x, ctx.hqC.y) > out,
  );
  let lead: Unit | null = null;
  let best = 0;
  for (const u of pushing) {
    let v = 0;
    for (const o of pushing)
      if (dist(o.x, o.y, u.x, u.y) <= 6) v += UNITS[o.kind].cost;
    if (v > best) {
      best = v;
      lead = u;
    }
  }
  return lead && best >= GOLIATH_AI.company ? { x: lead.x, y: lead.y } : null;
}

/** Our own units standing on an anchoring Goliath's footprint step aside. */
function shoveAside(
  w: World,
  faction: Faction,
  g: Unit,
  ctx: GoliathContext,
  cmds: Command[],
): void {
  const fr = sideFrame(w, faction);
  for (const u of w.units.values()) {
    if (
      u.faction !== faction ||
      u.id === g.id ||
      UNITS[u.kind].domain !== "ground" ||
      u.goliath
    )
      continue;
    if (dist(u.x, u.y, g.x, g.y) > 1.6) continue;
    if (ctx.used.has(u.id) && u.kind !== "harvester") continue;
    // straight out from its middle (a unit dead on centre: toward our own frame's south)
    let dx = u.x - g.x;
    let dy = u.y - g.y;
    if (dist(0, 0, dx, dy) < 0.05) [dx, dy] = fr.vec(0, 1);
    const n = Math.max(0.05, dist(0, 0, dx, dy));
    const to = inMap(w, { x: g.x + (dx / n) * 3, y: g.y + (dy / n) * 3 });
    const mc = moveClassOf(u.kind);
    if (
      !passable(w, Math.floor(to.x), Math.floor(to.y), mc) ||
      !canGetWithin(w, mc, u.x, u.y, to.x, to.y, 1)
    )
      continue;
    ctx.used.add(u.id);
    cmds.push({ type: "move", faction, unitIds: [u.id], x: to.x, y: to.y });
  }
}
