import { BUILDINGS, DAMAGE_VS, UNITS } from "../../sim/balance";
import type { BuildingKind, UnitKind } from "../../sim/types";

const yes = (v: unknown) => (v ? "yes" : "");

/** The unit and building tables, generated from balance.ts. */
export function unitTable(): string {
  const head =
    "unit | cost | hp | speed | sight | range | dps | hits | armor | damage | built at | needs | notes";
  const rows = (Object.keys(UNITS) as UnitKind[]).map((k) => {
    const u = UNITS[k];
    const notes = [
      u.hover ? "hover: crosses water" : "",
      u.squad ? `infantry squad of ${u.squad}` : "",
      u.capacity ? `carries ${u.capacity} squads` : "",
      u.heal ? `heals ${u.heal} hp/s` : "",
      u.splash ? `splash ${u.splash}` : "",
      u.minRange ? `min range ${u.minRange}` : "",
      u.airMult && u.airMult !== 1 ? `×${u.airMult} vs air` : "",
      u.role,
    ]
      .filter(Boolean)
      .join("; ");
    return [
      k,
      u.cost,
      u.hp,
      u.speed,
      u.sight,
      k === "goliath" ? "see weapons" : u.range || "-",
      k === "goliath" ? "see weapons" : u.dps || "-",
      u.targets,
      u.armor,
      k === "goliath" ? "see weapons" : u.dps ? (u.dmgType ?? "kinetic") : "-",
      u.builtAt,
      u.requires ?? "-",
      notes,
    ].join(" | ");
  });
  return [head, ...rows].join("\n");
}

export function buildingTable(): string {
  const head =
    "building | cost | hp | size | build time (s) | needs | weapon | notes";
  const rows = (Object.keys(BUILDINGS) as BuildingKind[]).map((k) => {
    const b = BUILDINGS[k];
    const weapon = b.dps
      ? `${b.dps} dps vs ${b.targets}, range ${b.range}`
      : "-";
    return [
      k,
      b.cost || "-",
      b.hp,
      `${b.size}x${b.size}`,
      b.buildTime || "-",
      b.requires?.join(" or ") ?? "-",
      weapon,
      `${yes(b.dropOff) ? "harvesters unload here; " : ""}${b.role}`,
    ].join(" | ");
  });
  return [head, ...rows].join("\n");
}

export function damageTable(): string {
  return [
    "damage type vs armor: light / medium / heavy / structure / infantry",
    ...Object.entries(DAMAGE_VS).map(
      ([t, r]) =>
        `  ${t}: ${r.light} / ${r.medium} / ${r.heavy} / ${r.structure} / ${r.infantry}`,
    ),
  ].join("\n");
}
