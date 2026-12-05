import { BUILDINGS } from "../sim/balance";
import type { BuildingKind, Faction, UnitKind } from "../sim/types";
import type { BotKind } from "../game/three/infantry";
import type { SiteKind } from "../unit-info";
import { building } from "./building";
import { condor } from "./condor";
import { goliath } from "./goliath";
import type { Glows } from "./glows";
import type { Model } from "./model";
import { BOTS, squad } from "./squad";
import { crate, uplink } from "./sites";
import { vehicle } from "./vehicle";

export function makeModel(
  kind: UnitKind | SiteKind,
  f: Faction,
  glows: Glows,
): Model {
  if (kind === "uplink") return uplink(f);
  if (kind === "supply-crate") return crate();
  if (kind in BUILDINGS) return building(kind as BuildingKind, f, glows);
  if ((BOTS as string[]).includes(kind))
    return squad(kind as BotKind, f, glows);
  if (kind === "condor") return condor(f);
  if (kind === "goliath") return goliath(f, glows);
  return vehicle(kind as UnitKind, f, glows);
}
