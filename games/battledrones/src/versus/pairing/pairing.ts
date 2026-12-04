/**
 * Pairing for sound duels (SOUND-DUEL.md "Pairing"): the lobby protocol that
 * turns two phones hearing each other into one agreed match. Each phone
 * repeats one lobby frame describing its whole state, rebuilt for every
 * packet; there are no requests and no replies, so a lost, repeated or late
 * frame only delays the next step, and the two phones converge on the same
 * config, seed, input delay and openers whatever the air does in between.
 *
 * The host (the phone that tapped Host) owns the config: the menu's map and
 * mutators, its side (a rematch flips it), and two things it measures — fast
 * mode from both phones' receive quality, and the input delay D from the
 * median round trip and the starting mode's packet period (delayFor). It
 * offers the config once the guest hears it, and freezes it the first time
 * it hears the guest hash the same thing. The confHash covers both nonces,
 * so an equal hash also proves the peer heard this phone's fresh nonce: a
 * recording of another session can't produce one.
 * Then both phones pick openers, set GO once they hold the peer's equal hash
 * and final pick, and start once they've sent GO and heard the peer's GO (or
 * any game frame under the session CRC: the peer started first).
 *
 * Engine-free: no DOM, no timers; the clock (the link's) and the nonce draw
 * are injected. The session drives it:
 *
 *   const pairing = new Pairing({ role, build, now: () => link.now(), random: Math.random, host: { map, mutators, hostSide }, plan })
 *   link.send([{ ...pairing.frame(), key: 0 }])           // once, so the first packet carries something
 *   for each slot at of link.slots():  pairing.slot(at); link.send([{ ...pairing.frame(), key: 0 }])
 *   for each packet p of link.poll():  pairing.receive(p); pairing.setRxq(rxqOf(p.snrDb))
 *   the guest, as plan detection settles:  pairing.setPlan(link.stats().plan)
 *   the lobby:  pairing.state(), pairing.pick(id)
 *   the retry tap (or any lobby restart):  pairing.reset(); link.send([{ ...pairing.frame(), key: 0 }])  // at once: the
 *     frame on the link is the old pairing's, maybe its GO, which the friend would accept and start on alone
 *   once state().go:  link.setSessionKey(state().nonces.host, state().nonces.guest)
 *   once result() isn't null: load the match (keep sending frame() until the first game frame)
 *
 * Lobby frame, MSB-first:
 *
 *   type 2 (10)  role 1 (0 host, 1 guest)  proto 4  build 16
 *   nonce 16 (1…65535; 0: none)  heard 16 (the peer nonce this phone hears; 0: none)  rxq 3
 *   ping 8 (link clock at the start of the packet carrying it, 10 ms units, mod 256)
 *   echo 8 (the newest peer ping heard)  hold 7 (10 ms units from hearing it to this packet's start; 127: too old, or none)
 *   hasConfig 1 (host only), then: map 4 (0–5: MAPS index; 8–12: random map of BIOMES[map − 8], then seed 32)
 *     mutators 12 (MUTATOR_IDS order, first mutator first)  delay 3 (D − 3)  hostSide 1 (0: the host plays blue)  fast 1
 *   confHash 16 (0: none yet)  pick 2 (OPENER_IDS index; 3: none)  picked 1  go 1, then theirs 2 (the peer's pick as held here)
 *
 * The longest frame (a random map and GO) is 157 bits.
 *
 * Where the spec is silent:
 *  - a nonce is drawn at construction, at reset() (the retry tap), and when
 *    the peer gives up. A restart the peer causes otherwise keeps this
 *    phone's nonce (the peer's next incarnation has already heard it), so
 *    two phones never chase each other's changes;
 *  - a failed phone sends nonce 0 (none) with `heard` naming the phone it
 *    gave up on, until its retry tap. Only that phone starts over, and it
 *    draws a fresh nonce as it does, so a copy of the gave-up still on the
 *    air or replayed later names a nonce no longer in use. A gave-up naming
 *    anyone else (another pair's failed phone nearby, a recording, 0) does
 *    nothing;
 *  - which frames may change the peer: until the peer hears this phone,
 *    nothing is agreed and the newest nonce heard is the peer (its HELLO),
 *    so two phones that each first caught a recording still find each other.
 *    Once the peer hears this phone, only a phone that hears this phone's
 *    current nonce can take over — the peer's next incarnation after a reset
 *    or reload, the one phone that can know it — and only once 3 of its
 *    packets are heard with nothing from the peer (a newest frame that hears
 *    this phone) in between. The peer's next incarnation does that within a
 *    few packets, as the old one has gone quiet; one damaged frame, or a
 *    third phone that hears this phone while the peer is still heard, never
 *    does. The nonce replaced is retired, so its late frames are ignored,
 *    unless the phone that took over is then silent for 2 s while the
 *    retired one still hears this phone: a third phone that came and went
 *    can't strand the real peer. Every other frame (a recording, the peer
 *    before it hears this phone's new nonce) is ignored;
 *  - a GO that doesn't name this phone's current nonce in `heard` is no GO
 *    here (another phone's, or for this phone before a reset), but still its
 *    sender's HELLO: a phone whose GO is on the air when its friend resets
 *    meets the friend's next incarnation, which takes over as above. A GO
 *    that names this phone from a nonce that isn't the peer's — a phone
 *    taking over, or in the frame that introduces its nonce — is one from a
 *    nonce that never said hello: a failure;
 *  - the peer's GO is accepted only if, besides the spec's three checks, its
 *    own pick is the one this phone holds for the peer (committed in this
 *    phone's GO; before that, the peer's newest frame's, else the GO's own)
 *    and one the config allows the peer's side. Both phones then check both
 *    picks and the hash, so a phone that starts on the other's game frame
 *    starts the match the other checked;
 *  - the host offers a config once the guest hears it and it holds 3 round
 *    trips and 10 frames each way since it first heard the guest, so D has a
 *    median and fast a full window: a fast one at once, a robust one only
 *    once the windows have also said robust for 8 more of its frames in a row
 *    (ROBUST_WAIT_FRAMES: a receiver's first packets after lock read low at
 *    the modem's ±300 ppm, and would start a good link robust). It freezes on
 *    a guest hash (from a frame that hears it) equal to any of its offers
 *    since the last restart, not only the newest: the guest held that one,
 *    and D near a boundary can't then keep the two apart;
 *  - only the newest frame from the peer moves the echo, takes a round trip,
 *    counts toward the rxq window, updates the guest's copy of the config, or
 *    says where the peer stands: its pick, and whether it is ready under this
 *    phone's hash. Newest is one on time (its arrival minus its ping near the
 *    median of the peer's last frames') whose ping is ahead of the echo's. A
 *    pick is final within one pairing, but a peer that started over under the
 *    same nonce says so in its next frames, and its next pick replaces the
 *    old one; only a GO commits a pick for the match. Duplicates and late
 *    frames still count for what is final once said (hearing this phone, a
 *    hash the host freezes on, GO), so they can delay pairing, never fork it;
 *  - before picking, a frame says pick 3, picked 0. When no opener is allowed
 *    for this side, the pick is "none" at once. The peer's pick must be one
 *    the config allows its side before this phone sets GO. A restart clears
 *    both picks and restarts the 20 s;
 *  - "nothing heard" counts only frames of the other role (two phones in the
 *    same band can't hear each other, but a frame-level link delivers them);
 *  - a version error takes 3 frames of another version within 5 s, and none
 *    count while the peer is there (heard hearing this phone in the last
 *    2 s): a stray frame from a phone nearby on an old build, or a tape of
 *    one, can't end a pairing. With equal protos neither phone can say which
 *    is older;
 *  - the host's mutators go in MUTATOR_IDS order, without those its map bans
 *    (as activeMutators() gives them: setupWorld would drop them anyway);
 *  - the period is the median of the last 5 slot intervals (a superframe's
 *    sync makes one in ten longer), 200 ms before two slots; before any slot
 *    the next start is now;
 *  - a round trip is never below zero: one read up to 10 ms below (hold's
 *    rounding, near zero latency) counts as 0. The median of an even number
 *    of round trips is the mean of the middle two;
 *  - "sent GO" means a slot came after a GO frame was built. A GO on the air
 *    can't be taken back: a phone that then fails or resets may leave its
 *    friend started, and waiting for it to load;
 *  - round trips and the rxq windows measure the link, not the pairing: they
 *    survive restarts and resets. The echo and what "on time" is start over
 *    with each new peer nonce (it may be another phone, on another clock);
 *  - this phone's own rxq window takes the frames built since it heard a
 *    peer, not every frame on the air since: the one that goes out as it
 *    first hears was built before, saying rxq 0. A host that hears its guest
 *    last (the guest hearing it already, the round trips quick to come) made
 *    its first offer as its tenth frame went out, with that 0 in the window:
 *    robust, which the guest echoed and the host froze on. Over RoomLink (both
 *    plans, 20 and 40 cm, 12 rooms each, at most ±100 ppm) 10 of 48 pairings
 *    started robust with it, 2 without: a link at 9 dB, and one at 13 whose
 *    first frames, while the SNR's running mean settled, read under 12 (which
 *    ROBUST_WAIT_FRAMES now waits out);
 *
 * Deviation: `hold` is 7 bits (127: too old), not 5 (31), so the longest
 * frame is 157 bits rather than 155 (the low plan carries 186). The frame for
 * a packet is built at the slot before it, so the newest ping a phone holds
 * is from one own period plus up to one peer period before the start: 200–400
 * ms in the high plan's robust mode, 400–800 ms in the low plan's, plus a
 * peer period for each packet lost. Five bits (up to 300 ms) would discard
 * every round trip for about half the phase relationships between the two
 * phones' packets in the high plan, and all of them in the low plan, and the
 * host could never compute D. (Over PacketAir, steady holds ran 210–400 ms
 * with 200 ms packets, where 20 of 40 phase offsets fitted 5 bits, and
 * 410–800 ms with 400 ms packets, where none of 80 did.) Seven bits hold
 * 1,260 ms.
 */
