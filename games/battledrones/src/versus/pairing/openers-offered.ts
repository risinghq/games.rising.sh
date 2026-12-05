import { OPENER_IDS, openerBlocked, type OpenerId } from "../../sim/openers";
import { setupWorld } from "../../sim/setup";
import type { Faction, World } from "../../sim/types";
import type { DuelConfig } from "./frame";
import { matchSeed } from "./rules";

export interface OpenersOffered {
  blue: OpenerId[];
  red: OpenerId[];
  /** setupWorld({ map, seed, mutators, openers: {} }): what the opener rules were asked of. */
  world: World;
}

/**
 * The openers each side may pick under a config: those not blocked in the match's
 * own world. Building that world is costly, so the newest is kept under its key.
 */
export class OpenerCache {
  private kept: (OpenersOffered & { key: string }) | null = null;

  offered(
    c: DuelConfig,
    hostNonce: number,
    guestNonce: number,
  ): OpenersOffered {
    const seed = matchSeed(hostNonce, guestNonce);
    const key = `${c.mapId}|${seed}|${c.mutators.join(",")}`;
    if (this.kept?.key !== key) {
      const world = setupWorld({
        map: c.mapId,
        seed,
        mutators: c.mutators.slice(),
        openers: {},
      });
      const allowed = (side: Faction) =>
        OPENER_IDS.filter((id) => !openerBlocked(world, side, id));
      this.kept = { key, blue: allowed("blue"), red: allowed("red"), world };
    }
    return this.kept;
  }
}
