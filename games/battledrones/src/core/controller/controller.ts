import { BUILDINGS, TICK_RATE, UNITS } from "../../sim/balance";
import { anchorBlocker, canWalk } from "../../sim/goliath";
import { placementBlocker, snapPlacement } from "../../sim/placement";
import {
  POWER_NAMES,
  powerBlocker,
  powerCost,
  powerStatus,
  type PowerStatus,
} from "../../sim/powers";
import { carrierOf } from "../../sim/transport";
import type {
  BuildingKind,
  Command,
  PowerKind,
  Unit,
  World,
} from "../../sim/types";
import { isResource, tileIndex } from "../../sim/world";
import { engageable } from "../../sim/combat";
import { Squads } from "../squads";
import { PLAYER, isArmyUnit, isRooted, inReachFromHere } from "./side";
import { isProducer, type BuildView } from "./build-view";
import { Airlift } from "./airlift";
import { PlayerOrders } from "./order-queue";
import type { OrdersAhead } from "./orders-ahead";
import type { TapHit } from "./hit-test";

type EnemyHit = Extract<TapHit, { kind: "enemy" }>;

/**
 * What the player's last tap did, for on-map feedback markers: "board" —
 * squads were sent to climb into a Condor (or two Condors to hook onto a
 * Goliath); "drop" — loaded Condors were sent to put their squads down (a
 * long-press on the map, or the Unload chip), or a lift to set its Goliath
 * down; "anchor" — Goliaths were told to dig in or pack up.
 */
export type TapFeedback = {
  kind:
    | "move"
    | "attack"
    | "harvest"
    | "rally"
    | "place"
    | "board"
    | "drop"
    | "anchor";
  x: number;
  y: number;
} | null;

/**
 * Bridges input/HUD and the sim: owns the player's selection, the command
 * queue drained each sim tick, and building-placement mode.
 */
export class Controller {
  selectedUnits = new Set<number>();
  selectedBuilding: number | null = null;
  /** When set, taps place this building instead of commanding. */
  placing: BuildingKind | null = null;
  /** Next ground tap issues a plain move (retreat) instead of attack-move. */
  forceMove = false;
  /** Debug: render fog of war (display-only — the sim always keeps fog). */
  showFog = true;
  /** Spectator (AI vs AI): taps may inspect but never command. */
  spectator = false;
  paused = false;
  lastFeedback: TapFeedback = null;
  /** Where the placement ghost sits (top-left tile) while placing. */
  placeAt: { tx: number; ty: number } | null = null;
  /** A placement attempt that failed, for the ghost shake (the scene consumes it). */
  denied: { reason: string; tx: number; ty: number } | null = null;
  /** A short note about the last order ("Condor full"), for the HUD ticker (the scene consumes it). */
  tip: string | null = null;
  /** Three saved control groups (squad chips, keys 1–3). */
  readonly squads = new Squads(PLAYER);
  /** No new orders (a sound duel's resign is on its way). */
  locked = false;

  private readonly orders = new PlayerOrders();
  private readonly airlift = new Airlift(this);

  constructor(public world: World) {}

  drainCommands(): Command[] {
    return this.orders.drain(this.world.tick);
  }

  enqueue(cmd: Command): void {
    if (this.spectator || this.locked) return;
    this.orders.push(cmd);
  }

  trackInFlight(): void {
    this.orders.trackInFlight();
  }

  get inFlight(): Command[] | null {
    return this.orders.inFlight;
  }

  landed(applied: readonly Command[]): void {
    this.orders.landed(applied);
  }

  settled(through: number): void {
    this.orders.settled(through);
  }

  dropInFlight(): void {
    this.orders.dropInFlight();
  }

  view(): BuildView {
    return this.orders.view(this.world);
  }

  ahead(): OrdersAhead {
    return this.orders.ahead(this.world);
  }

  onIsland(tx: number, ty: number): boolean {
    return this.airlift.onIsland(tx, ty);
  }

  loadedSelected(): Unit[] {
    return this.airlift.loadedSelected();
  }

  aboardSelected(): number {
    return this.airlift.aboardSelected();
  }

  unloadSelected(): boolean {
    return this.airlift.unloadSelected();
  }

  dropAt(wx: number, wy: number): boolean {
    return this.airlift.dropAt(wx, wy);
  }

  liftsSelected(): Unit[] {
    return this.airlift.liftsSelected();
  }

  liftMembers(): Set<number> {
    return this.airlift.liftMembers();
  }

  boardTap(id: number): boolean {
    return this.airlift.boardTap(id);
  }

