import { UNITS } from "../../sim/balance";
import { isInfantry, isTransport } from "../../sim/infantry";
import { canCarry, liftBlocker } from "../../sim/lift";
import { freeSeats, isLoaded } from "../../sim/transport";
import type { Command, Unit, World } from "../../sim/types";
import { moveClassOf, onHomeLand, regionAt } from "../../sim/world";
import type { OrdersAhead } from "./orders-ahead";
import { isRooted, PLAYER } from "./side";
import type { TapFeedback } from "./controller";
import { pointDist } from "./points";

/** What Airlift reads and writes of the Controller that owns it. */
export interface AirliftHost {
  readonly world: World;
  readonly spectator: boolean;
  readonly placing: unknown;
  forceMove: boolean;
  tip: string | null;
  lastFeedback: TapFeedback;
  enqueue(cmd: Command): void;
  ahead(): OrdersAhead;
  selectedOwn(): Unit[];
  selectUnits(ids: number[]): void;
}

/**
 * Everything that moves units through the air or across the sea: loading and
 * dropping squads by Condor, lifting a Goliath with two of them, and
 * reaching islands. Its orders go through the host Controller's queue.
 */
export class Airlift {
  constructor(private readonly host: AirliftHost) {}

  private tipped = -1e9;

  /** Is tile (tx, ty) island ground, cut off from our base by the sea (an island map only)? */
  onIsland(tx: number, ty: number): boolean {
    const w = this.host.world;
    return (
      !!w.rules?.islands &&
      regionAt(w, tx, ty, "foot") > 0 &&
      !onHomeLand(w, PLAYER, tx, ty)
    );
  }

  /** A tap on an island while squads were boarding: those Condors drop there once loaded (see prune). */
  private pendingDrop: { carriers: number[]; x: number; y: number } | null =
    null;

  /** A new order replaces a drop still waiting on boarders. */
  cancelPendingDrop(): void {
    this.pendingDrop = null;
  }

  /** A tap on an island while selected squads are still walking to a Condor: keep them boarding, and drop them there once aboard. False when none are. */
  promiseDrop(wx: number, wy: number): boolean {
    const carriers = new Set<number>();
    for (const u of this.host.selectedOwn())
      if (u.order.type === "board") carriers.add(u.order.carrierId);
    if (carriers.size === 0) return false;
    this.pendingDrop = { carriers: [...carriers], x: wx, y: wy };
    this.host.tip = "Boarding: they'll drop there once they're aboard";
    this.host.lastFeedback = { kind: "drop", x: wx, y: wy };
    return true;
  }

  /** A tap on an island nobody selected can reach: say how islands are reached. */
  explainIsland(tx: number, ty: number): void {
    if (!this.someoneReaches(tx, ty)) this.islandTip();
  }

  /** Can any selected unit get to tile (tx, ty) itself (aircraft, or ground in its own region)? */
  private someoneReaches(tx: number, ty: number): boolean {
    const w = this.host.world;
    return this.host.selectedOwn().some((u) => {
      const mc = moveClassOf(u.kind);
      if (mc === "air") return !isTransport(u.kind); // (an empty Condor gets there, but takes nothing)
      const r = regionAt(w, Math.floor(u.x), Math.floor(u.y), mc);
      return r > 0 && r === regionAt(w, tx, ty, mc);
    });
  }

  /** Send what waited on boarders and hooks (the Controller calls it each prune). */
  firePending(): void {
    this.firePendingDrop();
    this.firePendingLifts();
  }

  /** Squads promised to a drop are aboard now: fly those Condors to it. */
  private firePendingDrop(): void {
    const p = this.pendingDrop;
    if (!p) return;
    const w = this.host.world;
    const a = this.host.ahead();
    const ready: number[] = [];
    p.carriers = p.carriers.filter((id) => {
      const c = w.units.get(id);
      if (!c) return false;
      // (squads still walking to it, or told to and the order still on its way)
      const walking = [...w.units.values()].some((u) => {
        const o = a.unit(u).order;
        return o.type === "board" && o.carrierId === id;
      });
      if (walking) return true;
      if (isLoaded(c)) ready.push(id);
      return false;
    });
    if (ready.length > 0) {
      this.host.enqueue({
        type: "unload",
        faction: PLAYER,
        unitIds: ready,
        x: p.x,
        y: p.y,
      });
      this.host.lastFeedback = { kind: "drop", x: p.x, y: p.y };
    }
    if (p.carriers.length === 0) this.pendingDrop = null;
  }

