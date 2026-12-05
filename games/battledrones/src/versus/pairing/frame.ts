import { BIOMES, parseRandomMapId, randomMapId } from "../../sim/mapgen";
import { MAPS } from "../../sim/maps";
import { OPENER_IDS, type OpenerId } from "../../sim/openers";
import { MUTATOR_IDS, isMutatorId, type MutatorId } from "../../sim/rules";
import { DUEL_SIDES } from "../../sim/sides";
import type { Faction } from "../../sim/types";
import type { BandRole } from "../../link/transport";
import { BitReader, BitWriter, CodecError } from "../codec";

/** The lobby protocol's version: bumped with any change to the frame or the rules, so the lobby can say which phone is older. */
export const LOBBY_PROTO = 1;
/** The longest lobby frame (a random map, and GO). */
export const LOBBY_FRAME_MAX = 157;

export const TYPE_LOBBY = 0b10;
/** `hold` and `echo` saying nothing usable: no ping heard, or one heard too long ago. */
export const HOLD_NONE = 127;
const HOLD_BITS = 7;
/** Map codes 8… are random maps, BIOMES order. */
const MAP_RANDOM = 8;
const MUTATOR_BITS = 12;
/** type, role, proto and build: the part every protocol version shares. */
const HEADER_BITS = 2 + 1 + 4 + 16;
/** The input delay's range (ticks): the frame's 3-bit `delay` field holds D − 3. */
export const DELAY_MIN = 3;
export const DELAY_MAX = 8;

// ------------------------------------------------------------- the frame ---

/** What a match is played under, as both phones agree on it. */
export interface DuelConfig {
  /** The map as the game names it: a MAPS id, or randomMapId(biome, seed). */
  mapId: string;
  /** In MUTATOR_IDS order, no repeats. */
  mutators: MutatorId[];
  /** Input delay D, 3–8 ticks. */
  delay: number;
  /** The side the host plays. */
  hostSide: Faction;
  /** The match starts in fast mode. */
  fast: boolean;
}

/** The part of a lobby frame every protocol version lays out the same way. */
export interface LobbyHeader {
  role: BandRole;
  proto: number;
  build: number;
}

export interface LobbyFrame extends LobbyHeader {
  nonce: number;
  heard: number;
  rxq: number;
  ping: number;
  echo: number;
  hold: number;
  /** The host's offer (null from a guest, and from a host with nothing to offer yet). */
  config: DuelConfig | null;
  confHash: number;
  /** null: none (not picked yet, or no opener allowed). */
  pick: OpenerId | null;
  picked: boolean;
  go: boolean;
  /** With GO: the peer's pick as this phone holds it (null otherwise). */
  theirs: OpenerId | null;
}

const ROLES: readonly BandRole[] = ["host", "guest"];
/** The maps a duel can be played on, in their frame codes' order: the 2-player ones (a four-player map is no duel). */
export const DUEL_MAPS = MAPS.filter((m) => m.players !== 4);
const PICK_NONE = 3;

const pickCode = (p: OpenerId | null): number =>
  p === null ? PICK_NONE : OPENER_IDS.indexOf(p);
const pickOf = (code: number): OpenerId | null => OPENER_IDS[code] ?? null;

/** A map's code in the frame (and a random map's seed). Throws RangeError for a map no frame can name (a ninth built-in map needs a wider field, and a new LOBBY_PROTO). */
export function mapCode(mapId: string): { code: number; seed: number | null } {
  const i = DUEL_MAPS.findIndex((m) => m.id === mapId);
  if (i >= 0 && i < MAP_RANDOM) return { code: i, seed: null };
  const r = parseRandomMapId(mapId);
  const b = r ? BIOMES.indexOf(r.biome) : -1;
  if (r && b >= 0 && MAP_RANDOM + b < 16)
    return { code: MAP_RANDOM + b, seed: r.seed };
  throw new RangeError(`map ${mapId} can't be named in a lobby frame`);
}

export function checkField(name: string, v: number, bits: number): void {
  if (!Number.isInteger(v) || v < 0 || v >= 2 ** bits)
    throw new RangeError(`lobby frame ${name} ${v}: ${bits} bits`);
}

