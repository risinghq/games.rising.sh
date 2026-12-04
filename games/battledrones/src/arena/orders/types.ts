import type { BuildingKind, Command, Faction, World } from "../../sim/types";
import type { OpenerId } from "../../sim/openers";
import type { Frame } from "../frame";

/** A building the side wants placed when its construction is ready (world top-left, or a spot to pick). */
export interface BuildIntent {
  kind: BuildingKind;
  at: [number, number] | null;
}

export interface OrderBatch {
  commands: Command[];
  /** One line per order: "1. ok: …" or "1. refused: …". */
  results: string[];
  opener?: OpenerId;
  /** Set when a "build" started a building (or moved where a pending one goes). */
  build?: BuildIntent;
  /** Set when the building under construction was cancelled. */
  cancelBuild?: boolean;
}

/** One order being checked: the staged world, the side's frame, its fields, and the batch it adds to. */
export interface Order {
  w: World;
  fr: Frame;
  side: Faction;
  verb: string;
  o: Record<string, unknown>;
  out: OrderBatch;
}
