import type { BandPlan, BandRole } from "../../link/transport";
import type { OpenerId } from "../../sim/openers";
import type { MutatorId } from "../../sim/rules";
import type { MatchSetup } from "../../sim/setup";
import type { Faction } from "../../sim/types";
import type { DuelConfig } from "./frame";

/** What the host brings: the menu's map and mutators at the Duel tap, and its side. */
export interface HostOffer {
  /** shownMap(): a MAPS id or randomMapId(biome, seed). */
  map: string;
  mutators: readonly MutatorId[];
  /** The side the host plays (a rematch flips it). Default blue. */
  hostSide?: Faction;
}

export interface PairingOptions {
  role: BandRole;
  /** The first 16 bits of the duel build hash: parseInt(__DUEL_HASH__.slice(0, 4), 16). */
  build: number;
  /** The lobby protocol (default LOBBY_PROTO; tests play an older phone with another). */
  proto?: number;
  /** The band plan this phone transmits in (the guest: setPlan once detection settles). Default high. */
  plan?: BandPlan;
  /** Required for the host, ignored for the guest. */
  host?: HostOffer;
  /** The link's monotonic milliseconds (LinkTransport.now). */
  now: () => number;
  /** Uniform in [0, 1): the nonce draw. */
  random: () => number;
}

export type PairingPhase =
  /** Nothing heard from a phone of the other role yet (since the start or the last reset). */
  | "listening"
  /** A phone of the other role is heard; no agreed config yet. */
  | "linking"
  /** The config is agreed: the opener cards are up. */
  | "picking"
  /** Picked; waiting for the peer's pick. */
  | "waiting"
  /** This phone sent GO; waiting for the peer's. */
  | "go"
  /** Both GO: result() holds the match. */
  | "started"
  /** "Pairing failed: tap to retry" (reset() is the tap). */
  | "failed"
  /** The phones run different versions. */
  | "error";

export type PairingError =
  | {
      kind: "version";
      /** Which phone runs the older protocol (null: same protocol, other build). */ older:
        | "this"
        | "friend"
        | null;
      message: string;
    }
  | { kind: "failed"; message: string };

export interface PairingState {
  phase: PairingPhase;
  role: BandRole;
  /** This phone's nonce (0 while failed). */
  nonce: number;
  /** A frame from a phone of the other role was heard since the start (or the last reset). */
  heard: boolean;
  /** Milliseconds since the last one (Infinity: none). */
  sinceHeardMs: number;
  /** The phone heard last: its header, and, once it's this phone's peer, its nonce and whether it hears this phone. */
  peer: {
    role: BandRole;
    build: number;
    proto: number;
    nonce: number;
    hearsMe: boolean;
  } | null;
  /** Round trips (ms), oldest first, and their median. */
  rtt: { median: number | null; samples: number[] };
  /** This phone's receive quality of the peer, and the peer's of this phone (its newest frame). */
  rxq: number;
  peerRxq: number | null;
  /** The config, once agreed. */
  config: DuelConfig | null;
  /** The side this phone plays, once agreed. */
  side: Faction | null;
  /** The openers this phone may pick (empty until agreed, and when the rules allow none). */
  offered: OpenerId[];
  /** This phone's pick (null: none) once `picked`. */
  pick: OpenerId | null;
  picked: boolean;
  peerPicked: boolean;
  /** Until the pick times out (null: not picking). */
  pickLeftMs: number | null;
  go: boolean;
  peerGo: boolean;
  /** Both nonces once known: at GO the session calls transport.setSessionKey(host, guest). */
  nonces: { host: number; guest: number } | null;
  error: PairingError | null;
  /** After 8 s with nothing heard: one phone should tap Host, the other Join (the lobby offers a switch). */
  hint: { kind: "switch-role"; message: string } | null;
  /** Times pairing restarted because the peer changed its nonce or gave up. */
  restarts: number;
}

export interface PairingResult {
  role: BandRole;
  /** The side this phone commands. */
  local: Faction;
  /** setupWorld(setup) is the same world on both phones. */
  setup: MatchSetup;
  /** Input delay D (ticks). */
  delay: number;
  /** Switch the link to fast mode for the match. */
  fast: boolean;
  hostNonce: number;
  guestNonce: number;
  plan: BandPlan;
  /** The map as the game names it (gameMode.mapId). */
  mapId: string;
  config: DuelConfig;
}
