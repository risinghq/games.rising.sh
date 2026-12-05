import { nearestReachableResource } from "../../sim/economy";
import {
  anchorBlocker,
  applyGoliathCommand,
  packUpBlocker,
} from "../../sim/goliath";
import { isInfantry, isTransport } from "../../sim/infantry";
import { applyLiftCommand, liftBlocker, liftedBy } from "../../sim/lift";
import { freeSeats, isLoaded } from "../../sim/transport";
import type { Command, Unit } from "../../sim/types";
import { isResource, tileIndex } from "../../sim/world";
import { enemyTarget, idOf, point } from "./args";
import { countOf, describe } from "./names";
import { refuse } from "./refusal";
import { selectUnits } from "./select";
import { stageUnitCommand, unitCanHit } from "./stage";
import type { Order } from "./types";

export function moveOrder({ w, fr, side, verb, o, out }: Order): string {
  const units = selectUnits(
    w,
    fr,
    side,
    verb === "move" ? o.move : o.attackmove,
  );
  const p = point(w, fr, side, o.to ?? o.at, "to");
  const type = verb === "move" ? "move" : "attackMove";
  const unitIds = units.map((u) => u.id);
  const command: Extract<Command, { type: "move" | "attackMove" }> = {
    type,
    faction: side,
    unitIds,
    x: p.x,
    y: p.y,
  };
  out.commands.push(command);
  stageUnitCommand(w, command);
  return `${describe(units)} ${verb === "move" ? "move" : "attack-move"} to ${fr.tile(p.x, p.y).join(",")}`;
}

