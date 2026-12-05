import { dispatch, type Handlers } from "@rising/sim-kit";
import { BUILDINGS } from "../../sim/balance";
import { isAnchored } from "../../sim/goliath";
import type { Faction, FxEvent, World } from "../../sim/types";
import { CalldownCredit } from "../calldown-credit";
import { SIDE_NAME } from "../side-style";

export const HEAT = {
  /** Heat is bucketed into square cells this many tiles wide. */
  cell: 6,
  /** Heat left after one second (exponential decay). */
  decayPerS: 0.85,
  /** Heat added per event. */
  heat: {
    hitHq: 0.6,
    hitBuilding: 0.45,
    hitHarvester: 0.45,
    hitUnit: 0.35,
    ownShot: 0.2,
    ownDeath: 0.6,
    kill: 0.4,
  },
  /** A cluster of cells is a hotspot once its heat passes this. */
  hot: 1,
  /** Cells colder than this are ignored when clustering. */
  warm: 0.15,
  /** Hotspots closer than this (tiles) merge into one. */
  mergeTiles: 8,
  /** Edge arrows shown at most. */
  maxArrows: 3,
} as const;

/** What a hotspot is about. */
type HotKind = "defend" | "attack" | "inbound" | "fight";

export interface Hotspot {
  /** Stable-ish id (cell key or inbound group id), for DOM reuse. */
  key: string;
  kind: HotKind;
  /** Heat-weighted centre, tiles. */
  x: number;
  y: number;
  heat: number;
  /** Short arrow label: "HQ!", "Base", "Harvesters", "Units", "Attack", "Air raid"… */
  label: string;
  /** Sort key: higher is more urgent. */
  priority: number;
}

/** Victim classes, most important last: index = class. */
const CLASS_LABEL = ["Attack", "Units", "Harvesters", "Base", "HQ!"] as const;
/** Arrow priority per class (inbound sits between harvesters and base). */
const CLASS_PRIORITY = [10, 20, 30, 50, 60] as const;

interface Cell {
  /** Decaying heat per class: 0 = own attack, 1 units, 2 harvesters, 3 buildings, 4 HQ. */
  byClass: number[];
  /** Decaying heat-weighted position sums. */
  sx: number;
  sy: number;
  w: number;
  /** Whose HQ was hit here (spectators: "Red HQ"). */
  hq?: Faction;
}

interface HeatHooks {
  world: World;
  player: Faction;
  spectator: boolean;
}

/**
 * Where the action is. Each tick's hits on the player's things (and shots
 * fired by the player's units and turrets) heat up 6×6-tile cells that cool
 * by 15% a second; warm neighbouring cells cluster, and a cluster hotter
 * than 1 is a hotspot. Spectators: every hit on either side counts.
 */
export class HeatMap {
  private cells = new Map<number, Cell>();
  private t = 0;
  /** Calldown kills are credited to the firing HQ: they must not heat up our own base. */
  private credit: CalldownCredit;

  constructor(private h: HeatHooks) {
    this.credit = new CalldownCredit(h.world);
  }

  /** Feed one tick's events at sim time `t`. */
  events(fx: readonly FxEvent[], t: number): void {
    const dt = Math.max(0, t - this.t);
    this.t = t;
    if (dt > 0) this.decay(Math.pow(HEAT.decayPerS, dt));
    for (const ev of fx) dispatch(this.on, ev, this.credit.see(ev) !== null);
  }

  /** Each handler also gets whether the event was a calldown's own strike. */
  private readonly on: Handlers<FxEvent, [boolean]> = {
    hit: (ev) => {
      const { world: w, player, spectator } = this.h;
      if (!spectator && ev.faction !== player) return;
      const H = HEAT.heat;
      let cls: number;
      let heat: number;
      if (ev.building) {
        const hq = w.buildings.get(ev.id)?.kind === "hq";
        cls = hq ? 4 : 3;
        heat = hq ? H.hitHq : H.hitBuilding;
      } else {
        const u = w.units.get(ev.id);
        const harv = u?.kind === "harvester";
        // (an anchored Goliath is a base: its arrow says so)
        const base = !!u?.goliath && isAnchored(u);
        cls = base ? 3 : harv ? 2 : 1;
        heat = base ? H.hitBuilding : harv ? H.hitHarvester : H.hitUnit;
      }
      this.add(ev.x, ev.y, cls, heat, cls === 4 ? ev.faction : undefined);
    },
    shot: (ev) => {
      const { world: w, player, spectator } = this.h;
      if (spectator) return;
      const src = w.units.get(ev.sourceId) ?? w.buildings.get(ev.sourceId);
      if (!src || src.faction !== player) return;
      // heat where our shooter is (we always know that), not at a target in the fog
      this.add(ev.x, ev.y, 0, HEAT.heat.ownShot);
    },
    death: (ev, strike) => {
      const { world: w, player, spectator } = this.h;
      if (spectator || !ev.unitKind) return;
      const H = HEAT.heat;
      if (ev.faction === player) {
        this.add(ev.x, ev.y, ev.unitKind === "harvester" ? 2 : 1, H.ownDeath);
        return;
      }
      // (our calldown's kills: we aimed it, so no "Attack" arrow — and never one at our own HQ)
      if (ev.killerId === null || strike) return;
      // a kill heats up where our killer stands (the victim may have been in the fog)
      const ku = w.units.get(ev.killerId);
      const kb = ku ? undefined : w.buildings.get(ev.killerId);
      if (ku?.faction === player) this.add(ku.x, ku.y, 0, H.kill);
      else if (kb?.faction === player) {
        const s = BUILDINGS[kb.kind].size / 2;
        this.add(kb.tx + s, kb.ty + s, 0, H.kill);
      }
    },
  };

