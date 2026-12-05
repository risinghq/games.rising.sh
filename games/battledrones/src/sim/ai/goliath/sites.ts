// Sites: where a Goliath digs in.
import { BUILDINGS, TERRAIN, UNITS } from "../../balance";
import { knownBuildings, type KnownBuilding } from "../../fog";
import { distToFootprint } from "../../goliath";
import { findPath } from "../../movement";
import { blocksObjective, uplinkPay } from "../../objectives";
import { bannedBy, rulesOf } from "../../rules";
import { type Faction, type Unit, type World } from "../../types";
import {
  dist,
  inBounds,
  nearestDropSite,
  regionAt,
  sideFrame,
  terrainAt,
  tileIndex,
} from "../../world";
import type { AiMode, AiState } from "../commander";
import { route } from "../condor";
import { freeCondors } from "./condors";
import { fieldClusters } from "./fields";
import { liftAirspace } from "./airspace";
import { kbCentre, threatValue } from "./measures";
import { type Memo, type P, type Site } from "./memory";
import { GOLIATH_AI } from "./tuning";

/** Open ground all round tile (tx, ty) (a 3×3 block: every 2×2 footprint a Goliath could settle on there is clear). */
function openAround(w: World, tx: number, ty: number): boolean {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const x = tx + dx;
      const y = ty + dy;
      if (
        !inBounds(w, x, y) ||
        !TERRAIN[terrainAt(w, x, y)].buildable ||
        w.occupancy[tileIndex(w, x, y)] !== 0
      )
        return false;
    }
  return !blocksObjective(w, tx - 1, ty - 1, 3);
}

/**
 * The best tile centre to dig in at round `around`, within `max` tiles of it
 * (and `min` at least), with open ground all round, scored by `score`
 * (lower is better), scanned in the side's own frame (ties: frame order).
 */
export function spotNear(
  w: World,
  faction: Faction,
  around: P,
  min: number,
  max: number,
  score: (p: P) => number,
  region = 0,
): P | null {
  const fr = sideFrame(w, faction);
  const a = fr.toFrame(around);
  const R = Math.ceil(max);
  let best: P | null = null;
  let bestS = Infinity;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const fx = Math.floor(a.x) + dx;
      const fy = Math.floor(a.y) + dy;
      if (fx < 1 || fy < 1 || fx >= w.width - 1 || fy >= w.height - 1) continue;
      const d = dist(fx + 0.5, fy + 0.5, a.x, a.y);
      if (d > max || d < min) continue;
      const [tx, ty] = fr.tile(fx, fy, 1);
      if (!openAround(w, tx, ty)) continue;
      if (region && regionAt(w, tx, ty, "ground") !== region) continue;
      const p = { x: tx + 0.5, y: ty + 0.5 };
      const sc = score(p);
      if (sc < bestS - 1e-9) {
        bestS = sc;
        best = p;
      }
    }
  return best;
}

export interface GoliathContext {
  /** Our army on home land (combat units, ai/commander). */
  army: Unit[];
  /** Units already given orders this pass (updated in place). */
  used: Set<number>;
  hqC: P;
  enemyHqPos: P;
  /** Enemy units in sight. */
  seen: Unit[];
  mode: AiMode;
  /** A real attack on the base is under way. */
  threatened: boolean;
  /** Where the army gathers for a wave. */
  staging: P;
  /** The mined field near home, shaded toward home (ai/commander guardPoint). */
  guardPoint: P;
  /** We still have an HQ. */
  hasHq: boolean;
}

/** Known enemy defences covering (x, y) (range + GOLIATH_AI.defenceGap). */
export function underGuns(
  known: readonly KnownBuilding[],
  p: P,
  gap = GOLIATH_AI.defenceGap,
): boolean {
  for (const kb of known) {
    const st = BUILDINGS[kb.kind];
    if (st.dps <= 0 || st.targets === "air" || kb.kind === "hq") continue;
    if (distToFootprint(kb.tx, kb.ty, st.size, p.x, p.y) <= st.range + gap)
      return true;
  }
  return false;
}

/** Visible armed enemy threat (threatValue) within `r` of a point. */
export function enemyNear(seen: readonly Unit[], p: P, r: number): number {
  let v = 0;
  for (const e of seen)
    if ((UNITS[e.kind].dps > 0 || e.goliath) && dist(e.x, e.y, p.x, p.y) <= r)
      v += threatValue(e);
  return v;
}

