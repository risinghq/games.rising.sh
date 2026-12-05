import { TICK_RATE, UNITS } from "../../sim/balance";
import type { Faction, FxEvent, World } from "../../sim/types";
import { buildingCenter, hqOf } from "../../sim/world";
import {
  FACTIONS,
  isMulti,
  otherSide,
  perSide,
  sidesOf,
} from "../../sim/sides";
import { CalldownCredit } from "../calldown-credit";
import {
  SAMPLE_TICKS,
  type DeathRec,
  type HeroRec,
  type MapRefs,
  type Sample,
  type StrikeRec,
} from "./records";

// ------------------------------------------------------------- recorder ---

/** A chronicle's record at one moment (Chronicle.snapshot), to put back when a replay's seek rewinds the world. */
export interface ChronicleSnapshot {
  samples: Sample[];
  deaths: DeathRec[];
  strikes: StrikeRec[];
  built: Record<Faction, Record<string, number>>;
  firstBuilt: Record<Faction, Record<string, number>>;
  factories: Record<Faction, { total: number; idleRich: number }>;
  out: { faction: Faction; t: number; by: Faction | null }[];
  love: { t: number; x: number; y: number } | null;
  fallen: Record<Faction, HeroRec | null>;
  finished: boolean;
}

export class Chronicle {
  readonly samples: Sample[] = [];
  readonly deaths: DeathRec[] = [];
  /** Every calldown, in order. */
  readonly strikes: StrikeRec[] = [];
  /** Units and buildings completed, per side and kind. */
  readonly built: Record<Faction, Record<string, number>> = perSide(() => ({}));
  /** Game second each building kind was first completed. */
  readonly firstBuilt: Record<Faction, Record<string, number>> = perSide(
    () => ({}),
  );
  /** Goliaths each side started with (Nomads: one each, never "built"). */
  readonly startGoliaths: Record<Faction, number> = perSide(() => 0);
  /** Factory samples: total, and idle while the side could afford a unit. */
  readonly factories: Record<Faction, { total: number; idleRich: number }> =
    perSide(() => ({ total: 0, idleRich: 0 }));
  readonly refs: MapRefs;
  /** The sides playing (a four-player map's four, sim/sides.ts). */
  readonly sides: readonly Faction[];
  /** A free-for-all's knock-outs, in order: who, when (game seconds) and by whom. */
  readonly out: { faction: Faction; t: number; by: Faction | null }[] = [];
  /** Robot Love: when and where two enemy Goliaths fell in love and ended the match in a draw. */
  love: { t: number; x: number; y: number } | null = null;
  /** The best fallen unit per side (living units are checked at the end). */
  private fallen: Record<Faction, HeroRec | null> = perSide(() => null);
  private finished = false;
  private credit: CalldownCredit;

  constructor(private w: World) {
    this.credit = new CalldownCredit(w);
    this.sides = sidesOf(w);
    const hq: MapRefs["hq"] = {};
    for (const f of this.sides) {
      const b = hqOf(w, f);
      if (b) hq[f] = buildingCenter(b);
    }
    this.refs = { width: w.width, height: w.height, hq };
    for (const u of w.units.values())
      if (u.goliath) this.startGoliaths[u.faction]++;
    this.sample();
  }

  private get t(): number {
    return this.w.tick / TICK_RATE;
  }

  /** Call once per sim tick (after step). */
  tick(): void {
    if (this.finished) return;
    if (this.w.tick % SAMPLE_TICKS === 0) this.sample();
  }

  onFx(ev: FxEvent): void {
    if (this.finished) return;
    const by = this.credit.see(ev);
    if (ev.type === "calldown") {
      // (what there was to dodge: every other side's units under it)
      let exposed = 0;
      for (const u of this.w.units.values())
        if (
          u.faction !== ev.faction &&
          Math.hypot(u.x - ev.x, u.y - ev.y) <= ev.radius
        )
          exposed++;
      this.strikes.push({
        id: ev.id,
        t: this.t,
        faction: ev.faction,
        power: ev.power,
        x: ev.x,
        y: ev.y,
        exposed,
        hits: 0,
        units: 0,
        buildings: 0,
        value: 0,
      });
    } else if (ev.type === "calldownImpact") {
      const st = this.strikes.find((s) => s.id === ev.id);
      if (st) st.hits += ev.hits;
    } else if (ev.type === "death") {
      // (a knocked-out side's forces self-destructing are no one's kills: not the story)
      if (this.out.some((o) => o.faction === ev.faction)) return;
      this.deaths.push({
        t: this.t,
        x: ev.x,
        y: ev.y,
        faction: ev.faction,
        unitKind: ev.unitKind,
        buildingKind: ev.buildingKind,
        value: ev.value,
        killerKind: ev.killerKind,
        byBuilding: !by && ev.killerId !== null && ev.killerKind === null,
        power: by?.power ?? null,
        strike: by?.calldownId ?? null,
        by: isMulti(this.w)
          ? (by?.faction ?? ev.by ?? null)
          : otherSide(ev.faction),
      });
      const st = by
        ? this.strikes.find((s) => s.id === by.calldownId)
        : undefined;
      if (st) {
        if (ev.buildingKind) st.buildings++;
        else st.units++;
        st.value += ev.value;
      }
      if (ev.unitKind && ev.kills > 0) {
        const rec: HeroRec = {
          id: ev.id,
          faction: ev.faction,
          kind: ev.unitKind,
          kills: ev.kills,
          rank: ev.rank,
          alive: false,
          diedAt: this.t,
        };
        if (betterHero(rec, this.fallen[ev.faction]))
          this.fallen[ev.faction] = rec;
      }
    } else if (ev.type === "built") {
      const kind =
        this.w.units.get(ev.id)?.kind ?? this.w.buildings.get(ev.id)?.kind;
      if (!kind) return;
      const b = this.built[ev.faction];
      b[kind] = (b[kind] ?? 0) + 1;
      const fb = this.firstBuilt[ev.faction];
      if (fb[kind] === undefined) fb[kind] = this.t;
    } else if (ev.type === "love") {
      this.love = { t: this.t, x: ev.x, y: ev.y };
    } else if (ev.type === "eliminated") {
      this.out.push({ faction: ev.faction, t: this.t, by: ev.by });
    }
  }