  /**
   * Drop selection entries for units that no longer exist. A squad that just
   * climbed into a Condor hands its place to the craft, so the selection
   * that loaded it can fly it and drop it next.
   */
  prune(): void {
    let gone: number[] | null = null;
    for (const id of this.selectedUnits)
      if (!this.world.units.has(id)) (gone ??= []).push(id);
    for (const id of gone ?? []) {
      this.selectedUnits.delete(id);
      const c = carrierOf(this.world, id);
      if (c) this.selectedUnits.add(c.id);
    }
    if (
      this.selectedBuilding !== null &&
      !this.world.buildings.has(this.selectedBuilding)
    )
      this.selectedBuilding = null;
    this.airlift.firePending();
    if (
      this.placing &&
      this.world.factions[PLAYER].pending?.kind !== this.placing
    )
      this.placing = null;
    if (!this.placing) this.placeAt = null;
    this.squads.prune(this.world);
  }

  selectUnits(ids: number[]): void {
    this.selectedUnits = new Set(ids);
    this.selectedBuilding = null;
    this.forceMove = false;
  }

  clearSelection(): void {
    this.selectedUnits.clear();
    this.selectedBuilding = null;
    this.forceMove = false;
  }

  /** Shift+drag: add the boxed units to the selection (a building selected gives way; an armed Move only survives). */
  addUnits(ids: number[]): void {
    this.selectedBuilding = null;
    if (ids.every((id) => this.selectedUnits.has(id))) return; // nothing new: quiet
    // adding makes a fresh selection set, so the voices answer
    this.selectedUnits = new Set([...this.selectedUnits, ...ids]);
  }

  /** Shift+click: add a unit to the selection, or take it out if it's already in. */
  toggleUnit(id: number): void {
    this.selectedBuilding = null;
    if (this.selectedUnits.delete(id)) return; // taken out quietly
    // adding makes a fresh selection set, so the voices answer
    this.selectedUnits = new Set([...this.selectedUnits, id]);
  }

  /** The combat units ⚔ Select army grabs: every one the player owns but anchored Goliaths (they stay put). */
  armyIds(): number[] {
    const a = this.ahead();
    return [...this.world.units.values()]
      .filter((u) => isArmyUnit(u) && !isRooted(a.unit(u)))
      .map((u) => u.id);
  }

  /** Select every combat unit the player owns (anchored Goliaths aside). */
  selectArmy(): void {
    this.selectUnits(this.armyIds());
  }

  /**
   * Combat units with no orders (sitting at home, or done with their last
   * order). A Goliath dug in, digging in, packing up or on a lift is busy,
   * not idle.
   */
  idleArmy(): number[] {
    const a = this.ahead();
    return [...this.world.units.values()]
      .filter((u) => {
        const now = a.unit(u);
        return isArmyUnit(u) && now.order.type === "idle" && canWalk(now);
      })
      .map((u) => u.id);
  }

  /** Save the current unit selection as squad i. Returns how many were saved. */
  assignSquad(i: number): number {
    return this.squads.assign(i, this.selectedUnits, this.world);
  }

  /** Select squad i's living members. Returns how many. */
  selectSquad(i: number): number {
    const ids = this.squads.ids(i, this.world);
    if (ids.length > 0) this.selectUnits(ids);
    return ids.length;
  }

  // ----------------------------------------------------------- placement --

  /** Why the ghost can't be built where it sits, or null when it can. */
  placementProblem(): string | null {
    if (!this.placing || !this.placeAt) return null;
    return placementBlocker(
      this.world,
      PLAYER,
      this.placing,
      this.placeAt.tx,
      this.placeAt.ty,
    );
  }

  /** Move the ghost to (tx, ty), nudged onto a valid spot a tile away if that's all it takes. */
  movePlacement(tx: number, ty: number, snap = true): void {
    if (!this.placing) return;
    this.placeAt = snap
      ? snapPlacement(this.world, PLAYER, this.placing, tx, ty)
      : { tx, ty };
  }

  /** Build the ghost where it sits. On failure, records why in `denied`. */
  commitPlacement(): boolean {
    const kind = this.placing;
    const at = this.placeAt;
    if (!kind || !at || this.spectator) return false;
    const why = placementBlocker(this.world, PLAYER, kind, at.tx, at.ty);
    if (why) {
      this.denied = { reason: why, tx: at.tx, ty: at.ty };
      return false;
    }
    const size = BUILDINGS[kind].size;
    this.enqueue({
      type: "placeBuilding",
      faction: PLAYER,
      tx: at.tx,
      ty: at.ty,
    });
    this.placing = null;
    this.placeAt = null;
    this.lastFeedback = {
      kind: "place",
      x: at.tx + size / 2,
      y: at.ty + size / 2,
    };
    return true;
  }

