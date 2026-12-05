import { dispatch, type Handlers } from "@rising/sim-kit";
import { GOLIATH, TICK_RATE } from "../../sim/balance";
import { isInfantry, isTransport } from "../../sim/infantry";
import { canCarry, liftBlocker } from "../../sim/lift";
import { isLoaded } from "../../sim/transport";
import type {
  Command,
  GoliathMode,
  PowerKind,
  Unit,
  UnitOrder,
  World,
} from "../../sim/types";
import { isResource, tileIndex } from "../../sim/world";
import { pointDist } from "./points";
import { liftOf } from "./side";

/**
 * The player's units as the Controller reads them (Controller.ahead()): the
 * world's, with this side's own orders still on their way applied, in the
 * order they were given. In a sound duel an order lands D ticks after the
 * tap (later while the link holds it up), and a tap that builds on the one
 * before must find that one done, as single player does a tick later: two
 * Condors sent to lift a Goliath and then the map tapped fly the lift there
 * once it is up; squads sent to board and then an island tapped drop there
 * once aboard; a Goliath told to anchor and then the map tapped stays dug in
 * and sets a rally point; a second ⚓ packs it up. So every read that decides
 * such a tap goes through here: each unit's order, a Goliath's mode and lift,
 * a building sold, a rally point moved, the calldowns fired. The rules are
 * the sim's (commands.ts applyCommand, lift.ts routeLiftCommand and
 * applyLiftCommand, transport.ts, goliath.ts), taken as succeeding where they
 * hang on the ground (an anchor the Controller checked when it sent it): an
 * order the sim then refuses just never shows once it lands. Only reads
 * change here: what is sent, and how the sim applies it, never do. With no
 * orders on their way it is the world as it is.
 */
export interface OrdersAhead {
  /** Unit `u` with its order, and a Goliath's mode and lift, as the orders on their way leave them: a copy, or `u` itself when none touches it. */
  unit(u: Unit): Unit;
  /** The lift `u` belongs to (liftOf): its Goliath as unit() has it, or null. */
  liftOf(u: Unit): Unit | null;
  /** Is building `id` sold by an order on its way? */
  sold(id: number): boolean;
  /** Producer `id`'s rally point as the newest order on its way sets it (null: none does). */
  rally(id: number): { x: number; y: number } | null;
  /** The calldowns on their way, oldest first. */
  readonly fired: readonly PowerKind[];
}

const IDLE: UnitOrder = { type: "idle" };
/** The orders a lift takes (lift.ts LiftOrder): they call off one still hooking on when they name its Condors. */
const isLiftOrder = (c: Command): boolean =>
  c.type === "move" ||
  c.type === "attackMove" ||
  c.type === "unload" ||
  c.type === "stop";

type Named = Extract<Command, { unitIds: number[] }>;
type Lifting = ReadonlySet<number>;

/**
 * ordersAhead's rules, over the world's units and the commands in the order
 * they were given. Nothing of the world's is ever touched: a unit an order
 * changes is copied first, and read back through `unit` and `liftOf`.
 */
class Projection implements OrdersAhead {
  private readonly copies = new Map<number, Unit>();
  private readonly soldIds = new Set<number>();
  private readonly rallies = new Map<number, { x: number; y: number }>();
  readonly fired: PowerKind[] = [];

  constructor(
    private readonly w: World,
    orders: readonly Command[],
  ) {
    for (const c of orders) dispatch(this.on, c, this.routeLift(c));
  }

  unit = (u: Unit): Unit => this.copies.get(u.id) ?? u;

  liftOf = (u: Unit): Unit | null => {
    const a = this.unit(u);
    return a.goliath?.lift ? a : this.liftedBy(a);
  };

  sold = (id: number): boolean => this.soldIds.has(id);

  rally = (id: number): { x: number; y: number } | null =>
    this.rallies.get(id) ?? null;

  /** Unit `id` as the orders so far leave it. */
  private get(id: number): Unit | undefined {
    return this.copies.get(id) ?? this.w.units.get(id);
  }

