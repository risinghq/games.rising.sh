import { BUILDINGS, UNITS } from "../../sim/balance";
import { isTransport, unitSeenBy } from "../../sim/infantry";
import type { Faction, FxEvent, UnitKind, World } from "../../sim/types";
import { baseGoliath } from "./base-goliath";
import type { Hotspot } from "./heat";
import { type RaidDomain, raidAdvice } from "./raid-advice";

export const INBOUND = {
  /** Warn when visible armed enemies come within this many tiles of a building or harvester. */
  radius: 12,
  /** Scan this often (sim seconds): every tick, since raiders close a tile in ~0.3 s. */
  scanS: 0.1,
  /** Enemies closer than this to each other count as one group. */
  linkTiles: 5,
  /** A group (any of its units) seen in the zone within this long isn't new. */
  throttleS: 20,
  /** At most one spoken/printed warning per this long (arrows still show). */
  minGapS: 12,
  /**
   * A group that has been hitting our things for engagedForS and did so
   * within the last engagedS is a fight, not a raid on its way (one that
   * opened fire a moment ago still gets its warning and counter advice).
   */
  engagedS: 4,
  engagedForS: 1.5,
  /** An inbound hotspot (arrow) lives this long after the warning. */
  arrowS: 10,
} as const;

/** Arrow priority of an inbound group: between harvesters and base. */
const INBOUND_PRIORITY = 40;

export interface InboundWarning {
  /** Group id (stable while the group is tracked). */
  id: number;
  domain: RaidDomain;
  /** The group's most expensive kind present (by total cost). */
  lead: UnitKind;
  count: number;
  /** The group's unit ids when warned. */
  ids: number[];
  /** Group centre, tiles. */
  x: number;
  y: number;
  /** "Enemy drones inbound" (ticker, radio). */
  text: string;
  /** "Drones inbound" (the shouty banner: short enough for one line on a phone). */
  short: string;
  /** "Flak, Raptors or a Turret". */
  advice: string;
  /** The first warning of this domain this match (worth a banner). */
  first: boolean;
  /** Spoken/printed (false: inside the global gap, arrow only). */
  loud: boolean;
  t: number;
}

export interface InboundHooks {
  world: World;
  player: Faction;
}

interface Group {
  id: number;
  ids: number[];
  x: number;
  y: number;
  /** Sim time of the warning (arrow lifetime). */
  t: number;
  domain: RaidDomain;
}

/**
 * "Enemy drones inbound": watches for visible armed enemy units (and Condors,
 * loaded or not) coming within INBOUND.radius tiles of the player's buildings or harvesters
 * (or a Goliath that is a base: baseGoliath), and warns once per group (a
 * group seen in the zone within the last 20 s isn't new), with counter
 * advice by domain. Only what the player can see counts, so it never reveals
 * anything the fog hides (an enemy Goliath is always seen: it can't hide).
 */
export class InboundWatch {
  /** Last sim time each enemy unit was seen inside the zone. */
  private seen = new Map<number, number>();
  /** Each enemy unit's current spree of hits on our things: first and latest sim time. */
  private hitBy = new Map<number, { first: number; last: number }>();
  private lastScan = -Infinity;
  private lastLoud = -Infinity;
  private nextId = 1;
  private warnedDomain = new Set<RaidDomain>();
  private groups: Group[] = [];
  /** Every warning raised (debug/measurement). */
  readonly log: InboundWarning[] = [];

  constructor(private h: InboundHooks) {}

