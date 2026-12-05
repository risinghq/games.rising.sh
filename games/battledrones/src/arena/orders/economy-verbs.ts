import { BUILDINGS, ECONOMY, UNITS } from "../../sim/balance";
import {
  applyEconomyCommand,
  buildingBlocker,
  producerCap,
  producersOf,
  queuesOf,
  trainBlocker,
  unitBlocker,
  type Producer,
} from "../../sim/economy";
import { unitCost } from "../../sim/goliath";
import { placementBlocker } from "../../sim/placement";
import { ownBuilding, coords, point } from "./args";
import {
  BUILDING_KINDS,
  UNIT_KINDS,
  an,
  buildingKindOf,
  unitKindOf,
} from "./names";
import { ownProducer, producerLabel, producerPos } from "./producers";
import { refuse } from "./refusal";
import type { Order } from "./types";

export function produceOrder({ w, fr, side, o, out }: Order): string {
  const kind = unitKindOf(String(o.produce));
  if (!kind) refuse(`no unit "${o.produce}": one of ${UNIT_KINDS.join(", ")}`);
  const count = Math.max(
    1,
    Math.min(ECONOMY.maxQueue * 4, Math.floor(Number(o.count ?? 1)) || 1),
  );
  const st = UNITS[kind!];
  let at: Producer[];
  if (o.at !== undefined) {
    const p = ownProducer(w, side, o.at);
    if (!p.goliath) {
      const b = w.buildings.get(p.id)!;
      if (b.kind !== st.builtAt)
        refuse(
          `${kind} is built at a ${st.builtAt}, not at ${b.kind} #${b.id}`,
        );
    }
    const why = p.goliath
      ? trainBlocker(w, p.goliath, kind!)
      : unitBlocker(w, side, kind!);
    if (why) refuse(why);
    at = [p];
  } else {
    const why = unitBlocker(w, side, kind!);
    if (why) refuse(why);
    at = producersOf(w, side, kind!);
  }
  const queued: number[] = [];
  const before = w.factions[side].scrap;
  const cap = producerCap(kind!);
  let stop = "";
  for (let i = 0; i < count; i++) {
    const f = w.factions[side];
    const cost = unitCost(w, side, kind!);
    if (f.scrap < cost) {
      stop = `Not enough scrap (have ${Math.floor(f.scrap)}, need ${cost})`;
      break;
    }
    // The producer with the shortest queue (ties: the one listed first in your frame).
    const open = at
      .filter((p) => p.queue.length < cap)
      .sort(
        (a, b) =>
          a.queue.length - b.queue.length ||
          producerPos(w, fr, a) - producerPos(w, fr, b),
      );
    const b = open[0];
    if (!b) {
      stop = `Queue full (${cap} per producer)`;
      break;
    }
    applyEconomyCommand(w, {
      type: "produce",
      faction: side,
      buildingId: b.id,
      unit: kind!,
    });
    queued.push(b.id);
  }
  if (queued.length === 0) refuse(stop);
  const where = [...new Set(queued)]
    .map((id) => producerLabel(w, id))
    .join(", ");
  for (const id of queued)
    out.commands.push({
      type: "produce",
      faction: side,
      buildingId: id,
      unit: kind!,
    });
  return `queued ${queued.length} ${kind} at ${where} (-${before - w.factions[side].scrap} scrap)${queued.length < count ? `; ${count - queued.length} not queued: ${stop}` : ""}`;
}