  /** Sent at an island without a loaded Condor: say how islands are reached (now and then). */
  private islandTip(): void {
    const now = this.host.world.tick;
    if (now - this.tipped < 80) return;
    this.tipped = now;
    const hasCondor = this.host.selectedOwn().some((u) => isTransport(u.kind));
    const hasSquads = this.host.selectedOwn().some((u) => isInfantry(u.kind));
    const hasGoliath = this.host.selectedOwn().some((u) => !!u.goliath);
    this.host.tip = hasCondor
      ? "That Condor is empty: tap your squads into it first"
      : hasSquads
        ? "Squads can't swim: tap a Condor to board, then tap the island"
        : hasGoliath
          ? "No way across: two empty Condors can lift a Goliath there"
          : "No way across: only troops flown in by Condor can take islands";
  }

  // ------------------------------------------------------------ transport --

  /** Selected Condors with squads aboard. */
  loadedSelected(): Unit[] {
    return this.host.selectedOwn().filter((u) => isLoaded(u));
  }

  /** Squads aboard the selected Condors (the Unload chip's count). */
  aboardSelected(): number {
    let n = 0;
    for (const c of this.loadedSelected()) n += c.passengers!.length;
    return n;
  }

  /**
   * Unload chip / U key: the selected Condors put their squads down where
   * they are, and selected lifts set their Goliaths down where they hover.
   */
  unloadSelected(): boolean {
    if (this.host.spectator) return false;
    const cs = this.loadedSelected();
    const up = this.liftsSelected().filter(
      (g) => g.goliath!.lift!.phase === "carrying",
    );
    if (cs.length === 0 && up.length === 0) return false;
    for (const g of up) this.pendingLifts.delete(g.id);
    this.host.enqueue({
      type: "unload",
      faction: PLAYER,
      unitIds: [...cs, ...up].map((u) => u.id),
    });
    const at = cs[0] ?? up[0]!;
    this.host.lastFeedback = { kind: "drop", x: at.x, y: at.y };
    return true;
  }

  /**
   * Long-press on the map: the selected loaded Condors fly to (wx, wy) and
   * drop their squads (the sim snaps the drop to the nearest ground a squad
   * can stand on), and selected lifts fly there and set their Goliaths down
   * (on the nearest ground one can stand on); the rest of the selection heads
   * there too, anchored Goliaths aside. False (nothing done) when no loaded
   * Condor or lift is selected.
   */
  dropAt(wx: number, wy: number): boolean {
    if (this.host.spectator || this.host.placing) return false;
    const cs = this.loadedSelected();
    if (cs.length === 0 && this.liftsSelected().length === 0) return false;
    const ids = cs.map((c) => c.id);
    if (ids.length > 0)
      this.host.enqueue({
        type: "unload",
        faction: PLAYER,
        unitIds: ids,
        x: wx,
        y: wy,
      });
    const lifting = this.orderLifts(wx, wy, true);
    const rest = this.host
      .selectedOwn()
      .filter((u) => !ids.includes(u.id) && !lifting.has(u.id) && !isRooted(u))
      .map((u) => u.id);
    if (rest.length > 0)
      this.host.enqueue({
        type: this.host.forceMove ? "move" : "attackMove",
        faction: PLAYER,
        unitIds: rest,
        x: wx,
        y: wy,
      });
    this.host.forceMove = false;
    this.host.lastFeedback = { kind: "drop", x: wx, y: wy };
    return true;
  }

  // ----------------------------------------------------------------- lift --