import type { BandPlan, BandRole, LinkPacket } from "../../link/transport";
import { MAPS, mapBansMutator } from "../../sim/maps";
import { OPENER_IDS, allowedOpener, type OpenerId } from "../../sim/openers";
import { MUTATOR_IDS, isMutatorId } from "../../sim/rules";
import type { MatchSetup } from "../../sim/setup";
import type { Faction } from "../../sim/types";
import { CodecError } from "../codec";
import { LOBBY_PROTO, SIDES, TYPE_LOBBY, checkField, mapCode, readLobbyFrame, readLobbyHeader, writeLobbyFrame, type DuelConfig, type LobbyFrame, type LobbyHeader } from "./frame";
import { LinkQuality } from "./link-quality";
import { LinkTiming } from "./link-timing";
import { OpenerCache } from "./openers-offered";
import { PeerSeat } from "./peer-seat";
import { FAILED_MESSAGE, NOTHING_HEARD_MESSAGE, NOTHING_HEARD_MS, PICK_TIMEOUT_MS, RTT_MIN, VERSION_MESSAGE, confHash, delayFor, matchSeed, packetMs } from "./rules";
import type { HostOffer, PairingError, PairingOptions, PairingPhase, PairingResult, PairingState } from "./types";

/** Offers the host remembers for the freeze. */
const OFFERS_KEPT = 8;
/** A version mismatch takes this many frames of another version within MISMATCH_WINDOW_MS (and no peer there): one stray frame isn't a verdict. */
const MISMATCH_FRAMES = 3;
const MISMATCH_WINDOW_MS = 5000;