/** Could two Condors fly this Goliath (not on Easy, Condors allowed, an Airpad to build them at or two on the field)? */
function canLift(w: World, faction: Faction, s: AiState): boolean {
  if (s.difficulty === "easy" || bannedBy(w, "condor", faction)) return false;
  let condors = 0;
  for (const u of w.units.values())
    if (u.faction === faction && u.kind === "condor") condors++;
  if (condors >= 2) return true;
  for (const b of w.buildings.values())
    if (b.faction === faction && b.kind === "airpad") return true;
  return false;
}

/**
 * Where Goliath `g` should dig in next: the best-scoring rich field no
 * drop-off of ours serves (not the enemy's, not under its guns), an island
 * relay (island maps: by lift), or, when none pays, a forward post (for a
 * personality that holds one). Null: nowhere worth it (it guards home).
 */
export function chooseSite(
  w: World,
  faction: Faction,
  s: AiState,
  g: Unit,
  ctx: GoliathContext,
  m: Memo,
): Site | null {
  const known = knownBuildings(w, faction);
  const home = ctx.hqC;
  const enemyHq = ctx.enemyHqPos;
  const fr = sideFrame(w, faction);
  const gRegion = regionAt(w, Math.floor(g.x), Math.floor(g.y), "ground");
  const lifts =
    canLift(w, faction, s) && w.tick >= (m.plans.get(g.id)?.noLift ?? -1e9);
  // (a site by lift only with a way there clear of anti-air now: the Condors are only held then)
  const sky = lifts ? liftAirspace(w, faction, ctx.seen) : null;
  const flyable = (at: P) =>
    !!sky &&
    !sky.covered(at.x, at.y) &&
    route(w, g, at, sky.clear) !== undefined;
  m.avoid = m.avoid.filter((a) => a.until > w.tick);
  const avoided = (p: P) => m.avoid.some((a) => dist(a.x, a.y, p.x, p.y) < 4);
  // sites other Goliaths of ours have
  const taken: P[] = [];
  for (const [id, plan] of m.plans)
    if (id !== g.id && plan.site) taken.push(plan.site.field ?? plan.site.at);
  const caution = s.strategy.name === "boom" ? 1 : 0.6;
  // out of an enemy Goliath's reach (two dug in within mortar range of each other only shell
  // each other's outposts), and under Robot Love well clear of one (a meeting is a draw)
  const gap = rulesOf(w).robotLove
    ? Math.max(GOLIATH_AI.goliathGap, GOLIATH_AI.loveGap + 4)
    : GOLIATH_AI.goliathGap;
  const clearOfThem = (p: P) =>
    !ctx.seen.some((e) => !!e.goliath && dist(e.x, e.y, p.x, p.y) < gap);
  const exposure = (p: P) =>
    Math.max(
      -1,
      Math.min(
        1,
        (dist(p.x, p.y, home.x, home.y) -
          dist(p.x, p.y, enemyHq.x, enemyHq.y)) /
          20,
      ),
    );
  const cands: (Site & { key: P })[] = [];

  // rich fields no drop-off of ours serves
  for (const cl of fieldClusters(w, faction, m)) {
    if (cl.value < GOLIATH_AI.siteMin) continue;
    const c = cl.c;
    const ds = nearestDropSite(w, faction, c.x, c.y, "ground");
    if (
      ds &&
      ds.id !== g.id &&
      distToFootprint(ds.tx, ds.ty, ds.size, c.x, c.y) <= GOLIATH_AI.siteServed
    )
      continue;
    if (dist(c.x, c.y, enemyHq.x, enemyHq.y) < GOLIATH_AI.enemyHome) continue;
    if (
      known.some((kb) => {
        const k = kbCentre(kb);
        return dist(k.x, k.y, c.x, c.y) <= GOLIATH_AI.enemyNear;
      })
    )
      continue;
    if (taken.some((t) => dist(t.x, t.y, c.x, c.y) < 6) || avoided(c)) continue;
    const tiles = cl.tiles;
    const nearField = (p: P) => {
      let best = Infinity;
      for (const i of tiles)
        best = Math.min(
          best,
          dist(p.x, p.y, (i % w.width) + 0.5, Math.floor(i / w.width) + 0.5),
        );
      return best;
    };
    // beside the field (about two tiles from its nearest tile), on our side of it
    const reach = Math.min(12, GOLIATH_AI.siteReach + Math.sqrt(tiles.length));
    const at = spotNear(
      w,
      faction,
      c,
      0,
      reach,
      (p) =>
        Math.abs(nearField(p) - 2) * 2 + dist(p.x, p.y, home.x, home.y) * 0.02,
    );
    if (!at || nearField(at) > 3.2 || underGuns(known, at) || !clearOfThem(at))
      continue;
    const lift =
      regionAt(w, Math.floor(at.x), Math.floor(at.y), "ground") !== gRegion;
    if (lift && !flyable(at)) continue;
    const d = dist(g.x, g.y, at.x, at.y);
    let score =
      (cl.value / (d + 30)) * (1 - 0.5 * caution * Math.max(0, exposure(at))) -
      enemyNear(ctx.seen, at, 8) / 40;
    if (lift) score *= 0.7;
    cands.push({
      kind: "field",
      at,
      field: c,
      value: cl.value,
      score,
      lift,
      key: cl.key,
    });
  }

  // island relays (the island maps): two Condors fly it out, it trains the crew
  if (lifts && w.rules?.islands)
    for (const l of w.objectives.uplinks) {
      if (!l.infantryOnly) continue;
      const lr = regionAt(w, Math.floor(l.x), Math.floor(l.y), "ground");
      if (
        !lr ||
        lr === gRegion ||
        taken.some((t) => dist(t.x, t.y, l.x, l.y) < 6) ||
        avoided(l)
      )
        continue;
      // an enemy Goliath already there: not a landing
      if (
        ctx.seen.some(
          (e) =>
            e.goliath &&
            regionAt(w, Math.floor(e.x), Math.floor(e.y), "ground") === lr,
        )
      )
        continue;
      const at = spotNear(
        w,
        faction,
        l,
        GOLIATH_AI.relayMin,
        GOLIATH_AI.relayMax,
        (p) => dist(p.x, p.y, l.x, l.y) + dist(p.x, p.y, home.x, home.y) * 0.02,
        lr,
      );
      if (!at || underGuns(known, at) || !clearOfThem(at) || !flyable(at))
        continue;
      const enemyOwned = l.owner !== null && l.owner !== faction ? 1.3 : 1;
      const v = uplinkPay(l) * GOLIATH_AI.relayWorth * enemyOwned;
      const d = dist(g.x, g.y, at.x, at.y);
      const score =
        (v / (d + 30)) * (1 - 0.5 * caution * Math.max(0, exposure(at))) * 0.7 -
        enemyNear(ctx.seen, at, 8) / 40;
      cands.push({
        kind: "relay",
        at,
        field: null,
        value: v,
        score,
        lift: true,
        relayId: l.id,
        key: fr.toFrame(l),
      });
    }

  cands.sort(
    (a, b) => b.score - a.score || a.key.y - b.key.y || a.key.x - b.key.x,
  );
  // the best few, checked for a way there (A* is dear: three at most)
  let paths = 0;
  for (const c of cands) {
    if (c.value < GOLIATH_AI.siteMin && c.kind === "field") continue;
    if (!c.lift) {
      if (paths++ >= 3) break;
      const path = findPath(w, g.x, g.y, c.at.x, c.at.y, "ground", faction);
      const end = path?.[path.length - 1];
      if (!path || !end || dist(end.x, end.y, c.at.x, c.at.y) > 1.5) {
        if (!flyable(c.at)) continue;
        c.lift = true; // cut off by ground: fly it
      } else {
        const straight = dist(g.x, g.y, c.at.x, c.at.y);
        const walk = path.length; // (tiles: near enough)
        if (
          walk > straight * GOLIATH_AI.liftDetour &&
          walk - straight > GOLIATH_AI.liftGain &&
          freeCondors(w, faction, s, g, m).length >= 2 &&
          flyable(c.at)
        )
          c.lift = true;
      }
    }
    const { key: _key, ...site } = c;
    return site;
  }

  // a forward post: a share of the way to the enemy, clear of its guns
  if (GOLIATH_AI.front[s.strategy.name]) {
    const t = GOLIATH_AI.frontShare;
    const aim = {
      x: home.x + (enemyHq.x - home.x) * t,
      y: home.y + (enemyHq.y - home.y) * t,
    };
    if (!avoided(aim)) {
      const at = spotNear(
        w,
        faction,
        aim,
        0,
        6,
        (p) => dist(p.x, p.y, aim.x, aim.y),
        gRegion,
      );
      if (
        at &&
        !underGuns(known, at, GOLIATH_AI.defenceGap + 2) &&
        clearOfThem(at) &&
        !taken.some((p) => dist(p.x, p.y, at.x, at.y) < 6)
      )
        return {
          kind: "front",
          at,
          field: null,
          value: GOLIATH_AI.frontValue,
          score: GOLIATH_AI.frontValue / (dist(g.x, g.y, at.x, at.y) + 30),
          lift: false,
        };
    }
  }
  return null;
}