  /** Orders for lifts still hooking on, by Goliath id: sent once they are up (see prune). */
  private pendingLifts = new Map<
    number,
    { x: number; y: number; setDown: boolean }
  >();

  /** ■ Stop: a lift still hooking on is called off. */
  cancelPendingLifts(): void {
    for (const g of this.liftsSelected()) this.pendingLifts.delete(g.id);
  }

  /**
   * The lifts (by their Goliaths, as ahead() has them) the selection takes
   * part in: a Goliath on one, or a Condor of its pair. A lift still on its
   * way is one hooking on.
   */
  liftsSelected(): Unit[] {
    const a = this.host.ahead();
    const out: Unit[] = [];
    for (const u of this.host.selectedOwn()) {
      const g = a.liftOf(u);
      if (g && g.faction === PLAYER && !out.some((o) => o.id === g.id))
        out.push(g);
    }
    return out;
  }

  /** Every unit of the selected lifts (the Goliaths and both Condors of each pair). */
  liftMembers(): Set<number> {
    const ids = new Set<number>();
    for (const g of this.liftsSelected()) {
      ids.add(g.id);
      for (const c of g.goliath!.lift!.carriers) ids.add(c);
    }
    return ids;
  }

  /**
   * Fly the selected lifts to (x, y), setting their Goliaths down there when
   * `setDown`. An order goes to the carried Goliath (sim/lift.ts routes it to
   * the pair): one still hooking on keeps it until it is up, since an order
   * to its Condors would call the lift off. Returns every lift member, for
   * the caller to leave out of its own orders.
   */
  orderLifts(x: number, y: number, setDown: boolean): Set<number> {
    const members = this.liftMembers();
    const up: number[] = [];
    for (const g of this.liftsSelected()) {
      if (g.goliath!.lift!.phase === "carrying") {
        up.push(g.id);
        this.pendingLifts.delete(g.id);
      } else this.pendingLifts.set(g.id, { x, y, setDown });
    }
    if (up.length > 0)
      this.host.enqueue({
        type: setDown ? "unload" : "move",
        faction: PLAYER,
        unitIds: up,
        x,
        y,
      });
    return members;
  }

  /** Lifts that were given an order while hooking on (or while the lift was on its way) and are up now: send it. */
  private firePendingLifts(): void {
    if (this.pendingLifts.size === 0) return;
    const a = this.host.ahead();
    for (const [id, p] of this.pendingLifts) {
      const g = this.host.world.units.get(id);
      const lift = g && a.unit(g).goliath?.lift;
      if (lift?.phase === "hooking") continue;
      this.pendingLifts.delete(id);
      if (!lift) continue; // (called off, or it fell)
      this.host.enqueue({
        type: p.setDown ? "unload" : "move",
        faction: PLAYER,
        unitIds: [id],
        x: p.x,
        y: p.y,
      });
    }
  }

  /**
   * Condors selected and a tap on our own Goliath: two empty Condors hook
   * onto a walking one (the two nearest; the sim lifts it once both are on),
   * and the selection becomes the lift, so a long-press next flies it there
   * and sets it down. Otherwise `tip` says why not (sim/lift.ts liftBlocker)
   * and the tap selects the Goliath (false).
   */
  private liftTap(g: Unit, condors: Unit[]): boolean {
    const why = liftBlocker(condors, g);
    if (why) {
      const free = condors.filter(canCarry).length;
      const loaded = condors.filter((c) => isLoaded(c)).length;
      if (why === "Needs two empty Condors") {
        if (free + loaded >= 2) this.host.tip = "Unload the Condors first";
        else if (!g.goliath?.lift)
          this.host.tip = "Two empty Condors lift a Goliath";
      } else
        this.host.tip = why === "Pack up first" ? "Pack up first (G)" : why;
      return false;
    }
    const pair = condors
      .filter(canCarry)
      .sort((a, b) => pointDist(a, g) - pointDist(b, g) || a.id - b.id)
      .slice(0, 2);
    this.host.enqueue({
      type: "lift",
      faction: PLAYER,
      unitIds: pair.map((c) => c.id),
      goliathId: g.id,
    });
    this.host.selectUnits([...pair.map((c) => c.id), g.id]);
    this.host.lastFeedback = { kind: "board", x: g.x, y: g.y };
    return true;
  }

