import type { UnitKind } from "../../sim/types";

export type RaidDomain = "air" | "ground" | "mixed";

/** What to call a raid led by `lead`, and what beats it (from the duel matrix, tools/balance.ts). */
export function raidAdvice(
  domain: RaidDomain,
  lead: UnitKind,
): { what: string; advice: string } {
  if (domain === "mixed")
    return { what: "strike force", advice: "Flak and Mastodons, or a Turret" };
  if (domain === "air") {
    if (lead === "hornet")
      return { what: "bombers", advice: "Flak, Raptors or a SAM" };
    if (lead === "condor")
      return { what: "dropships", advice: "Flak, Raptors or a SAM" };
    return { what: "drones", advice: "Flak, Raptors or a Turret" };
  }
  switch (lead) {
    case "goliath":
      // (the answers GOLIATH.md tunes it against; its Menders are the next thing to shoot)
      return {
        what: "Goliath",
        advice: "Rocket Squads, Wasps, Lancers or Hornets",
      };
    case "mastodon":
      return { what: "Mastodons", advice: "Rocket Squads, Lancers or Wasps" };
    case "trooper":
      return { what: "troops", advice: "Mortars, Turrets or Snipers" };
    case "rocket-squad":
      return { what: "rocket troops", advice: "Troopers, Mortars or Snipers" };
    case "sniper":
      return { what: "snipers", advice: "rush them with Stingers or Wasps" };
    case "mortar":
      return { what: "artillery", advice: "close in with Stingers or Wasps" };
    case "lancer":
      return { what: "Lancers", advice: "Stingers or Hornets" };
    default:
      return { what: "tanks", advice: "Mastodons, Wasps or a Turret" };
  }
}
