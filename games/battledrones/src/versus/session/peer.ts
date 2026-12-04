import type { BandRole, LinkPacket } from "../../link/transport";
import { CodecError } from "../codec";
import { readLobbyFrame, type LobbyFrame } from "../pairing";

const TYPE_GAME = 0b01;
const TYPE_LOBBY = 0b10;
/** A game frame's end field (its first byte: type 2, paused 1, end 2, rxq 3). */
const endField = (bits: Uint8Array): number => (bits[0]! >> 3) & 3;
const END_CODES = ["playing", "left", "desync", "decided"] as const;

/** The packet kind in a frame's first two bits: 0b01 game, 0b10 lobby, 0 for anything else. */
export function packetType(p: LinkPacket): number {
  return p.nbits >= 2 && p.bits.length ? p.bits[0]! >> 6 : 0;
}
export const isGame = (type: number): boolean => type === TYPE_GAME;
export const isLobby = (type: number): boolean => type === TYPE_LOBBY;

/**
 * The friend, in the pairing the link is keyed for: its nonce, and what its
 * newest packets said before this phone's lockstep existed. Forgotten when the
 * pairing starts over.
 */
export class Peer {
  /** Its nonce (0 before the link is keyed). */
  private nonce = 0;
  /** A game frame of its that says it plays on arrived before this phone's lockstep existed. */
  started = false;
  /** What its early game frame said if it left or aborted: such a frame starts nothing. */
  earlyEnd: "left" | "desync" | null = null;
  /** Its newest packet: a game frame of this pairing, or a lobby frame under its nonce (loading), and when. */
  last: { at: number; lobby: boolean } | null = null;
  /** Its newest game frame from before this phone's lockstep existed: the lockstep takes it first. */
  private early: { bits: Uint8Array; nbits: number; at: number } | null = null;

  constructor(private readonly role: BandRole) {}

  /** The pairing is keyed afresh: a new friend. */
  keyFor(nonce: number): void {
    this.forget();
    this.nonce = nonce;
  }

  forget(): void {
    this.nonce = 0;
    this.started = false;
    this.early = null;
    this.earlyEnd = null;
    this.last = null;
  }

  /** A lobby frame from the friend of this pairing (its role and nonce): it hasn't begun its match. Null: someone else's, or none. */
  lobbyFrame(p: LinkPacket): LobbyFrame | null {
    if (this.nonce === 0) return null;
    try {
      const f = readLobbyFrame(p.bits, p.nbits);
      return f.role !== this.role && f.nonce === this.nonce ? f : null;
    } catch (e) {
      if (e instanceof CodecError) return null;
      throw e;
    }
  }

  /**
   * A game frame of this pairing before this phone's lockstep exists: the
   * friend has started. It is dropped, as it repeats until acknowledged, but
   * the newest is kept for the lockstep (a friend that has left stops sending
   * after 2 s, and this phone may load for longer). False if it says the friend
   * left or aborted: that starts nothing here (its result may never come, and
   * the friend has gone either way).
   */
  heardEarly(p: LinkPacket): boolean {
    this.early = { bits: p.bits, nbits: p.nbits, at: p.at };
    this.last = { at: p.at, lobby: false };
    const end = END_CODES[endField(p.bits)]!;
    if (end === "left" || end === "desync") this.earlyEnd ??= end;
    if (this.earlyEnd !== null) return false;
    this.started = true;
    return true;
  }

  /** The newest early game frame, once: the new lockstep takes it first. */
  takeEarly(): { bits: Uint8Array; nbits: number; at: number } | null {
    const e = this.early;
    this.early = null;
    return e;
  }
}