  /** Player tapped world position (wx, wy in tile units); `toggle` (Shift) adds or removes a tapped unit. */
  tapWorld(wx: number, wy: number, hit: TapHit, toggle = false): void {
    this.lastFeedback = null;
    this.airlift.cancelPendingDrop();
    if (this.spectator) this.inspectTap(hit);
    else if (this.placing) this.placeTap(this.placing, wx, wy);
    else if (hit.kind === "ownUnit") this.unitTap(hit.id, toggle);
    else this.targetTap(wx, wy, hit);
  }

  /** A spectator's tap: inspection only, selecting shows rings and health, orders are forbidden. */
  private inspectTap(hit: TapHit): void {
    if (hit.kind === "ownUnit" || hit.kind === "enemy")
      this.selectUnits(this.world.units.has(hit.id) ? [hit.id] : []);
    else this.clearSelection();
  }

  /** One-click placement (mouse): the ghost goes where you click and builds if it can. */
  private placeTap(kind: BuildingKind, wx: number, wy: number): void {
    const size = BUILDINGS[kind].size;
    this.placeAt = {
      tx: Math.round(wx - size / 2),
      ty: Math.round(wy - size / 2),
    };
    this.commitPlacement();
  }

  private unitTap(id: number, toggle: boolean): void {
    if (toggle) this.toggleUnit(id);
    else if (!this.boardTap(id)) this.selectUnits([id]);
  }

  /** A tap on a building, an enemy or the ground. */
  private targetTap(wx: number, wy: number, hit: TapHit): void {
    // (a building being sold is gone: a tap there is a tap on the ground)
    const sold = hit.kind === "ownBuilding" && this.ahead().sold(hit.id);
    const some = this.selectedUnits.size > 0;
    // with units selected, tapping our own building just moves them there
    if (hit.kind === "ownBuilding" && !sold && !some) {
      this.selectedBuilding = hit.id;
      return;
    }
    if (hit.kind === "enemy" && (!some || this.attackTap(wx, wy, hit))) return;
    this.groundTap(wx, wy);
  }

  /**
   * The selection attacks the tapped enemy. False when none of it can reach the
   * enemy: the tap is then a tap on the ground there (an island drop, or a tip).
   */
  private attackTap(wx: number, wy: number, hit: EnemyHit): boolean {
    const lifting = this.liftMembers();
    const attackers = this.attackersOf(hit, lifting);
    if (attackers.length === 0) {
      // only anchored Goliaths, and it's beyond their guns: they stay dug in (no rally point at the enemy)
      if (![...this.selectedUnits].every((id) => this.rooted(id))) return false;
      this.rootTip("Out of reach: pack up first (G) to go after it");
      return true;
    }
    this.enqueue({
      type: "attack",
      faction: PLAYER,
      unitIds: attackers,
      targetId: hit.id,
    });
    // loaded Condors in the group drop their troops onto an island enemy's island
    const drop = this.onIsland(Math.floor(wx), Math.floor(wy))
      ? this.loadedSelected().map((u) => u.id)
      : [];
    if (drop.length > 0)
      this.enqueue({
        type: "unload",
        faction: PLAYER,
        unitIds: drop,
        x: wx,
        y: wy,
      });
    // a lift in the group flies along; an anchored Goliath that can't reach it stays dug in
    this.airlift.orderLifts(wx, wy, false);
    const others = [...this.selectedUnits].filter(
      (id) =>
        !attackers.includes(id) &&
        !drop.includes(id) &&
        !lifting.has(id) &&
        !this.rooted(id),
    );
    if (others.length > 0)
      this.enqueue({
        type: "move",
        faction: PLAYER,
        unitIds: others,
        x: wx,
        y: wy,
      });
    this.lastFeedback = {
      kind: drop.length > 0 ? "drop" : "attack",
      x: wx,
      y: wy,
    };
    return true;
  }

  /** Selected units that can get in range of the enemy (not a tank at an enemy on an island; not a Goliath on a lift). */
  private attackersOf(hit: EnemyHit, lifting: Set<number>): number[] {
    const w = this.world;
    const a = this.ahead();
    return this.selectedAttackers(hit.targetsAir).filter((id) => {
      const u = w.units.get(id);
      return (
        !!u &&
        !lifting.has(id) &&
        (isRooted(a.unit(u))
          ? inReachFromHere(w, u, hit.id)
          : engageable(w, u, hit.id))
      );
    });
  }