export function cancelOrder({ w, fr, side, o, out }: Order): string {
  const what = String(o.cancel);
  const f = w.factions[side];
  const bk = buildingKindOf(what);
  if (
    ["building", "construction", "build"].includes(what.toLowerCase()) ||
    (bk && o.at === undefined && f.pending?.kind === bk)
  ) {
    if (!f.pending) refuse("nothing is under construction");
    const kind = f.pending!.kind;
    applyEconomyCommand(w, { type: "cancelBuilding", faction: side });
    out.commands.push({ type: "cancelBuilding", faction: side });
    out.cancelBuild = true;
    return `cancelled the ${kind} (+${BUILDINGS[kind].cost} scrap)`;
  }
  const kind = unitKindOf(what);
  if (!kind)
    refuse(
      `cancel what? a unit kind (with "at": building or Goliath id) or "building"`,
    );
  const b =
    o.at !== undefined
      ? ownProducer(w, side, o.at)
      : queuesOf(w, side, kind!)
          .filter((p) => p.queue.some((q) => q.kind === kind))
          .sort((a, c) => producerPos(w, fr, a) - producerPos(w, fr, c))[0];
  if (!b || !b.queue.some((q) => q.kind === kind))
    refuse(`no ${kind} queued${b ? ` at ${producerLabel(w, b.id)}` : ""}`);
  const before = f.scrap;
  applyEconomyCommand(w, {
    type: "cancelProduce",
    faction: side,
    buildingId: b!.id,
    unit: kind!,
  });
  out.commands.push({
    type: "cancelProduce",
    faction: side,
    buildingId: b!.id,
    unit: kind!,
  });
  return `cancelled ${an(kind!)} at ${producerLabel(w, b!.id)} (+${f.scrap - before} scrap)`;
}

export function buildOrder({ w, fr, side, o, out }: Order): string {
  const kind = buildingKindOf(String(o.build));
  if (!kind)
    refuse(
      `no building "${o.build}": one of ${BUILDING_KINDS.filter((k) => k !== "hq").join(", ")}`,
    );
  const f = w.factions[side];
  let at: [number, number] | null = null;
  if (o.at !== undefined) {
    const xy = coords(o.at);
    if (!xy) refuse(`"at" must be [x, y]: the building's top-left tile`);
    at = fr.worldTopLeft(kind!, xy![0], xy![1]);
    const why = placementBlocker(w, side, kind!, at[0], at[1]);
    // (a unit standing there may move off before it's ready: placing then decides)
    if (why && why !== "Unit in the way")
      refuse(`can't put ${an(kind!)} at ${xy![0]},${xy![1]}: ${why}`);
  }
  if (f.pending) {
    if (f.pending.kind === kind && at) {
      out.build = { kind: kind!, at };
      return `the ${kind} under construction will go at ${fr.topLeft(kind!, at[0], at[1]).join(",")}`;
    }
    refuse(
      `already building ${an(f.pending.kind)} (${f.pending.ready ? "ready, being placed" : `${Math.ceil(f.pending.remaining / 10)}s left`}): one building at a time`,
    );
  }
  const why = buildingBlocker(w, side, kind!);
  if (why) refuse(why);
  if (f.scrap < BUILDINGS[kind!].cost)
    refuse(
      `Not enough scrap (have ${Math.floor(f.scrap)}, need ${BUILDINGS[kind!].cost})`,
    );
  applyEconomyCommand(w, {
    type: "startBuilding",
    faction: side,
    building: kind!,
  });
  out.commands.push({ type: "startBuilding", faction: side, building: kind! });
  out.build = { kind: kind!, at };
  return `started building ${an(kind!)} (-${BUILDINGS[kind!].cost} scrap, ready in ${BUILDINGS[kind!].buildTime}s)${at ? `, to go at ${fr.topLeft(kind!, at[0], at[1]).join(",")}` : ", placed automatically when ready"}`;
}

export function sellOrder({ w, side, o, out }: Order): string {
  const b = ownBuilding(w, side, o.sell);
  if (b.kind === "hq") refuse("you can't sell your HQ");
  const before = w.factions[side].scrap;
  applyEconomyCommand(w, { type: "sell", faction: side, buildingId: b.id });
  out.commands.push({ type: "sell", faction: side, buildingId: b.id });
  return `sold ${b.kind} #${b.id} (+${Math.round(w.factions[side].scrap - before)} scrap)`;
}

export function rallyOrder({ w, fr, side, o, out }: Order): string {
  const b = ownProducer(w, side, o.rally);
  const p = point(w, fr, side, o.to ?? o.at, "to");
  applyEconomyCommand(w, {
    type: "rally",
    faction: side,
    buildingId: b.id,
    x: p.x,
    y: p.y,
  });
  out.commands.push({
    type: "rally",
    faction: side,
    buildingId: b.id,
    x: p.x,
    y: p.y,
  });
  return `${producerLabel(w, b.id)} rallies to ${fr.tile(p.x, p.y).join(",")}`;
}