const other = (f: Faction): Faction => (f === "blue" ? "red" : "blue");

interface Agreed {
  config: DuelConfig;
  hash: number;
}

export class Pairing {
  readonly role: BandRole;
  readonly build: number;
  readonly proto: number;
  private plan: BandPlan;
  private readonly host: Required<HostOffer> | null;
  private readonly now: () => number;
  private readonly random: () => number;

  private nonce: number;
  /** The 8 s hint counts from here (construction or reset). */
  private startAt: number;
  private heardAny = false;
  private lastHeardAt = -Infinity;
  private peerHead: LobbyHeader | null = null;
  private versionError: PairingError | null = null;
  /** Arrival times of recent frames of another version (none while a peer is there). */
  private readonly mismatches: number[] = [];
  private failed = false;
  /** While failed: the nonce of the phone this one gave up on (its frames' `heard`; 0: none). */
  private gaveUpOn = 0;

  // the link (round trips and receive quality survive restarts)
  private readonly timing = new LinkTiming();
  private readonly quality = new LinkQuality();
  /** The newest frame built: its rxq, whether it said GO, and whether this phone had heard a peer then. */
  private built: { rxq: number; go: boolean; heard: boolean } | null = null;
  private rxq = 0;
  private peerRxq: number | null = null;

  // the pairing (a restart clears it)
  private readonly seat = new PeerSeat();
  private readonly openers = new OpenerCache();
  private restarts = 0;
  /** Host: the config of the newest frame, recent distinct offers, and the frozen one. */
  private offer: Agreed | null = null;
  private offers: Agreed[] = [];
  private frozen: Agreed | null = null;
  /** Guest: the host's config from its newest frame, with the host's hash; locked at GO. */
  private held: Agreed | null = null;
  private locked: Agreed | null = null;
  private agreedAt: number | null = null;
  private myPick: OpenerId | null = null;
  private picked = false;
  /** The peer's pick as its newest frame (or its GO) says it (null: not picked, as far as this phone knows). */
  private peerPick: { pick: OpenerId | null } | null = null;
  /** The peer's newest frame said picked = 1 under this phone's confHash: that hash. */
  private peerReady: number | null = null;
  private go = false;
  private theirs: OpenerId | null = null;
  private goSent = false;
  private peerGo = false;
  private peerStarted = false;
  private done: PairingResult | null = null;

