import { dispatch, type Handlers } from "@rising/sim-kit";
import { cleanupDeaths, eliminate, isOut } from "./combat";
import { ECONOMY } from "./balance";
import { applyEconomyCommand } from "./economy";
import { applyGoliathCommand, orderedToMove } from "./goliath";
import {
  applyLiftCommand,
  routeLiftCommand,
  type HeldLiftOrders,
} from "./lift";
import { callWaveEarly } from "./modes/survival";
import { applyCalldown } from "./powers";
import { isMulti, otherSide, sidesOf } from "./sides";
import { applyTransportCommand } from "./transport";
import type { Command, Faction, Unit, World } from "./types";
import { isResource, tileIndex } from "./world";

/** Units that are on a Goliath's lift take the lift's orders instead (lift.ts). */
type Lifting = ReadonlySet<number>;

type Move = Extract<Command, { type: "move" | "attackMove" }>;
type Harvest = Extract<Command, { type: "harvest" }>;
type Resign = Extract<Command, { type: "resign" }>;

/** The units a command may order: they exist, are the commander's, and are not on a lift. */
function* orderable(
  w: World,
  c: { faction: Faction; unitIds: number[] },
  lifting: Lifting,
): Generator<Unit> {
  for (const id of c.unitIds) {
    const u = w.units.get(id);
    if (u && u.faction === c.faction && !lifting.has(id)) yield u;
  }
}

function move(c: Move, w: World, lifting: Lifting): void {
  for (const u of orderable(w, c, lifting)) {
    u.order = { type: c.type, x: c.x, y: c.y };
    u.path = null;
    u.autoTargetId = null;
    orderedToMove(w, u); // an anchored Goliath packs up first
  }
}

function harvest(c: Harvest, w: World, lifting: Lifting): void {
  const tx = Math.floor(c.x);
  const ty = Math.floor(c.y);
  if (tx < 0 || ty < 0 || tx >= w.width || ty >= w.height) return;
  if (!isResource(w, tileIndex(w, tx, ty))) return;
  for (const u of orderable(w, c, lifting)) {
    if (u.kind !== "harvester") continue;
    // a full hold goes home to unload first, not out to the field and back
    const full = u.cargo >= ECONOMY.harvesterCapacity - 1e-6;
    u.order = {
      type: "harvest",
      fieldX: tx,
      fieldY: ty,
      phase: full ? "toBase" : "toField",
    };
    u.path = null;
  }
}

/** A free-for-all: that side is out (the last one standing wins: combat.ts). */
function resignFreeForAll(c: Resign, w: World): void {
  if (w.winner || isOut(w, c.faction) || !sidesOf(w).includes(c.faction))
    return;
  w.fx.push({ type: "resign", faction: c.faction });
  eliminate(w, c.faction, null);
  cleanupDeaths(w);
}

/**
 * The other side wins this tick; both resigning in the same tick is a draw
 * (step() returns before any command once a winner is set, so only a resign
 * earlier in this same batch can have decided it).
 */
function resignDuel(c: Resign, w: World): void {
  if (!w.winner) {
    w.winner = otherSide(c.faction);
    w.resigned = c.faction;
  } else if (w.winner === c.faction) {
    w.winner = "draw";
    w.resigned = null;
  }
  w.fx.push({ type: "resign", faction: c.faction });
}

const COMMANDS: Handlers<Command, [World, Lifting]> = {
  move,
  attackMove: move,
  attack: (c, w, lifting) => {
    for (const u of orderable(w, c, lifting)) {
      u.order = { type: "attack", targetId: c.targetId };
      u.path = null;
    }
  },
  harvest,
  // (also how a Condor's drop is called off: its unload order goes)
  stop: (c, w, lifting) => {
    for (const u of orderable(w, c, lifting)) {
      u.order = { type: "idle" };
      u.path = null;
      u.autoTargetId = null;
    }
  },
  board: (c, w) => applyTransportCommand(w, c),
  // (Condors on a lift set their Goliath down instead: routeLiftCommand)
  unload: (c, w, lifting) =>
    applyTransportCommand(w, {
      ...c,
      unitIds: c.unitIds.filter((id) => !lifting.has(id)),
    }),
  anchor: (c, w) => applyGoliathCommand(w, c),
  packUp: (c, w) => applyGoliathCommand(w, c),
  lift: (c, w) => applyLiftCommand(w, c),
  callWave: (c, w) => callWaveEarly(w, c.faction),
  calldown: (c, w) => applyCalldown(w, c),
  resign: (c, w) => (isMulti(w) ? resignFreeForAll(c, w) : resignDuel(c, w)),
};

export function applyCommand(
  w: World,
  c: Command,
  held?: HeldLiftOrders,
): void {
  // a Goliath's lift (and its Condors) take their own orders (lift.ts)
  const lifting = routeLiftCommand(w, c, held);
  // a Goliath whose lift this command called off takes the order it ignored earlier this tick, as it would have
  // had that order named its Condors too; then this command applies as usual (lift.ts HeldLiftOrders)
  if (held)
    for (const [id, order] of held.freed.splice(0))
      applyCommand(w, { ...order, unitIds: [id] });
  if (!dispatch(COMMANDS, c, w, lifting)) applyEconomyCommand(w, c);
}