  sample(): void {
    const w = this.w;
    const army = perSide(() => 0);
    const harvesters = perSide(() => 0);
    for (const u of w.units.values()) {
      if (u.kind === "harvester") harvesters[u.faction]++;
      else
        army[u.faction] +=
          (UNITS[u.kind].cost * Math.max(0, u.hp)) / UNITS[u.kind].hp;
      // squads riding in a Condor still count toward the army
      for (const p of u.passengers ?? [])
        army[p.faction] +=
          (UNITS[p.kind].cost * Math.max(0, p.hp)) / UNITS[p.kind].hp;
    }
    for (const b of w.buildings.values()) {
      // (no Gantry: it builds one Goliath at a time and idles between them by design)
      if (
        b.kind !== "fab-plant" &&
        b.kind !== "airpad" &&
        b.kind !== "assembly-bay"
      )
        continue;
      const fc = this.factories[b.faction];
      fc.total++;
      if (b.queue.length === 0 && w.factions[b.faction].scrap >= 150)
        fc.idleRich++;
    }
    const s: Sample = {
      t: this.t,
      army,
      bank: perSide((f) => Math.floor(w.factions[f].scrap)),
      harvesters,
    };
    const last = this.samples[this.samples.length - 1];
    if (last && last.t === s.t) this.samples[this.samples.length - 1] = s;
    else this.samples.push(s);
  }

  /** Close the record when the match ends (idempotent): a final sample. */
  finish(): void {
    if (this.finished) return;
    this.sample();
    this.finished = true;
  }

  /** The record so far (a copy), to put back with restore() when a replay rewinds the world to this tick. */
  snapshot(): ChronicleSnapshot {
    return structuredClone({
      samples: this.samples,
      deaths: this.deaths,
      strikes: this.strikes,
      built: this.built,
      firstBuilt: this.firstBuilt,
      factories: this.factories,
      out: this.out,
      love: this.love,
      fallen: this.fallen,
      finished: this.finished,
    });
  }

  /**
   * Back to a snapshot, in place (the report and the scene hold this
   * chronicle): a replay's seek put the world back to that tick, and what
   * was recorded after it is played, and recorded, again.
   */
  restore(snap: ChronicleSnapshot): void {
    const s = structuredClone(snap);
    const refill = <T>(a: T[], from: T[]) => {
      a.length = 0;
      for (const x of from) a.push(x);
    };
    refill(this.samples, s.samples);
    refill(this.deaths, s.deaths);
    refill(this.strikes, s.strikes);
    refill(this.out, s.out);
    for (const f of FACTIONS) {
      this.built[f] = s.built[f];
      this.firstBuilt[f] = s.firstBuilt[f];
      this.factories[f] = s.factories[f];
    }
    this.love = s.love;
    this.fallen = s.fallen;
    this.finished = s.finished;
  }

  /** The best unit per side by kills, fallen or alive. */
  mvp(): Record<Faction, HeroRec | null> {
    const best: Record<Faction, HeroRec | null> = { ...this.fallen };
    // (squads riding in a Condor are off the field, but very much alive)
    for (const u of this.w.units.values())
      for (const x of u.passengers?.length ? [u, ...u.passengers] : [u]) {
        if (x.kills <= 0) continue;
        const rec: HeroRec = {
          id: x.id,
          faction: x.faction,
          kind: x.kind,
          kills: x.kills,
          rank: x.rank,
          alive: true,
          diedAt: null,
        };
        if (betterHero(rec, best[x.faction])) best[x.faction] = rec;
      }
    return best;
  }
}

/** More kills wins; then higher rank; then the survivor. */
function betterHero(a: HeroRec, b: HeroRec | null): boolean {
  if (!b) return true;
  if (a.kills !== b.kills) return a.kills > b.kills;
  if (a.rank !== b.rank) return a.rank > b.rank;
  return a.alive && !b.alive;
}

const chronicles = new WeakMap<World, Chronicle>();

/** The match's chronicle (created on first use, at match start). */
export function chronicleOf(w: World): Chronicle {
  let c = chronicles.get(w);
  if (!c) chronicles.set(w, (c = new Chronicle(w)));
  return c;
}