  constructor(o: PairingOptions) {
    checkField("build", o.build, 16);
    this.role = o.role;
    this.build = o.build;
    this.proto = o.proto ?? LOBBY_PROTO;
    checkField("proto", this.proto, 4);
    this.plan = o.plan ?? "high";
    this.now = o.now;
    this.random = o.random;
    this.host = o.role === "host" ? hostOffer(o.host) : null;
    this.nonce = this.draw();
    this.startAt = o.now();
  }

  // ------------------------------------------------------------- driving ---

  /** A packet started at `at` (link clock), carrying the newest frame built. */
  slot(at: number): void {
    this.timing.slot(at);
    const b = this.built;
    if (b) {
      if (b.heard) this.quality.sent(b.rxq);
      if (b.go && this.go) this.goSent = true;
    }
    this.update();
    this.maybeStart();
  }

  /** The frame for the next packet: hand every one to transport.send() (key 0). */
  frame(): { bits: Uint8Array; nbits: number } {
    this.update();
    this.tryGo();
    const stamp = this.timing.stampFrame(this.timing.nextStart(this.now()));
    const active = !this.failed;
    let config: DuelConfig | null = null;
    if (this.role === "host" && active) {
      if (!this.frozen) this.offerNow();
      config = (this.frozen ?? this.offer)?.config ?? null;
    }
    const f: LobbyFrame = {
      role: this.role,
      proto: this.proto,
      build: this.build,
      nonce: this.nonce,
      // (a failed phone names the phone it gave up on: that pairing alone starts over)
      heard: active ? this.seat.nonce : this.gaveUpOn,
      rxq: this.rxq,
      ...stamp,
      config,
      confHash: active ? this.ownHash() : 0,
      pick: this.picked ? this.myPick : null,
      picked: this.picked,
      go: this.go,
      theirs: this.go ? this.theirs : null
    };
    this.built = { rxq: this.rxq, go: this.go, heard: this.heardAny };
    return writeLobbyFrame(f);
  }

