import { POWERS } from "../../sim/balance";
import type { UnitKind } from "../../sim/types";
import { clock } from "../frame";
import type { Observation, ObserveExtras, OwnUnit } from "./types";

type Section = (o: Observation, x: ObserveExtras) => string[];

export function renderObservation(o: Observation, x: ObserveExtras): string {
  return SECTIONS.flatMap((s) => s(o, x)).join("\n");
}

function header(o: Observation, x: ObserveExtras): string[] {
  const held = o.uplinks.filter((l) => l.owner === "ours").length;
  const L = [
    `ROUND ${x.round}/${x.lastRound}  T ${clock(o.tick)}  scrap ${o.scrap}  charge ${o.meter}/${POWERS.meterMax}` +
      (o.uplinks.length ? `  uplinks ${held}/${o.uplinks.length}` : ""),
  ];
  if (o.winner)
    L.push(
      o.winner === "draw"
        ? "THE BATTLE IS OVER: A DRAW."
        : o.winner === o.side
          ? "THE BATTLE IS OVER: YOU WON."
          : "THE BATTLE IS OVER: YOU LOST.",
    );
  return L;
}

function construction(o: Observation, x: ObserveExtras): string[] {
  if (!o.pending) return ["CONSTRUCTION idle: you can start a building"];
  return [
    o.pending.ready
      ? `CONSTRUCTION ${o.pending.kind} ready, placing it${x.placeAt ? ` at ${x.placeAt.join(",")}` : ""}`
      : `CONSTRUCTION ${o.pending.kind} ${o.pending.pct}% (ready in ${o.pending.secs}s)${x.placeAt ? `, goes at ${x.placeAt.join(",")}` : ""}`,
  ];
}

function buildings(o: Observation): string[] {
  const L = ["BUILDINGS"];
  for (const b of o.buildings) {
    const bits = [`#${b.id} ${b.kind} ${b.x},${b.y} ${b.hp}%`];
    if (b.queue.length)
      bits.push(
        `queue ${b.queue.map((q, i) => (i === 0 ? `${q.kind}(${q.secs}s)` : q.kind)).join(",")}`,
      );
    if (b.rally) bits.push(`rally ${b.rally.join(",")}`);
    if (b.stunned) bits.push("EMP-stunned");
    L.push("  " + bits.join(" "));
  }
  return L;
}

function units(o: Observation): string[] {
  const L = ["UNITS" + (o.units.length ? "" : " none")];
  const groups = new Map<UnitKind, OwnUnit[]>();
  for (const u of o.units)
    groups.set(u.kind, [...(groups.get(u.kind) ?? []), u]);
  for (const [kind, us] of groups)
    L.push(
      `  ${kind} ×${us.length}: ` +
        us
          .map((u) =>
            [
              `#${u.id} ${u.x},${u.y} ${u.hp}% ${u.order}`,
              u.rank ? `★${u.rank}` : "",
              ...u.extra,
            ]
              .filter(Boolean)
              .join(" "),
          )
          .join("; "),
    );
  return L;
}

function enemies(o: Observation): string[] {
  const L = ["ENEMY SEEN" + (o.enemies.length ? "" : " none")];
  for (const e of o.enemies)
    L.push(
      `  #${e.id} ${e.kind} ${e.x},${e.y} ${e.hp}%${e.rank ? ` ★${e.rank}` : ""}${e.airborne === undefined ? "" : e.airborne ? " airborne" : " grounded"}`,
    );
  L.push(
    "ENEMY BUILDINGS (as last seen)" + (o.enemyBuildings.length ? "" : " none"),
  );
  for (const b of o.enemyBuildings)
    L.push(
      `  #${b.id} ${b.kind} ${b.x},${b.y}${b.hp !== null ? ` ${b.hp}% in sight` : ""}`,
    );
  return L;
}

function uplinks(o: Observation): string[] {
  if (!o.uplinks.length) return [];
  const L = ["UPLINKS"];
  for (const l of o.uplinks) {
    const bits = [`#${l.id} ${l.x},${l.y} ${l.owner ?? "neutral"}`];
    if (l.contested) bits.push("contested");
    else if (l.taking)
      bits.push(
        `(${l.taking === "us" ? "we are" : "enemy is"} taking it, bar ${l.bar > 0 ? "+" : ""}${l.bar})`,
      );
    if (l.infantryOnly)
      bits.push(
        `island: infantry only${l.owner ? (l.crewed ? ", crewed" : ", uncrewed: not paying") : ""}`,
      );
    L.push("  " + bits.join(" "));
  }
  return L;
}

function calldowns(o: Observation): string[] {
  const powerLine = o.powers.map(
    (p) =>
      `${p.name}${p.cost ? `(${p.cost})` : ""} ${p.status === "ready" ? "READY" : p.status.replace(/^.*?(needs|recharging|comes online)/i, "$1")}`,
  );
  const L = [`CALLDOWNS ${powerLine.join("; ")}`];
  if (o.strikes.length) {
    L.push("STRIKE WARNINGS");
    for (const s of o.strikes)
      L.push(
        `  ${s.ours ? "our" : "ENEMY"} ${s.power} at ${s.x},${s.y} radius ${s.radius}, lands in ${s.landsIn}s`,
      );
  }
  return L;
}

function pickups(o: Observation): string[] {
  const L: string[] = [];
  if (o.crates.length) {
    L.push("SUPPLY CRATES (first non-harvester unit to touch one claims it)");
    for (const c of o.crates)
      L.push(
        `  #${c.id} ${c.reward} at ${c.x},${c.y} ${c.landsIn > 0 ? `lands in ${c.landsIn}s` : `landed, burns out in ${c.expiresIn}s`}`,
      );
  }
  if (o.wrecks.length) {
    const shown = o.wrecks.slice(0, 12);
    L.push(
      `WRECKS in sight (drive a ground unit over one to salvage it): ${shown.map((k) => `${k.value} at ${k.x},${k.y}${k.hot ? " (hot)" : ""}`).join("; ")}${o.wrecks.length > shown.length ? "; …" : ""}`,
    );
  }
  return L;
}

function turn(_o: Observation, x: ObserveExtras): string[] {
  const L: string[] = [];
  if (x.news?.length)
    L.push(`SINCE YOUR LAST TURN`, ...x.news.map((n) => "  " + n));
  if (x.results?.length)
    L.push("YOUR LAST ORDERS", ...x.results.map((r) => "  " + r));
  if (x.waiting)
    L.push(
      `(waiting: ${x.waiting} more round${x.waiting > 1 ? "s" : ""} skipped unless something urgent happens)`,
    );
  L.push(`YOUR NOTES: ${x.notes?.trim() ? x.notes : "(none yet)"}`);
  return L;
}

const SECTIONS: Section[] = [
  header,
  construction,
  buildings,
  units,
  enemies,
  uplinks,
  calldowns,
  pickups,
  turn,
];