export function attackOrder({ w, fr, side, o, out }: Order): string {
  const units = selectUnits(w, fr, side, o.attack);
  const targetId = idOf(o.target ?? o.at);
  if (targetId === null) refuse(`attack needs a "target": an enemy id`);
  const target = enemyTarget(w, side, targetId!);
  const domain = target.domain;
  const able = units.filter((u) => unitCanHit(u, domain));
  const skipped = units.filter((u) => !unitCanHit(u, domain));
  if (able.length === 0 && units.some((u) => u.goliath?.lift))
    refuse(
      "carried Goliaths fire automatically: move or attack-move the lift, then unload to land before giving an attack order",
    );
  if (able.length === 0)
    refuse(
      `none of ${describe(units)} can hit a ${domain === "air" ? "flying" : "ground"} target like ${target.label}`,
    );
  const command: Command = {
    type: "attack",
    faction: side,
    unitIds: able.map((u) => u.id),
    targetId: targetId!,
  };
  out.commands.push(command);
  stageUnitCommand(w, command);
  return `${describe(able)} attack ${target.label}${skipped.length ? ` (skipped ${describe(skipped)}: can't hit it)` : ""}`;
}

export function stopOrder({ w, fr, side, o, out }: Order): string {
  const units = selectUnits(w, fr, side, o.stop);
  const command: Command = {
    type: "stop",
    faction: side,
    unitIds: units.map((u) => u.id),
  };
  out.commands.push(command);
  stageUnitCommand(w, command);
  return `${describe(units)} stop`;
}

export function harvestOrder({ w, fr, side, o, out }: Order): string {
  const units = selectUnits(w, fr, side, o.harvest).filter(
    (u) => u.kind === "harvester",
  );
  if (units.length === 0) refuse("only harvesters harvest");
  let tile: [number, number];
  if (o.at !== undefined) {
    const p = point(w, fr, side, o.at, "at");
    tile = [Math.floor(p.x), Math.floor(p.y)];
    if (!isResource(w, tileIndex(w, tile[0], tile[1])))
      refuse(
        `${fr.tile(p.x, p.y).join(",")} is not a scrap or crystal tile with anything left`,
      );
  } else {
    const f = nearestReachableResource(w, units[0]!.x, units[0]!.y, side);
    if (!f) refuse("no field left that a harvester can reach");
    tile = [f!.x, f!.y];
  }
  out.commands.push({
    type: "harvest",
    faction: side,
    unitIds: units.map((u) => u.id),
    x: tile[0] + 0.5,
    y: tile[1] + 0.5,
  });
  for (const u of units)
    u.order = {
      type: "harvest",
      fieldX: tile[0],
      fieldY: tile[1],
      phase: "toField",
    };
  return `${countOf(units.length, "harvester")} harvest at ${fr.tile(tile[0] + 0.5, tile[1] + 0.5).join(",")}`;
}

export function boardOrder({ w, fr, side, o, out }: Order): string {
  const squads = selectUnits(w, fr, side, o.board).filter((u) =>
    isInfantry(u.kind),
  );
  if (squads.length === 0)
    refuse("only infantry squads (trooper, rocket-squad, sniper) can board");
  const id = idOf(o.condor ?? o.into ?? o.carrier);
  const c = id === null ? undefined : w.units.get(id);
  if (!c || c.faction !== side || !isTransport(c.kind))
    refuse(`board needs "condor": the id of one of your Condors`);
  if (liftedBy(w, c!))
    refuse(
      `Condor #${c!.id} is lifting a Goliath: unload the Goliath before boarding infantry`,
    );
  const seats = freeSeats(c!);
  if (seats <= 0) refuse(`Condor #${c!.id} is full: unload it first`);
  const going = squads.slice(0, seats);
  out.commands.push({
    type: "board",
    faction: side,
    unitIds: going.map((u) => u.id),
    carrierId: c!.id,
  });
  for (const u of going)
    u.order = { type: "board", carrierId: c!.id, ticks: 0 };
  return `${describe(going)} board Condor #${c!.id}${going.length < squads.length ? ` (only ${seats} seat${seats > 1 ? "s" : ""} free)` : ""}`;
}

export function unloadOrder({ w, fr, side, o, out }: Order): string {
  const units = selectUnits(w, fr, side, o.unload);
  const loaded = units.filter(
    (u) =>
      isLoaded(u) ||
      (u.goliath?.lift ?? liftedBy(w, u)?.goliath?.lift)?.phase === "carrying",
  );
  if (loaded.length === 0)
    refuse(
      `${describe(units)} carrying nobody: unload a loaded Condor or an airborne Goliath (or one of its carriers)`,
    );
  const p =
    o.at !== undefined || o.to !== undefined
      ? point(w, fr, side, o.at ?? o.to, "at")
      : null;
  const unitIds = loaded.map((u) => u.id);
  const command: Command = p
    ? { type: "unload", faction: side, unitIds, x: p.x, y: p.y }
    : { type: "unload", faction: side, unitIds };
  out.commands.push(command);
  stageUnitCommand(w, command);
  return `${describe(loaded)} unload ${p ? `at ${fr.tile(p.x, p.y).join(",")}` : "where they are"}`;
}

export function anchorOrder({ w, fr, side, verb, o, out }: Order): string {
  const units = selectUnits(w, fr, side, o[verb]).filter((u) => u.goliath);
  if (units.length === 0) refuse("only Goliaths anchor or pack up");
  const type = verb === "anchor" ? "anchor" : "packUp";
  const accepted: Unit[] = [];
  const skipped: string[] = [];
  for (const u of units) {
    const why = type === "anchor" ? anchorBlocker(w, u) : packUpBlocker(u);
    if (why) skipped.push(`#${u.id}: ${why}`);
    else {
      applyGoliathCommand(w, { type, faction: side, unitIds: [u.id] });
      accepted.push(u);
    }
  }
  if (!accepted.length) refuse(skipped.join("; "));
  out.commands.push({
    type,
    faction: side,
    unitIds: accepted.map((u) => u.id),
  });
  return `${describe(accepted)} ${type === "anchor" ? "anchoring" : "packing up"}${skipped.length ? ` (skipped ${skipped.join("; ")})` : ""}`;
}

export function liftOrder({ w, fr, side, o, out }: Order): string {
  const condors = selectUnits(w, fr, side, o.lift).filter((u) =>
    isTransport(u.kind),
  );
  const id = idOf(o.goliath ?? o.target ?? o.at);
  const g = id === null ? undefined : w.units.get(id);
  if (!g || g.faction !== side || !g.goliath)
    refuse(`lift needs "goliath": the id of one of your Goliaths`);
  const why = liftBlocker(condors, g!);
  if (why) refuse(why);
  const command: Command = {
    type: "lift",
    faction: side,
    unitIds: condors.map((u) => u.id),
    goliathId: g!.id,
  };
  applyLiftCommand(w, command);
  out.commands.push(command);
  return `Condors ${g!.goliath!.lift!.carriers.map((id) => `#${id}`).join(", ")} hooking onto Goliath #${g!.id}`;
}