  /** A packet from the link: lobby frames, and game frames (one under the session CRC means the peer has started). */
  receive(p: LinkPacket): void {
    this.update();
    if (this.done || p.nbits < 2 || !p.bits.length) return;
    const type = p.bits[0]! >> 6;
    if (type === 0b01) {
      if (p.session && this.go) {
        this.peerStarted = true;
        this.maybeStart();
      }
      return;
    }
    if (type !== TYPE_LOBBY) return;
    let head: LobbyHeader;
    try {
      head = readLobbyHeader(p.bits, p.nbits);
    } catch (e) {
      if (e instanceof CodecError) return;
      throw e;
    }
    // (a phone of this role is no peer: in the air two hosts, or two guests, can't hear each other at all)
    if (head.role === this.role) return;
    this.heardAny = true;
    this.lastHeardAt = p.at;
    if (head.proto !== this.proto || head.build !== this.build) {
      this.otherVersionHeard(head, p.at);
      return;
    }
    this.peerHead = head;
    let f: LobbyFrame;
    try {
      f = readLobbyFrame(p.bits, p.nbits);
    } catch (e) {
      if (e instanceof CodecError) return;
      throw e;
    }
    if (this.versionError || this.failed) {
      this.peerRxq = f.rxq;
      return;
    }
    this.lobby(f, p.at);
    this.update();
    this.tryGo();
    this.maybeStart();
  }

  /** This phone's receive quality of the peer (rxqOf(snrDb)); it rides along from the next frame. */
  setRxq(rxq: number): void {
    this.rxq = Math.max(0, Math.min(7, Math.floor(rxq) || 0));
  }

  /** The guest's plan, once it locks a host (the confHash covers it). */
  setPlan(plan: BandPlan): void {
    if (!this.go) this.plan = plan;
  }

  /** Pick an opener the config allows this phone's side. False if it isn't time to pick or the rules don't allow it. */
  pick(id: OpenerId): boolean {
    this.update();
    const a = this.agreed();
    if (!a || this.picked || this.failed || this.versionError || !this.offeredFor(a.config, this.sideOf(a.config)).includes(id)) return false;
    this.choose(id);
    return true;
  }

  /**
   * Start over with a fresh nonce: the retry tap after "Pairing failed", or
   * any restart the lobby wants. Hand frame() to the link at once: the frame
   * it holds is the old pairing's, maybe its GO, which the friend would
   * accept and start on alone.
   */
  reset(): void {
    this.restart(false);
    this.seat.forgetRetired();
    this.failed = false;
    this.gaveUpOn = 0;
    this.versionError = null;
    this.mismatches.length = 0;
    this.done = null;
    this.nonce = this.draw();
    this.startAt = this.now();
    this.heardAny = false;
  }

  // ------------------------------------------------------------- reading ---

  state(): PairingState {
    this.update();
    const now = this.now();
    const a = this.agreed();
    const side = a ? this.sideOf(a.config) : null;
    const head = this.peerHead;
    const nonces = this.nonces();
    return {
      phase: this.phase(),
      role: this.role,
      nonce: this.nonce,
      heard: this.heardAny,
      sinceHeardMs: this.heardAny ? now - this.lastHeardAt : Infinity,
      peer: head && { ...head, nonce: this.seat.nonce, hearsMe: this.seat.hearsMe },
      rtt: { median: this.timing.rttMedian(), samples: this.timing.rttSamples() },
      rxq: this.rxq,
      peerRxq: this.peerRxq,
      config: a ? { ...a.config, mutators: a.config.mutators.slice() } : null,
      side,
      offered: a && side ? this.offeredFor(a.config, side).slice() : [],
      pick: this.myPick,
      picked: this.picked,
      peerPicked: this.peerPick !== null,
      pickLeftMs: this.agreedAt !== null && !this.picked ? Math.max(0, PICK_TIMEOUT_MS - (now - this.agreedAt)) : null,
      go: this.go,
      peerGo: this.peerGo || this.peerStarted,
      nonces: nonces && { host: nonces[0], guest: nonces[1] },
      error: this.versionError ?? (this.failed ? { kind: "failed", message: FAILED_MESSAGE } : null),
      hint:
        !this.heardAny && !this.done && now - this.startAt >= NOTHING_HEARD_MS ? { kind: "switch-role", message: NOTHING_HEARD_MESSAGE } : null,
      restarts: this.restarts
    };
  }

  /** The match, once both phones said GO (null until then). */
  result(): PairingResult | null {
    if (!this.done) return null;
    const r = this.done;
    return { ...r, setup: { ...r.setup, mutators: r.setup.mutators.slice(), openers: { ...r.setup.openers } }, config: { ...r.config, mutators: r.config.mutators.slice() } };
  }