/** Encode a lobby frame (MSB-first). Throws RangeError on a field out of range: a bug, never the air. */
export function writeLobbyFrame(f: LobbyFrame): {
  bits: Uint8Array;
  nbits: number;
} {
  checkField("proto", f.proto, 4);
  checkField("build", f.build, 16);
  checkField("nonce", f.nonce, 16);
  checkField("heard", f.heard, 16);
  checkField("rxq", f.rxq, 3);
  checkField("ping", f.ping, 8);
  checkField("echo", f.echo, 8);
  checkField("hold", f.hold, HOLD_BITS);
  checkField("confHash", f.confHash, 16);
  if (f.config && f.role !== "host")
    throw new RangeError("only the host's frame carries a config");
  if (f.go && !f.picked) throw new RangeError("GO before picking");
  const wr = new BitWriter();
  wr.bits(TYPE_LOBBY, 2);
  wr.bit(f.role === "host" ? 0 : 1);
  wr.bits(f.proto, 4);
  wr.bits(f.build, 16);
  wr.bits(f.nonce, 16);
  wr.bits(f.heard, 16);
  wr.bits(f.rxq, 3);
  wr.bits(f.ping, 8);
  wr.bits(f.echo, 8);
  wr.bits(f.hold, HOLD_BITS);
  wr.bit(f.config ? 1 : 0);
  if (f.config) {
    const c = f.config;
    const m = mapCode(c.mapId);
    wr.bits(m.code, 4);
    if (m.seed !== null) wr.bits(m.seed, 32);
    for (const id of c.mutators)
      if (!isMutatorId(id)) throw new RangeError(`no mutator ${id}`);
    if (MUTATOR_IDS.length > MUTATOR_BITS)
      throw new RangeError(
        "more mutators than the frame's field: widen it, and bump LOBBY_PROTO",
      );
    for (const id of MUTATOR_IDS) wr.bit(c.mutators.includes(id) ? 1 : 0);
    for (let i = MUTATOR_IDS.length; i < MUTATOR_BITS; i++) wr.bit(0);
    if (
      !Number.isInteger(c.delay) ||
      c.delay < DELAY_MIN ||
      c.delay > DELAY_MAX
    )
      throw new RangeError(`input delay ${c.delay}`);
    wr.bits(c.delay - DELAY_MIN, 3);
    wr.bit(c.hostSide === "blue" ? 0 : 1);
    wr.bit(c.fast ? 1 : 0);
  }
  wr.bits(f.confHash, 16);
  wr.bits(pickCode(f.pick), 2);
  wr.bit(f.picked ? 1 : 0);
  wr.bit(f.go ? 1 : 0);
  if (f.go) wr.bits(pickCode(f.theirs), 2);
  return { bits: wr.bytes(), nbits: wr.nbits };
}

/** The type, role, proto and build: readable whatever the sender's protocol. Throws CodecError if it isn't a lobby frame. */
export function readLobbyHeader(bits: Uint8Array, nbits: number): LobbyHeader {
  const rd = new BitReader(bits, nbits);
  if (rd.bits(2) !== TYPE_LOBBY) throw new CodecError("not a lobby frame");
  const role = ROLES[rd.bit()]!;
  return { role, proto: rd.bits(4), build: rd.bits(16) };
}

/**
 * Read a lobby frame of this protocol. Throws CodecError on anything
 * malformed: another type, a read past `nbits`, a map, mutator or delay code
 * outside its table, a config from a guest, GO without a pick.
 */
export function readLobbyFrame(bits: Uint8Array, nbits: number): LobbyFrame {
  const head = readLobbyHeader(bits, nbits);
  const rd = new BitReader(bits, nbits, HEADER_BITS);
  const nonce = rd.bits(16);
  const heard = rd.bits(16);
  const rxq = rd.bits(3);
  const ping = rd.bits(8);
  const echo = rd.bits(8);
  const hold = rd.bits(HOLD_BITS);
  let config: DuelConfig | null = null;
  if (rd.bit()) {
    if (head.role !== "host") throw new CodecError("a config from the guest");
    const code = rd.bits(4);
    let mapId: string;
    if (code < DUEL_MAPS.length) mapId = DUEL_MAPS[code]!.id;
    else if (code >= MAP_RANDOM && code < MAP_RANDOM + BIOMES.length)
      mapId = randomMapId(BIOMES[code - MAP_RANDOM]!, rd.bits(32));
    else throw new CodecError(`map code ${code}`);
    const mutators: MutatorId[] = [];
    for (let i = 0; i < MUTATOR_BITS; i++) {
      if (!rd.bit()) continue;
      const id = MUTATOR_IDS[i];
      if (!id) throw new CodecError(`mutator bit ${i}`);
      mutators.push(id);
    }
    const delay = DELAY_MIN + rd.bits(3);
    if (delay > DELAY_MAX) throw new CodecError(`input delay ${delay}`);
    const hostSide = DUEL_SIDES[rd.bit()]!;
    const fast = rd.bit() === 1;
    config = { mapId, mutators, delay, hostSide, fast };
  }
  const confHash = rd.bits(16);
  const pick = pickOf(rd.bits(2));
  const picked = rd.bit() === 1;
  const go = rd.bit() === 1;
  if (go && !picked) throw new CodecError("GO before picking");
  const theirs = go ? pickOf(rd.bits(2)) : null;
  return {
    ...head,
    nonce,
    heard,
    rxq,
    ping,
    echo,
    hold,
    config,
    confHash,
    pick,
    picked,
    go,
    theirs,
  };
}