  private groundTap(wx: number, wy: number): void {
    if (this.selectedUnits.size === 0) {
      this.rallyTap(wx, wy);
      return;
    }
    const tx = Math.floor(wx);
    const ty = Math.floor(wy);
    // an island only a Condor reaches: a tap on it with loaded Condors selected drops their troops
    // there (no hidden long-press for the island map's main move); anything else gets told why not
    if (this.onIsland(tx, ty)) {
      if (this.dropAt(wx, wy)) return;
      if (this.airlift.promiseDrop(wx, wy)) return;
      this.airlift.explainIsland(tx, ty);
    }
    this.moveSelection(wx, wy);
  }

  /** The selection goes to (wx, wy); a lift flies there and hovers (one still hooking on goes once it is up). */
  private moveSelection(wx: number, wy: number): void {
    const w = this.world;
    const lifting = this.airlift.orderLifts(wx, wy, false);
    const all = [...this.selectedUnits].filter(
      (id) => w.units.has(id) && !lifting.has(id),
    );
    // anchored Goliaths stay dug in (a move would pack them up): on their own they
    // take a rally point for the squads they train, in a group the rest go without them
    const rooted = all.filter((id) => this.rooted(id));
    const ids = all.filter((id) => !rooted.includes(id));
    if (rooted.length > 0 && ids.length === 0 && lifting.size === 0) {
      this.rallyRooted(rooted, wx, wy);
      return;
    }
    if (rooted.length > 0)
      this.rootTip(
        `${rooted.length > 1 ? "Anchored Goliaths stay" : "The anchored Goliath stays"} put: pack up first (G)`,
      );
    this.driveTo(ids, wx, wy);
    this.forceMove = false;
  }

  private rallyRooted(rooted: number[], wx: number, wy: number): void {
    for (const id of rooted)
      this.enqueue({
        type: "rally",
        faction: PLAYER,
        buildingId: id,
        x: wx,
        y: wy,
      });
    this.lastFeedback = { kind: "rally", x: wx, y: wy };
    this.forceMove = false;
    this.rootTip("Rally point set: pack up first (G) to move the Goliath");
  }

  /** Harvesters harvest a tapped resource and otherwise just drive (they have no guns to stop for); the rest attack-move. */
  private driveTo(ids: number[], wx: number, wy: number): void {
    const w = this.world;
    const harvesters = ids.filter(
      (id) => w.units.get(id)!.kind === "harvester",
    );
    const rest = ids.filter((id) => w.units.get(id)!.kind !== "harvester");
    const tx = Math.floor(wx);
    const ty = Math.floor(wy);
    const harvest =
      harvesters.length > 0 &&
      tx >= 0 &&
      ty >= 0 &&
      tx < w.width &&
      ty < w.height &&
      isResource(w, tileIndex(w, tx, ty));
    if (harvesters.length > 0)
      this.enqueue({
        type: harvest ? "harvest" : "move",
        faction: PLAYER,
        unitIds: harvesters,
        x: wx,
        y: wy,
      });
    const type = this.forceMove ? "move" : "attackMove";
    if (rest.length > 0)
      this.enqueue({ type, faction: PLAYER, unitIds: rest, x: wx, y: wy });
    this.lastFeedback = { kind: harvest ? "harvest" : "move", x: wx, y: wy };
  }

  /** With a producer selected, a ground tap sets its rally point; with any other building it deselects. */
  private rallyTap(wx: number, wy: number): void {
    if (this.selectedBuilding === null) return;
    const b = this.world.buildings.get(this.selectedBuilding);
    if (b && isProducer(b.kind)) {
      this.enqueue({
        type: "rally",
        faction: PLAYER,
        buildingId: this.selectedBuilding,
        x: wx,
        y: wy,
      });
      this.lastFeedback = { kind: "rally", x: wx, y: wy };
    } else this.clearSelection();
  }

  /** ■ Stop: the selection halts (a lift hovers; one still hooking on is called off). */
  stopSelected(): void {
    if (this.selectedUnits.size === 0) return;
    this.airlift.cancelPendingLifts();
    this.enqueue({
      type: "stop",
      faction: PLAYER,
      unitIds: [...this.selectedUnits],
    });
  }

  /** Is unit `id` an anchored Goliath (or one digging in)? */
  private rooted(id: number): boolean {
    const u = this.world.units.get(id);
    return !!u && isRooted(this.ahead().unit(u));
  }

  private rootTipped = -1e9;