  // ---------------------------------------------------------- the frames ---

  /**
   * A phone of another version nearby, or a tape of one, can't end a pairing:
   * while the peer is there it is ignored, and before that it takes
   * MISMATCH_FRAMES of its frames within MISMATCH_WINDOW_MS.
   */
  private otherVersionHeard(head: LobbyHeader, at: number): void {
    if (this.seat.isLive(at)) return;
    this.peerHead = head;
    const ts = this.mismatches;
    if (ts[ts.length - 1] !== at) ts.push(at);
    while (at - ts[0]! > MISMATCH_WINDOW_MS) ts.shift();
    if (ts.length >= MISMATCH_FRAMES) this.mismatch(head);
  }

  /**
   * A lobby frame from a phone of the other role, same version. Decides
   * whether its nonce is this phone's peer (adopting, taking over, starting
   * over or ignoring), takes the link measurements and where the peer stands
   * from the newest frame, then what the frame says that is final once said.
   */
  private lobby(f: LobbyFrame, at: number): void {
    // a GO that doesn't name this phone's nonce is no GO here (another phone's, or for this phone before a reset),
    // but its sender still says hello: a phone whose GO is on the air must be able to meet the peer's next incarnation
    if (f.go && f.heard !== this.nonce) f = { ...f, go: false, theirs: null };
    if (f.nonce === 0) {
      // a phone that gave up names the phone it gave up on: that pairing alone starts over
      if (f.heard === this.nonce) this.peerGaveUp();
      return;
    }
    const was = this.seat.nonce;
    const meeting = this.seat.meet(f, this.nonce, at);
    if (meeting === "ignore") return;
    if (meeting === "fail") return this.fail(was);
    const introduced = meeting !== "same";
    if (meeting === "takeover") {
      this.seat.leave(f.nonce);
      this.restart(true);
    }
    if (introduced) {
      this.seat.adopt(f.nonce);
      this.timing.forgetPeerClock();
    }
    const me = f.heard === this.nonce;
    if (me) this.seat.hearsMe = true;
    // (before the hash is compared below: from here the host's own hash is the frozen one)
    if (this.role === "host" && !this.frozen && me && f.confHash !== 0) {
      const o = this.offers.find((x) => x.hash === f.confHash);
      if (o) this.frozen = o;
    }
    if (this.timing.hearPing(f.ping, at)) {
      this.peerRxq = f.rxq;
      if (me) {
        this.quality.heard(f.rxq);
        this.timing.roundTrip(f.echo, f.hold, at);
        this.seat.live(at);
      }
      if (this.role === "guest" && f.config && !this.locked) this.held = { config: f.config, hash: f.confHash };
      // where the peer stands now: a peer that started over under the same nonce says so here, and its next pick
      // replaces the one it made before (only its GO, or this phone's own, commits a pick for the match)
      this.peerPick = me && f.picked ? { pick: f.pick } : null;
      this.peerReady = me && f.picked && f.confHash !== 0 && f.confHash === this.ownHash() ? f.confHash : null;
    }
    if (f.go && !this.peerGo) {
      // (it names this phone: other GOs lost theirs above)
      if (introduced || !this.goHolds(f)) return this.fail(was);
      this.peerGo = true;
      this.peerPick = { pick: f.pick };
      this.peerReady = f.confHash;
    }
  }

  /**
   * The peer's GO holds what this phone holds: this phone has picked, under
   * the config both hash the same; `theirs` is this phone's pick; the peer's
   * own pick is the one this phone committed to in its GO (before that, the
   * one the peer's newest frame said, or else this GO's: a GO is final) and
   * one the config allows the peer's side. Both phones check both picks, so
   * one that starts on the other's game frame starts the match the other
   * checked.
   */
  private goHolds(f: LobbyFrame): boolean {
    const a = this.agreed();
    if (!a || !this.picked || f.confHash !== a.hash || f.theirs !== this.myPick) return false;
    const held = this.go ? this.theirs : (this.peerPick ?? f).pick;
    if (f.pick !== held) return false;
    const allowed = this.offeredFor(a.config, other(this.sideOf(a.config)));
    return f.pick === null ? allowed.length === 0 : allowed.includes(f.pick);
  }

