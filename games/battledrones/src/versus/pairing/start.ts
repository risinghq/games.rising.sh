import type { BandPlan, BandRole } from "../../link/transport";
import type { OpenerId } from "../../sim/openers";
import type { MatchSetup } from "../../sim/setup";
import { DUEL_SIDES } from "../../sim/sides";
import type { Faction } from "../../sim/types";
import type { DuelConfig } from "./frame";
import { matchSeed } from "./rules";
import type { PairingResult } from "./types";

export interface StartInput {
  role: BandRole;
  plan: BandPlan;
  config: DuelConfig;
  /** This phone's side, its pick and the peer's. */
  local: Faction;
  mine: OpenerId | null;
  theirs: OpenerId | null;
  hostNonce: number;
  guestNonce: number;
}

/** The match both phones start once each has said GO. */
export function startResult(s: StartInput): PairingResult {
  // (blue's first on both phones, so anything that serializes the setup writes the same bytes)
  const openers: MatchSetup["openers"] = {};
  for (const side of DUEL_SIDES) {
    const id = side === s.local ? s.mine : s.theirs;
    if (id) openers[side] = id;
  }
  const config = { ...s.config, mutators: s.config.mutators.slice() };
  return {
    role: s.role,
    local: s.local,
    setup: {
      map: config.mapId,
      seed: matchSeed(s.hostNonce, s.guestNonce),
      mutators: config.mutators.slice(),
      openers,
    },
    delay: config.delay,
    fast: config.fast,
    hostNonce: s.hostNonce,
    guestNonce: s.guestNonce,
    plan: s.plan,
    mapId: config.mapId,
    config,
  };
}