  /** Tell the player an anchored Goliath didn't move (now and then: it's the same lesson every time). */
  private rootTip(msg: string): void {
    const now = this.world.tick;
    if (now - this.rootTipped < 20 * TICK_RATE) return;
    this.rootTipped = now;
    this.tip = msg;
  }

  // ------------------------------------------------------------- Goliaths --

  /** The player's selected Goliaths standing on the ground (not hooked onto Condors or carried), as ahead() has them. */
  goliathsSelected(): Unit[] {
    return this.selectedOwn().filter((u) => !!u.goliath && !u.goliath.lift);
  }

  /**
   * The ⚓ chip and the G key: the selected walking Goliaths dig in where they
   * stand (those the ground takes); with none walking, the anchored ones (and
   * any still digging in) pack up. When no walking one can anchor there,
   * `tip` says why (sim/goliath.ts anchorBlocker). Returns what it ordered.
   */
  toggleAnchor(): "anchor" | "packUp" | null {
    if (this.spectator) return null;
    const gs = this.goliathsSelected();
    const walking = gs.filter((g) => g.goliath!.mode === "walking");
    let ids: number[];
    let what: "anchor" | "packUp";
    if (walking.length > 0) {
      const ok = walking.filter((g) => !anchorBlocker(this.world, g));
      if (ok.length === 0) {
        this.tip = `Can't anchor here: ${anchorBlocker(this.world, walking[0]!)!.toLowerCase()}`;
        return null;
      }
      ids = ok.map((g) => g.id);
      what = "anchor";
    } else {
      ids = gs.filter(isRooted).map((g) => g.id);
      if (ids.length === 0) return null;
      what = "packUp";
    }
    this.enqueue({ type: what, faction: PLAYER, unitIds: ids });
    const at = this.world.units.get(ids[0]!)!;
    this.lastFeedback = { kind: "anchor", x: at.x, y: at.y };
    return what;
  }

  /** The player's own selected units on the field, as ahead() has them (the orders on their way applied). */
  selectedOwn(): Unit[] {
    const a = this.ahead();
    const out: Unit[] = [];
    for (const id of this.selectedUnits) {
      const u = this.world.units.get(id);
      if (u && u.faction === PLAYER) out.push(a.unit(u));
    }
    return out;
  }

  sellSelected(): void {
    if (this.selectedBuilding !== null)
      this.enqueue({
        type: "sell",
        faction: PLAYER,
        buildingId: this.selectedBuilding,
      });
    this.selectedBuilding = null;
  }

  // -------------------------------------------------------------- powers --

  /** The player's Command meter, less the calldowns on their way (ahead()). */
  powerMeter(): number {
    let m = this.world.powers.meter[PLAYER];
    for (const p of this.ahead().fired) m -= powerCost(p);
    return m;
  }

  /**
   * Power `p` as the power panel shows it (sim/powers.ts powerStatus), the
   * calldowns on their way counted as fired: the meter paid, and a power
   * fired cooling down from the start (its cooldown starts as it lands).
   */
  powerStatus(p: PowerKind): PowerStatus {
    const st = powerStatus(this.world, PLAYER, p);
    const fired = this.ahead().fired;
    if (fired.length === 0) return st;
    const cooldown =
      st.locked > 0 ? 0 : fired.includes(p) ? st.cooldownTotal : st.cooldown;
    const charge =
      st.cost === 0 ? 1 : Math.min(1, Math.max(0, this.powerMeter()) / st.cost);
    return {
      ...st,
      cooldown,
      charge,
      ready: st.ready && cooldown === 0 && charge >= 1,
    };
  }

  /** Why power `p` can't be fired now (sim/powers.ts powerBlocker, with powerStatus's calldowns on their way), or null. */
  powerBlocker(p: PowerKind): string | null {
    const why = powerBlocker(this.world, PLAYER, p);
    if (why || this.ahead().fired.length === 0) return why;
    const st = this.powerStatus(p);
    if (st.cooldown > 0)
      return `${POWER_NAMES[p]} recharging: ${Math.ceil(st.cooldown / TICK_RATE)} s`;
    if (st.charge < 1)
      return `${POWER_NAMES[p]} needs ${st.cost} charge (${Math.floor(this.powerMeter())})`;
    return null;
  }

  /** Selected units able to shoot at the given domain (air or ground). */
  private selectedAttackers(air: boolean): number[] {
    const out: number[] = [];
    for (const id of this.selectedUnits) {
      const u = this.world.units.get(id);
      if (!u) continue;
      const t = UNITS[u.kind].targets;
      if (t === "both" || t === (air ? "air" : "ground")) out.push(id);
    }
    return out;
  }
}