  private mismatch(head: LobbyHeader): void {
    if (this.versionError) return;
    this.restart(false);
    const older = head.proto === this.proto ? null : head.proto < this.proto ? "friend" : "this";
    const which = older === "this" ? " (this phone's is older)" : older === "friend" ? " (your friend's is older)" : "";
    this.versionError = { kind: "version", older, message: VERSION_MESSAGE + which };
  }

  /** "Pairing failed": forget the peer, and send nonce 0 naming the phone given up on (`on`) until the retry tap, so that phone starts over too. */
  private fail(on: number): void {
    this.restart(false);
    this.failed = true;
    this.nonce = 0;
    this.gaveUpOn = on;
  }

  /**
   * The peer gave up ("Pairing failed" there, until its retry tap): start
   * over, under a fresh nonce, so a copy of its gave-up still on the air (or
   * replayed) names a nonce no longer in use and can't end the next pairing.
   */
  private peerGaveUp(): void {
    this.seat.leave(null);
    this.restart(true);
    this.nonce = this.draw();
  }

  /** Forget the peer and everything agreed with it (`count`: a pairing under way restarted); the link measurements stay. */
  private restart(count: boolean): void {
    if (count && this.seat.paired) this.restarts++;
    this.seat.clear();
    this.offer = null;
    this.offers = [];
    this.frozen = null;
    this.held = null;
    this.locked = null;
    this.agreedAt = null;
    this.myPick = null;
    this.picked = false;
    this.peerPick = null;
    this.peerReady = null;
    this.go = false;
    this.theirs = null;
    this.goSent = false;
    this.peerGo = false;
    this.peerStarted = false;
    // (a GO frame still on the air was this pairing's: the next slot mustn't count it as sent)
    if (this.built) this.built.go = false;
  }

  // ------------------------------------------------------------ the deal ---

  /** [hostNonce, guestNonce] once both are known. */
  private nonces(): [number, number] | null {
    if (!this.seat.nonce || !this.nonce) return null;
    return this.role === "host" ? [this.nonce, this.seat.nonce] : [this.seat.nonce, this.nonce];
  }

  private hashOf(c: DuelConfig): number {
    const n = this.nonces();
    return n ? confHash(c, this.plan, n[0], n[1]) : 0;
  }

  /** The confHash this phone sends: its frozen or offered config (host), the config it holds from the host (guest); 0: none. */
  private ownHash(): number {
    if (this.role === "host") return (this.frozen ?? this.offer)?.hash ?? 0;
    if (this.locked) return this.locked.hash;
    return this.held ? this.hashOf(this.held.config) : 0;
  }

  /** The config both phones hold: the host's once frozen; the guest's once the host's hash is its own. */
  private agreed(): Agreed | null {
    if (this.role === "host") return this.frozen;
    if (this.locked) return this.locked;
    const h = this.held;
    if (!h) return null;
    const mine = this.hashOf(h.config);
    return mine !== 0 && mine === h.hash ? { config: h.config, hash: mine } : null;
  }

  /** Host: the config to offer now, once the guest hears it and D and fast have their data (nothing before). */
  private offerNow(): void {
    const h = this.host!;
    const rtt = this.timing.rttMedian();
    // (a receiver's first packets after lock read low: robust waits for them to leave the windows, see ROBUST_WAIT_FRAMES)
    const mode = this.quality.verdict();
    if (!this.seat.paired || this.timing.rttCount < RTT_MIN || rtt === null || mode === null) return;
    const config: DuelConfig = {
      mapId: h.map, mutators: h.mutators.slice(), delay: delayFor(rtt, packetMs(this.plan, mode)), hostSide: h.hostSide, fast: mode === "fast"
    };
    const hash = this.hashOf(config);
    this.offer = { config, hash };
    if (!this.offers.some((o) => o.hash === hash)) {
      this.offers.push(this.offer);
      if (this.offers.length > OFFERS_KEPT) this.offers.shift();
    }
  }

  private sideOf(c: DuelConfig): Faction {
    return this.role === "host" ? c.hostSide : other(c.hostSide);
  }