  /** Unit `u`'s copy to change (its Goliath state copied too: nothing of the world's is ever touched). */
  private edit(u: Unit): Unit {
    let c = this.copies.get(u.id);
    if (!c) {
      c = u.goliath ? { ...u, goliath: { ...u.goliath } } : { ...u };
      this.copies.set(u.id, c);
    }
    return c;
  }

  /** goliath.ts setMode: the transition starts from the top, so the HUD's progress reads 0%. */
  private setMode(u: Unit, mode: GoliathMode, seconds: number): void {
    const g = this.edit(u).goliath!;
    g.mode = mode;
    g.modeTicks = Math.round(seconds * TICK_RATE);
  }

  /** lift.ts liftedBy, on the units as the orders so far leave them. */
  private liftedBy(c: Unit): Unit | null {
    if (c.order.type !== "lift") return null;
    const g = this.get(c.order.goliathId);
    return g?.goliath?.lift?.carriers.includes(c.id) ? g : null;
  }

  /** The units command `c` names that are its side's, as they stand now. */
  private named(c: Named, lifting?: Lifting): Unit[] {
    const out: Unit[] = [];
    for (const id of c.unitIds) {
      const u = this.get(id);
      if (u && u.faction === c.faction && !lifting?.has(id)) out.push(u);
    }
    return out;
  }

  /**
   * A lift's own orders first (lift.ts routeLiftCommand): they leave its
   * members out of the rest, and one naming the Condors of a lift still
   * hooking on calls it off (its Condors go idle and take the order). Returns
   * the units left out.
   */
  private routeLift(c: Command): Lifting {
    const lifting = new Set<number>();
    if (!("unitIds" in c) || c.type === "lift") return lifting;
    for (const id of c.unitIds) {
      // (each as it stands now: a Condor named earlier may have called this one's lift off)
      const u = this.get(id);
      if (!u || u.faction !== c.faction) continue;
      const g = u.goliath?.lift ? u : this.liftedBy(u);
      const lift = g?.goliath?.lift;
      if (!g || !lift) continue;
      lifting.add(u.id);
      if (lift.phase !== "hooking" || u.goliath || !isLiftOrder(c)) continue;
      this.callOffLift(g, lift.carriers);
      lifting.delete(u.id);
      lifting.delete(g.id);
    }
    return lifting;
  }

  private callOffLift(g: Unit, carriers: readonly number[]): void {
    for (const id of carriers) {
      const k = this.get(id);
      if (k?.order.type === "lift" && k.order.goliathId === g.id)
        this.edit(k).order = IDLE;
    }
    this.edit(g).goliath!.lift = null;
  }

  private readonly on: Handlers<Command, [Lifting]> = {
    move: (c, lifting) => this.moveTo(c, lifting),
    attackMove: (c, lifting) => this.moveTo(c, lifting),
    attack: (c, lifting) => {
      for (const u of this.named(c, lifting))
        this.edit(u).order = { type: "attack", targetId: c.targetId };
    },
    harvest: (c, lifting) => {
      const w = this.w;
      const tx = Math.floor(c.x);
      const ty = Math.floor(c.y);
      const onField =
        tx >= 0 &&
        ty >= 0 &&
        tx < w.width &&
        ty < w.height &&
        isResource(w, tileIndex(w, tx, ty));
      if (!onField) return;
      for (const u of this.named(c, lifting))
        if (u.kind === "harvester")
          this.edit(u).order = {
            type: "harvest",
            fieldX: tx,
            fieldY: ty,
            phase: "toField",
          };
    },
    stop: (c, lifting) => {
      for (const u of this.named(c, lifting)) this.edit(u).order = IDLE;
    },
    board: (c) => {
      const carrier = this.get(c.carrierId);
      if (
        !carrier ||
        carrier.faction !== c.faction ||
        !isTransport(carrier.kind)
      )
        return;
      for (const u of this.named(c))
        if (isInfantry(u.kind))
          this.edit(u).order = {
            type: "board",
            carrierId: carrier.id,
            ticks: 0,
          };
    },
    unload: (c, lifting) => {
      for (const u of this.named(c, lifting))
        if (isLoaded(u))
          this.edit(u).order = {
            type: "unload",
            x: c.x ?? u.x,
            y: c.y ?? u.y,
            hover: -1,
          };
    },
    anchor: (c) => {
      for (const u of this.named(c))
        if (u.goliath && !u.goliath.lift && u.goliath.mode === "walking") {
          this.edit(u).order = IDLE;
          this.setMode(u, "anchoring", GOLIATH.anchorTime);
        }
    },
    packUp: (c) => {
      for (const u of this.named(c))
        if (isDugIn(u)) this.setMode(u, "packing", GOLIATH.packTime);
    },
    lift: (c) => this.lift(c),
    sell: (c) => void this.soldIds.add(c.buildingId),
    rally: (c) => void this.rallies.set(c.buildingId, { x: c.x, y: c.y }),
    calldown: (c) => void this.fired.push(c.power),
  };

