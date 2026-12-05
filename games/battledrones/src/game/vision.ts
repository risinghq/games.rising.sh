import { BUILDINGS } from "../sim/balance";
import { isVisible } from "../sim/fog";
import { unitSeenBy } from "../sim/infantry";
import type { Building, Faction, Unit, World } from "../sim/types";
import { buildingCenter } from "../sim/world";

/** The two things the viewer can change about what it sees. */
export interface VisionSource {
  /** Debug and the battle viewer: false shows the whole battlefield. */
  fogOn(): boolean;
  /** Whose fog of war the view shows when it is on. */
  side(): Faction;
}

/** What the local player may see: the fog of war, and the rules for what it hides. */
export class Vision {
  constructor(
    private readonly world: World,
    private readonly source: VisionSource,
  ) {}

  /** Is the tile at (x, y) in sight? */
  tileVisible(x: number, y: number): boolean {
    if (!this.source.fogOn()) return true;
    return isVisible(
      this.world,
      this.source.side(),
      Math.floor(x),
      Math.floor(y),
    );
  }

  /** Is `faction` the side whose eyes the view looks through (or the fog off)? */
  isOwn(faction: string): boolean {
    return faction === this.source.side() || !this.source.fogOn();
  }

  /**
   * May the local player see this unit? Ours always; an enemy when its tile
   * is in sight and it isn't a Sniper Team hidden in the woods (unitSeenBy).
   */
  unitVisible(u: Unit): boolean {
    if (this.isOwn(u.faction)) return true;
    return unitSeenBy(this.world, this.source.side(), u);
  }

  buildingShown(b: Building): boolean {
    const side = this.source.side();
    if (!this.source.fogOn()) return true;
    if (b.faction === side || this.world.fog[side].known.has(b.id)) return true;
    const c = buildingCenter(b);
    return this.tileVisible(c.x, c.y);
  }

  /**
   * Does the blast of a building dying at (x, y) go off on screen? Its own
   * sight dies with it (the fog may already be recomputed without it: every
   * third tick, at the end of the step), so ours always do. So does every
   * blast in the tick that decides the match, the HQ's among them: the finale
   * glides onto it and the match is over (render/entities/ drops its
   * ghosts then too). Otherwise an enemy's goes off only where we can see
   * part of its footprint — one that falls in the fog stays standing, as
   * remembered, until we look again (render/entities/).
   */
  buildingBlastShown(x: number, y: number, size: number): boolean {
    if (!this.source.fogOn() || this.world.winner) return true;
    // (the death event right after the explosion says whose it was; a Gantry is always in sight)
    for (const e of this.world.fx)
      if (
        e.type === "death" &&
        e.buildingKind !== null &&
        e.x === x &&
        e.y === y
      ) {
        if (
          e.faction === this.source.side() ||
          BUILDINGS[e.buildingKind].alwaysVisible
        )
          return true;
        break;
      }
    const x0 = x - size / 2;
    const y0 = y - size / 2;
    for (let dy = 0; dy < size; dy++)
      for (let dx = 0; dx < size; dx++)
        if (this.tileVisible(x0 + dx + 0.5, y0 + dy + 0.5)) return true;
    return false;
  }
}