  /**
   * A tap on one of our own units that loads a Condor instead of selecting:
   * with squads selected, tapping a Condor sends them aboard it (as many as
   * it has seats, nearest first); with Condors (and no squads) selected,
   * tapping a squad sends it aboard the nearest selected Condor with a seat,
   * and tapping a Goliath has two empty ones lift it (liftTap). A Condor
   * that is flying somewhere stops to come and meet them. Returns false when
   * the tap is an ordinary selection. (A right-click on our own unit loads
   * the same way.)
   */
  boardTap(id: number): boolean {
    if (this.host.spectator || this.host.placing) return false;
    const w = this.host.world;
    const unit = w.units.get(id);
    if (!unit || unit.faction !== PLAYER) return false;
    const tapped = this.host.ahead().unit(unit);
    const sel = this.host.selectedOwn();
    const squads = sel.filter((u) => isInfantry(u.kind));
    // a loaded Condor over our own island garrison: the tap reinforces it, it doesn't pick the garrison up
    if (
      isInfantry(tapped.kind) &&
      squads.length === 0 &&
      this.onIsland(Math.floor(tapped.x), Math.floor(tapped.y)) &&
      this.dropAt(tapped.x, tapped.y)
    )
      return true;
    let carrier: Unit | null = null;
    let riders: Unit[] = [];
    if (isTransport(tapped.kind) && squads.length > 0) {
      const seats = this.openSeats(tapped, squads);
      if (seats <= 0) {
        this.host.tip = `${UNITS[tapped.kind].name} full: unload it first`;
        return false; // (selects it, Unload chip and all)
      }
      riders = [...squads]
        .sort(
          (a, b) => pointDist(a, tapped) - pointDist(b, tapped) || a.id - b.id,
        )
        .slice(0, seats);
      if (riders.length < squads.length)
        this.host.tip = `Room for ${seats} squad${seats === 1 ? "" : "s"} only`;
      carrier = tapped;
    } else if (isInfantry(tapped.kind) && squads.length === 0) {
      const condors = sel.filter((u) => isTransport(u.kind));
      if (condors.length === 0) return false;
      const open = condors.filter((c) => this.openSeats(c, [tapped]) > 0);
      if (open.length === 0) {
        this.host.tip =
          condors.length > 1
            ? "Those Condors are full"
            : `${UNITS[condors[0]!.kind].name} full: unload it first`;
        return false;
      }
      carrier = open.sort(
        (a, b) => pointDist(a, tapped) - pointDist(b, tapped) || a.id - b.id,
      )[0]!;
      riders = [tapped];
    } else if (tapped.goliath) {
      const condors = sel.filter((u) => isTransport(u.kind));
      return condors.length > 0 && this.liftTap(tapped, condors);
    } else return false;
    this.host.enqueue({
      type: "board",
      faction: PLAYER,
      unitIds: riders.map((u) => u.id),
      carrierId: carrier.id,
    });
    // a Condor on its way somewhere waits for them instead (idle, it flies over to meet them)
    if (carrier.order.type === "move" || carrier.order.type === "attackMove")
      this.host.enqueue({
        type: "stop",
        faction: PLAYER,
        unitIds: [carrier.id],
      });
    this.host.forceMove = false;
    this.host.lastFeedback = { kind: "board", x: carrier.x, y: carrier.y };
    return true;
  }

  /** Seats on Condor `c` (as ahead() has it) not already promised to squads walking to it, or told to (other than `riders`). */
  private openSeats(c: Unit, riders: readonly Unit[]): number {
    const a = this.host.ahead();
    let promised = 0;
    for (const u of this.host.world.units.values()) {
      const o = a.unit(u).order;
      if (
        o.type === "board" &&
        o.carrierId === c.id &&
        !riders.some((r) => r.id === u.id)
      )
        promised++;
    }
    return freeSeats(c) - promised;
  }
}