  private add(
    x: number,
    y: number,
    cls: number,
    heat: number,
    hq?: Faction,
  ): void {
    const C = HEAT.cell;
    const cx = Math.floor(x / C);
    const cy = Math.floor(y / C);
    const key = cy * 4096 + cx;
    let c = this.cells.get(key);
    if (!c) {
      c = { byClass: [0, 0, 0, 0, 0], sx: 0, sy: 0, w: 0 };
      this.cells.set(key, c);
    }
    c.byClass[cls]! += heat;
    if (hq) c.hq = hq;
    c.sx += x * heat;
    c.sy += y * heat;
    c.w += heat;
  }

  private decay(k: number): void {
    for (const [key, c] of this.cells) {
      for (let i = 0; i < 5; i++) c.byClass[i]! *= k;
      c.sx *= k;
      c.sy *= k;
      c.w *= k;
      if (c.w < 0.02) this.cells.delete(key);
    }
  }

  /** Total heat of the cell holding (x, y) (debug/tests). */
  heatAt(x: number, y: number): number {
    const C = HEAT.cell;
    return this.cells.get(Math.floor(y / C) * 4096 + Math.floor(x / C))?.w ?? 0;
  }

  /** All current hotspots, most urgent first. */
  hotspots(): Hotspot[] {
    const warm = [...this.cells.entries()]
      .filter(([, c]) => c.w >= HEAT.warm)
      .sort((a, b) => b[1].w - a[1].w);
    type Cluster = {
      key: number;
      byClass: number[];
      sx: number;
      sy: number;
      w: number;
      hq?: Faction;
    };
    const clusters: Cluster[] = [];
    for (const [key, c] of warm) {
      const x = c.sx / c.w;
      const y = c.sy / c.w;
      const into = clusters.find(
        (k) => Math.hypot(k.sx / k.w - x, k.sy / k.w - y) <= HEAT.mergeTiles,
      );
      if (into) {
        for (let i = 0; i < 5; i++) into.byClass[i]! += c.byClass[i]!;
        into.sx += c.sx;
        into.sy += c.sy;
        into.w += c.w;
        into.hq ??= c.hq;
      } else
        clusters.push({
          key,
          byClass: [...c.byClass],
          sx: c.sx,
          sy: c.sy,
          w: c.w,
          hq: c.hq,
        });
    }
    const out: Hotspot[] = [];
    for (const k of clusters) {
      if (k.w < HEAT.hot) continue;
      // the most important thing being hit names it (a token hit doesn't count)
      let cls = 0;
      for (let i = 4; i >= 1; i--)
        if (k.byClass[i]! >= 0.3) {
          cls = i;
          break;
        }
      const spectator = this.h.spectator;
      const kind: HotKind = spectator ? "fight" : cls > 0 ? "defend" : "attack";
      out.push({
        key: `c${k.key}`,
        kind,
        x: k.sx / k.w,
        y: k.sy / k.w,
        heat: k.w,
        label: spectator
          ? cls === 4
            ? `${k.hq ? SIDE_NAME[k.hq] : "Blue"} HQ`
            : "Fight"
          : CLASS_LABEL[cls]!,
        priority: CLASS_PRIORITY[cls]! + Math.min(9, k.w),
      });
    }
    return out.sort((a, b) => b.priority - a.priority);
  }
}

/**
 * Merge inbound-group hotspots into the heat hotspots (a raid that is
 * already hitting something shows as that fight), most urgent first.
 */
export function mergeHotspots(heat: Hotspot[], inbound: Hotspot[]): Hotspot[] {
  const out = [...heat];
  for (const ib of inbound)
    if (
      !heat.some(
        (h) =>
          h.kind !== "attack" &&
          Math.hypot(h.x - ib.x, h.y - ib.y) <= HEAT.mergeTiles,
      )
    )
      out.push(ib);
  return out.sort((a, b) => b.priority - a.priority);
}

// =================================================================== inbound