  /** Feed every tick's events at sim time `t`; returns the new warnings (usually none). */
  events(fx: readonly FxEvent[], t: number): InboundWarning[] {
    const I = INBOUND;
    for (const ev of fx)
      if (ev.type === "hit" && ev.faction === this.h.player) {
        const s = this.hitBy.get(ev.attackerId);
        if (s && t - s.last <= I.engagedS) s.last = t;
        else this.hitBy.set(ev.attackerId, { first: t, last: t });
      } else if (
        ev.type === "calldownImpact" &&
        ev.power === "droppod" &&
        ev.faction !== this.h.player
      ) {
        // an enemy Drop Pod's crew was announced by its own reticle, siren and radio line: not a new raid
        for (const id of ev.unitIds) this.seen.set(id, t);
      }
    if (t - this.lastScan < I.scanS - 1e-6) return [];
    this.lastScan = t;
    const { world: w, player } = this.h;
    // what we guard: buildings (by footprint edge), harvesters, and a Goliath that is a base
    // (anchored, or our last life once the HQ is gone)
    const guards: { x: number; y: number; r: number }[] = [];
    for (const b of w.buildings.values())
      if (b.faction === player) {
        const s = BUILDINGS[b.kind].size;
        guards.push({ x: b.tx + s / 2, y: b.ty + s / 2, r: s / 2 });
      }
    for (const u of w.units.values()) {
      if (u.faction !== player) continue;
      if (u.kind === "harvester") guards.push({ x: u.x, y: u.y, r: 0 });
      else if (baseGoliath(w, u))
        guards.push({ x: u.x, y: u.y, r: UNITS[u.kind].radius });
    }
    if (guards.length === 0) return [];
    const near: { id: number; x: number; y: number; kind: UnitKind }[] = [];
    for (const u of w.units.values()) {
      if (u.faction === player) continue;
      const st = UNITS[u.kind];
      // only what can hurt what we guard: buildings and harvesters are ground targets
      // (a Condor counts: it may bring squads to land on top of us, and what it carries is hidden)
      if (
        (st.targets === "none" || st.targets === "air" || st.dps <= 0) &&
        !isTransport(u.kind)
      )
        continue;
      if (!unitSeenBy(w, player, u)) continue;
      if (
        !guards.some((g) => Math.hypot(g.x - u.x, g.y - u.y) - g.r <= I.radius)
      )
        continue;
      near.push({ id: u.id, x: u.x, y: u.y, kind: u.kind });
    }
    // single-link groups
    const groupOf = new Map<number, number>();
    const groups: (typeof near)[] = [];
    for (let i = 0; i < near.length; i++) {
      if (groupOf.has(i)) continue;
      const g = [near[i]!];
      groupOf.set(i, groups.length);
      for (let k = 0; k < g.length; k++)
        for (let j = 0; j < near.length; j++)
          if (
            !groupOf.has(j) &&
            Math.hypot(near[j]!.x - g[k]!.x, near[j]!.y - g[k]!.y) <=
              I.linkTiles
          ) {
            groupOf.set(j, groups.length);
            g.push(near[j]!);
          }
      groups.push(g);
    }
    const out: InboundWarning[] = [];
    for (const g of groups) {
      const known = g.some(
        (m) => t - (this.seen.get(m.id) ?? -Infinity) <= I.throttleS,
      );
      for (const m of g) this.seen.set(m.id, t);
      const cx = g.reduce((s, m) => s + m.x, 0) / g.length;
      const cy = g.reduce((s, m) => s + m.y, 0) / g.length;
      // already shooting at us: that's a fight (the hotspot arrows have it)
      const engaged = g.some((m) => {
        const s = this.hitBy.get(m.id);
        return !!s && t - s.last <= I.engagedS && t - s.first >= I.engagedForS;
      });
      if (known || engaged) {
        // follow the tracked group so its arrow points at it
        const tracked = this.groups.find((q) =>
          q.ids.some((id) => g.some((m) => m.id === id)),
        );
        if (tracked) {
          tracked.x = cx;
          tracked.y = cy;
          tracked.ids = g.map((m) => m.id);
        }
        continue;
      }
      // domain and lead kind by cost
      const cost = new Map<UnitKind, number>();
      let air = 0;
      let total = 0;
      for (const m of g) {
        const c = UNITS[m.kind].cost;
        cost.set(m.kind, (cost.get(m.kind) ?? 0) + c);
        total += c;
        if (UNITS[m.kind].domain === "air") air += c;
      }
      const domain: RaidDomain =
        air >= total * 0.7 ? "air" : air <= total * 0.3 ? "ground" : "mixed";
      const pool = [...cost].filter(([k]) =>
        domain === "air"
          ? UNITS[k].domain === "air"
          : domain === "ground"
            ? UNITS[k].domain !== "air"
            : true,
      );
      const lead = pool.sort((a, b) => b[1] - a[1])[0]![0];
      const { what, advice } = raidAdvice(domain, lead);
      const text = `Enemy ${what} inbound`;
      const short = `${what[0]!.toUpperCase()}${what.slice(1)} inbound`;
      const loud = t - this.lastLoud >= I.minGapS;
      if (loud) this.lastLoud = t;
      const first =
        loud && !this.warnedDomain.has(domain === "mixed" ? "ground" : domain);
      if (first) this.warnedDomain.add(domain === "mixed" ? "ground" : domain);
      const id = this.nextId++;
      this.groups.push({
        id,
        ids: g.map((m) => m.id),
        x: cx,
        y: cy,
        t,
        domain,
      });
      const warning: InboundWarning = {
        id,
        domain,
        lead,
        count: g.length,
        ids: g.map((m) => m.id),
        x: cx,
        y: cy,
        text,
        short,
        advice,
        first,
        loud,
        t,
      };
      out.push(warning);
      this.log.push(warning);
    }
    // forget tracked groups whose arrow has expired, and stale memory
    this.groups = this.groups.filter((q) => t - q.t <= I.arrowS);
    if (this.seen.size > 400)
      for (const [id, s] of this.seen)
        if (t - s > I.throttleS) this.seen.delete(id);
    if (this.hitBy.size > 400)
      for (const [id, s] of this.hitBy)
        if (t - s.last > I.engagedS) this.hitBy.delete(id);
    return out;
  }

  /** Hotspots for the groups warned in the last INBOUND.arrowS seconds. */
  hotspots(t: number): Hotspot[] {
    return this.groups
      .filter((g) => t - g.t <= INBOUND.arrowS)
      .map((g) => ({
        key: `i${g.id}`,
        kind: "inbound" as const,
        x: g.x,
        y: g.y,
        heat: 1,
        label: g.domain === "air" ? "Air raid" : "Raid",
        priority: INBOUND_PRIORITY,
      }));
  }
}

// ===================================================================== tempo