  private moveTo(
    c: Extract<Command, { type: "move" | "attackMove" }>,
    lifting: Lifting,
  ): void {
    for (const u of this.named(c, lifting)) {
      const e = this.edit(u);
      e.order = { type: c.type, x: c.x, y: c.y };
      // (goliath.ts orderedToMove: an anchored Goliath packs up first)
      if (e.goliath && !e.goliath.lift && isDugIn(e))
        this.setMode(e, "packing", GOLIATH.packTime);
    }
  }

  private lift(c: Extract<Command, { type: "lift" }>): void {
    const g = this.get(c.goliathId);
    if (!g || g.faction !== c.faction || !g.goliath) return;
    const condors = this.named(c).filter(
      (u, i, all) => canCarry(u) && all.indexOf(u) === i,
    );
    if (liftBlocker(condors, g)) return;
    // (the two nearest, ties to the earlier-built)
    condors.sort((a, b) => pointDist(a, g) - pointDist(b, g) || a.id - b.id);
    const [a, b] = condors as [Unit, Unit];
    for (const k of [a, b])
      this.edit(k).order = { type: "lift", goliathId: g.id };
    const e = this.edit(g);
    e.order = IDLE;
    e.goliath!.lift = {
      carriers: [a.id, b.id],
      phase: "hooking",
      dest: null,
      setDown: false,
    };
  }
}

/** A Goliath anchored or still anchoring. */
const isDugIn = (u: Unit): boolean =>
  u.goliath?.mode === "anchored" || u.goliath?.mode === "anchoring";

export function ordersAhead(
  w: World,
  orders: readonly Command[] | null,
): OrdersAhead {
  if (!orders?.length)
    return {
      unit: (u) => u,
      liftOf: (u) => liftOf(w, u),
      sold: () => false,
      rally: () => null,
      fired: [],
    };
  return new Projection(w, orders);
}

/** The same point, as the codec gives it back (snapped to the centre of its 1/16-tile cell); both missing counts too. */
const samePoint = (
  a: { x?: number; y?: number },
  b: { x?: number; y?: number },
): boolean =>
  a.x === undefined || b.x === undefined
    ? a.x === b.x
    : Math.abs(a.x - b.x) <= 1 / 16 && Math.abs(a.y! - b.y!) <= 1 / 16;

/** The same order, its unit list aside (its faction too: the codec stamps the sender's side). */
export function sameOrder(a: Command, b: Command): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case "startBuilding":
      return b.type === a.type && a.building === b.building;
    case "placeBuilding":
      return b.type === a.type && a.tx === b.tx && a.ty === b.ty;
    case "produce":
    case "cancelProduce":
      return (
        (b.type === "produce" || b.type === "cancelProduce") &&
        a.buildingId === b.buildingId &&
        a.unit === b.unit
      );
    case "move":
    case "attackMove":
    case "harvest":
    case "unload":
      return samePoint(a, b as typeof a);
    case "attack":
      return b.type === a.type && a.targetId === b.targetId;
    case "board":
      return b.type === a.type && a.carrierId === b.carrierId;
    case "lift":
      return b.type === a.type && a.goliathId === b.goliathId;
    case "sell":
      return b.type === a.type && a.buildingId === b.buildingId;
    case "rally":
      return (
        b.type === a.type && a.buildingId === b.buildingId && samePoint(a, b)
      );
    case "calldown":
      return b.type === a.type && a.power === b.power && samePoint(a, b);
    default:
      return true;
  }
}