  /** The openers a side may pick under a config: those not blocked in setupWorld({ map, seed, mutators, openers: {} }). */
  private offeredFor(c: DuelConfig, side: Faction): OpenerId[] {
    const o = this.openersOf(c);
    return side === "red" ? o.red : o.blue; // (a duel: blue or red)
  }

  private openersOf(c: DuelConfig) {
    const [hostNonce, guestNonce] = this.nonces()!;
    return this.openers.offered(c, hostNonce, guestNonce);
  }

  /** The config is agreed on this phone: the opener cards go up (none allowed: "none" is picked at once). */
  private agree(a: Agreed): void {
    this.agreedAt = this.now();
    if (!this.offeredFor(a.config, this.sideOf(a.config)).length) this.choose(null);
  }

  private choose(id: OpenerId | null): void {
    this.myPick = id;
    this.picked = true;
    this.tryGo();
  }

  /** The config just agreed (the cards go up, the 20 s start), and the pick timeout. */
  private update(): void {
    if (this.done || this.failed || this.versionError) return;
    const a = this.agreed();
    if (!a) return;
    if (this.agreedAt === null) this.agree(a);
    if (this.picked || this.now() - this.agreedAt! < PICK_TIMEOUT_MS) return;
    this.choose(allowedOpener(this.openersOf(a.config).world, this.sideOf(a.config), OPENER_IDS[0]!));
  }

  /** GO once this phone has picked and holds a peer frame with its own hash and a final pick the config allows. */
  private tryGo(): void {
    if (this.go || !this.picked || this.failed || this.versionError || !this.peerPick) return;
    const a = this.agreed();
    if (!a || this.peerReady !== a.hash) return;
    const theirs = this.peerPick.pick;
    const allowed = this.offeredFor(a.config, other(this.sideOf(a.config)));
    // (two phones of one build offer the same openers: anything else is garbage, and GO waits)
    if (theirs === null ? allowed.length > 0 : !allowed.includes(theirs)) return;
    this.go = true;
    this.theirs = theirs;
    if (this.role === "guest") this.locked = a;
  }

  private maybeStart(): void {
    if (this.done || !this.go || !this.goSent || !(this.peerGo || this.peerStarted)) return;
    const a = this.agreed()!;
    const [hostNonce, guestNonce] = this.nonces()!;
    const local = this.sideOf(a.config);
    // (blue's first on both phones, so anything that serializes the setup writes the same bytes)
    const openers: MatchSetup["openers"] = {};
    for (const side of SIDES) {
      const id = side === local ? this.myPick : this.theirs;
      if (id) openers[side] = id;
    }
    const config = { ...a.config, mutators: a.config.mutators.slice() };
    this.done = {
      role: this.role,
      local,
      setup: { map: config.mapId, seed: matchSeed(hostNonce, guestNonce), mutators: config.mutators.slice(), openers },
      delay: config.delay,
      fast: config.fast,
      hostNonce,
      guestNonce,
      plan: this.plan,
      mapId: config.mapId,
      config
    };
  }

  private phase(): PairingPhase {
    if (this.versionError) return "error";
    if (this.failed) return "failed";
    if (this.done) return "started";
    if (this.go) return "go";
    if (this.agreed()) return this.picked ? "waiting" : "picking";
    return this.heardAny ? "linking" : "listening";
  }

  /** A nonce, uniform in 1…65535. */
  private draw(): number {
    const n = 1 + Math.floor(this.random() * 65535);
    return n >= 1 && n <= 65535 ? n : 1;
  }
}

/** The host's offer as the config will name it: the map's banned mutators dropped (as activeMutators() does), in the rules' order. */
function hostOffer(offer: HostOffer | undefined): Required<HostOffer> {
  if (!offer) throw new RangeError("the host needs a map and mutators to offer");
  for (const id of offer.mutators) if (!isMutatorId(id)) throw new RangeError(`no mutator ${id}`);
  mapCode(offer.map); // (throws if no frame can name it)
  const def = MAPS.find((m) => m.id === offer.map);
  const mutators = MUTATOR_IDS.filter((id) => offer.mutators.includes(id) && !(def && mapBansMutator(def, id)));
  return { map: offer.map, mutators, hostSide: offer.hostSide ?? "blue" };
}
