/**
 * Lockstep for sound duels (SOUND-DUEL.md "Lockstep"): both phones run the
 * whole sim, and only the players' orders cross the air. A turn is one tick;
 * before stepping tick t a phone seals its own turn t + D, and it steps t only
 * once it holds the peer's turn t. The phone that is ahead stalls, so the two
 * never need a shared clock, and a lost packet can only stall the match,
 * never fork it.
 *
 * Frames are latest-state: together they re-describe every turn the peer
 * hasn't acknowledged, and the transport repeats them until they're replaced,
 * so there's no ARQ. The unacknowledged turns are cut into at most K segments
 * of consecutive turns, one frame each, keyed by the segment's start turn; the
 * transport sends one frame per packet in key rotation (transport.ts
 * nextFrameIndex). With no burst in flight that is one frame repeated, plain
 * latest state; a burst of orders goes out a frame per segment each rotation
 * instead of one frameful per round trip, as far as the peer's slack affords
 * (the slack gate, below). The window rule seals no more into a turn than the
 * segments can still carry, which, with the codec's split rule and a capacity
 * of at least minCapacity(D), means no command can ever be stranded. The receiver keeps turns from frames that
 * arrive out of order, so a lost packet costs one rotation. A hash trail of the
 * world, checked every 50 ticks and at the end, catches two phones drifting
 * apart.
 *
 * Segments (SOUND-DUEL.md "Segments and rotation"): a newly sealed turn joins
 * the newest segment while that segment's frame still fits with its header at
 * its bounds (tickLag in [−D−1, D], ack in [−2D−1, 3D+1], span up to 2D + 1)
 * and the 21-bit checkpoint reserve; otherwise it starts a new segment. An ack
 * only trims the oldest segment's `from` or drops whole segments, so a frame
 * never grows once its segment is cut, and every frame always fits: no turn is
 * ever left out of every frame.
 *
 * The slack gate (a deviation: the spec has K = clamp(D − 2, 1, 4) alone). The
 * newest turns ride the newest segment, which goes out once a rotation, so
 * every segment beyond the first holds them back up to a packet longer. Pairing
 * picks D with about half a tick of margin (pairing.ts delayFor; at the time
 * of these measurements, ceil((rtt / 2 + 150 ms) / 100 ms)), so a fixed K of
 * D − 2 makes the peer stall: in two-world AI duels over PacketAir
 * (250 ms, D = 5, five minutes) K = 3 stalled the two phones 160 and 36 ms in
 * fast mode where K = 1 stalled neither, 11.7 and 9.6 s in robust mode against
 * 16 and 0 ms, and 5.6 and 6.0 s at 10% loss against 0.8 and 0.5 s. So K is
 * only the cap: a turn starts another segment only while the lowest slack the
 * peer reported in its last 16 frames (the turns of this phone's it held beyond
 * its tick) covers one more packet of delay per segment beyond the first, with
 * a tick to spare. The packet period is this phone's own transmit period
 * (setPacketMs): modes are per direction, and it is this phone's rotation that
 * holds its turns back. Until the session gives one, it is the shortest gap
 * between the peer's newest arrivals, which is the same while both phones run
 * the mode the pairing started them in, and the other direction's once they
 * don't: fast one way and robust the other (300 ms, D = 8, AI orders with
 * 30-unit bursts every 10 s, three seeds) the robust sender read 100 ms and
 * opened three segments, and the fast one stalled up to 48 ms where K = 1 and
 * each phone's own period stalled neither. Only a full window of 16 counts,
 * started over by a pause on either phone, by a stall here and by a new
 * period: the peer's slack runs high while it is behind this phone (at the
 * start, both hold turns 0 … D − 1; while either is paused or this one stalls;
 * and for seconds after, while the speed trim lets it catch up), and read off
 * such frames the gate opened and the peer stalled; and what it reported of
 * one mode's packets says nothing of the other's. Where D leaves room (two or
 * more above what pairing picks: D = 6 at 250 ms in fast mode, D = 8 at 300 ms
 * in robust) the gate opens and bursts land sooner at no stall; at the D
 * pairing picks it stays shut (in none of 15 five-minute runs per condition, AI
 * orders with 30-unit bursts every 5 s, 150–550 ms, fast and robust, at 0% and
 * 10% loss, burst loss, periodic loss and pauses, did it open), and the match
 * runs exactly as with K = 1.
 *
 * Rotation under loss (also beyond the spec). In rotation a lost packet costs
 * the newest turns a whole rotation rather than a packet, and the gate can't
 * see loss coming. So the first time the peer stalls during a rotation, or
 * within 2D ticks of one (a turn's input delay and its trip), no new segment is
 * started for the rest of the match. Two D above pairing's, in fast mode with
 * 30-unit bursts every 5 s, five minutes, against K = 1: burst loss
 * (Gilbert–Elliott, 2%/30%) +449 ms of stall on average over 15 runs without
 * this, +272 with it; 10% loss +52 and −1 ms; at 0% loss nothing changes (the
 * peer never stalls), and order delay falls by 5 ticks a phone. It can't reach
 * K = 1's stall under loss: the rotation the first stall ends has cost it
 * already. And the rotation is strictly periodic, so a loss with its period (an
 * interferer killing every n-th packet) can take the same segment's frame every
 * time round: the peer stalls on it, so this phone stalls, peerAck stays put
 * and the list never changes, for ever. When the peer has starved for the
 * oldest segment (its newest frame says it is stalled, so on peerAck + 1)
 * longer than a rotation and a round trip should take, that frame goes alone in
 * every packet until the peer holds it (starving()).
 *
 * The speed trim (SOUND-DUEL.md "Pacing") compares like with like: this
 * phone's slack as its newest packet said it (slot(): the frames last handed
 * out before that packet started), not as it is now, with the peer's as its
 * newest frame said it. Each is the other phone's view of it, a copy delayed
 * by the link, so the two speeds sum to 2 on average and the match runs at 1×.
 * A frame says the slack as it is when the frame is built, at a seal (before
 * the step moves the tick on) or when turns arrive: near the top of the
 * sawtooth the slack draws between arrivals. Read live against that, each
 * phone saw its friend ahead and both slowed: over PacketAir (fast and robust,
 * both plans, 150–400 ms, six seeds each) matches ran 0.3–1.5% slow (9.85–9.97
 * ticks a second), over RoomLink 0.8–1.1%; now 9.995–10.001 (RoomLink 9.9997,
 * which is its clocks' ppm). Comparing with the newest frame built rather than
 * the one on the air overshot where a packet carries several builds (the low
 * plan's 400 ms robust packets: 1.6–2.9% fast). The cost: the phones now
 * balance their slack as their packets sample it, which sits off its average
 * by up to half a packet's turns, by where each phone's packet starts fall in
 * its sawtooth, so the slack they keep can differ by that much (the live
 * comparison halved it, and paid for it in speed). At the D pairing picks
 * that cost nothing to speak of where D covers the link (PacketAir, 150–400
 * ms, 100–400 ms packets, six seeds each: 197 ms of stall in 21,600 s of
 * play against 835 before); where it doesn't (the low plan's robust mode, D
 * capped at 8, which stalls 5–7% over the modem however it is paced) it moved
 * stall from one phone to the other run by run, 9% more in all (six RoomLink
 * runs: 117 s against 107).
 *
 * Engine-free: no DOM, no timers, no randomness; the clock is injected.
 *
 *   const ls = new Lockstep({ local, delay, mapWidth, mapHeight, capacity, setupHash: parseInt(worldHash(w), 16), now });
 *   each time the game wants to step tick t = w.tick:
 *     const cmds = ls.commandsFor(t, () => ctrl.drainCommands())  // seals turn t + D (once per tick); null: stall
 *     if (cmds) { step(w, cmds); ls.afterStep(t, parseInt(worldHash(w), 16), w.winner ? { winner: w.winner, resigned: w.resigned } : null) }
 *   for each packet:  ls.receive(p.bits, p.nbits, p.at)
 *   for each packet start (the link's slots()):  ls.slot(at)
 *   then:             const f = ls.frames(); if (f.version !== sent) { transport.send(f.frames); sent = f.version }
 *   ls.setPaused(b), ls.setRxq(rxqOf(snrDb)), ls.setPacketMs(own transmit period), ls.leave("left" | "desync"), ls.speed(), ls.status(), ls.turns()
 *
 * Game frame, MSB-first (UE/SE: Exp-Golomb, codec.ts):
 *
 *   type 2 (01)  paused 1  end 2 (0 playing, 1 left, 2 desync, 3 decided)  rxq 3  to 16 (mod 65536)
 *   span UE (to − from)  tickLag SE (to − current tick)  ack SE (ackThrough − to)  nonEmpty UE
 *     per non-empty turn, ascending: gap UE (from the previous + 1, or from `from`), count UE (− 1), commands
 *   hash 1 [hashIdx 4 (checkpoint tick / 50 mod 16), trail 16]
 *   if end = 3: endTick 16, endTrail 16
 *
 * Where the spec is silent:
 *  - once this phone's world is decided at T, its frames describe its turns
 *    past T as empty: no phone ever steps one (a phone in sync is decided at T
 *    too, and one that isn't learns of the decision from the frame that carries
 *    turn T and desyncs after stepping it). So the end report always fits once
 *    the peer holds turn T. Until then the newest segment's frame, when it
 *    can't carry the report as well as its oldest unacknowledged turn, says
 *    end = 0 for the moment: the turns come first, since the peer needs turn T
 *    to check the end. It makes room for the report by dropping its checkpoint
 *    first, then its newest turns (they go out once acks arrive);
 *  - the end report (and so end = 3) rides only in the newest segment's frame;
 *    the others say end = 0 meanwhile. left and desync ride in every frame.
 *    While the oldest segment's frame goes alone (the peer starving for it),
 *    the report waits with the newest turns: the turns come first;
 *  - a segment's key is its start turn as cut, which acks never change: had
 *    trimming the oldest segment moved its key past the last one sent, the
 *    rotation would send that segment twice running;
 *  - tickLag and ack are written clamped to their bounds, which honest frames
 *    never leave (ackThrough ≥ tick − 1 and to ≤ tick + D, so ack can only be
 *    clamped from above, understating what this phone holds: safe). So a frame
 *    can't outgrow the bits its segment was cut for, even after a garbage
 *    frame that slipped past the CRC;
 *  - the span field is counted at its bound too: with an honest peer the
 *    window peerAck + 1 … newestSealed spans at most 2D + 2 turns (the frame
 *    that brought ackThrough to A said the peer held this phone's turns
 *    through A − D − 1 at least, and newestSealed ≤ ackThrough + D + 1), so the
 *    empty turns sealed into the newest segment never outgrow its frame. Only
 *    after a garbage frame stretched the window can an empty turn start a
 *    segment past K: a turn can't be refused;
 *  - the receiver takes turns from a frame whose `from` is at most 128 turns
 *    past its ackThrough (SOUND-DUEL.md "Receiving out of order"), each turn
 *    once: whatever it holds, below ackThrough or past it, it never replaces.
 *    lastNewTurnAt moves when ackThrough does (what a stall waits for), not
 *    when a turn arrives that can't be stepped yet;
 *  - checkpoints are taken after stepping ticks 0, 50, 100…, so the first one
 *    also covers the setup world;
 *  - `to` is unwrapped against ackThrough, which only accepted turns move,
 *    rather than the newest `to` heard: then only real progress moves the
 *    expectation, and a garbage frame that slipped past the CRC can't drag it
 *    out of reach of the real ones;
 *  - receive also rejects a frame with a turn past `to`, a turn of more than
 *    15 commands, or a `from` below 0: no sender writes one;
 *  - the end check is final once it's "ok", "mismatch" or "unverified" (a
 *    late reply doesn't flip a report already shown), but a desync the peer
 *    reports (end = 2) always ends the match as one, and a decided phone that
 *    learns of a desync any way reports the end check as "mismatch";
 *  - leave("left") after a desync still says desync: it's the truer reason.
 *
 * Deviations from the spec's plain FIFO queue (the window rule lets only a few
 * full commands out per round trip, so a player re-ordering a big army every
 * couple of seconds would otherwise queue orders for tens of seconds):
 *  - a resign goes to the front of the queue: it lands D ticks later, as the
 *    spec says, whatever is waiting;
 *  - a newer move or attackMove replaces queued (not yet sealed) move,
 *    attackMove, attack, harvest and stop orders, a newer attack replaces
 *    queued attacks, and a newer stop queued stops, when it names every unit
 *    of the queued one and nothing queued in between names any of them. The
 *    sim gives each named unit the newer order outright, so the queued one
 *    would only have been overridden on arrival (see enqueue). Of the newer
 *    order's pieces, those whose units have waited longest go first, so that
 *    while orders come faster than the link carries them, no unit waits for
 *    ever behind the rest. It happens on the sender before encoding, so it
 *    can't desync anything.
 *
 * The one exception to "outright" is the one the split rule has too: a Goliath
 * whose lift is still hooking on follows an order only when its Condors are
 * named in the same command. The sim lets pieces of one order sealed in the
 * same turn act as the whole order did (a Goliath that ignored one remembers
 * it for the rest of the tick: lift.ts HeldLiftOrders). But even an idle
 * window takes at most 109–115 bits of commands into a turn (113 at D = 5),
 * and the pieces of one split order add up to more, so they practically never
 * share a turn: they land a tick or more apart, and a hooking Goliath named in
 * an earlier piece than its Condors still waits for them.
 */
import { composeTick } from "../../core/local-side";
import type { OutFrame } from "../../link/transport";
import type { Command, Faction } from "../../sim/types";
import { CodecError } from "../codec";
import { FrameWriter, ackOf, lagOf } from "./frame-writer";
import { Inbox } from "./inbox";
import { otherSide } from "../../sim/sides";
import { limitsOf, type Limits } from "./limits";
import { Outbox } from "./outbox";
import { OrderStats } from "./order-stats";
import { Outcome } from "./outcome";
import { Pacing, ROBUST_PERIOD } from "./pacing";
import { HashTrail } from "./trail";
import type {
  Decision,
  DesyncReason,
  LockstepOptions,
  LockstepStatus,
} from "./types";
import { AHEAD_MAX, readGameFrame, type GameFrame } from "./wire";

export class Lockstep {
  readonly local: Faction;
  readonly peer: Faction;
  readonly delay: number;
  readonly capacity: number;
  /** Bits of commands one turn can hold: TURN_MAX = capacity − 57, so a one-turn frame always fits. */
  readonly turnMax: number;
  /** K: segments with unacknowledged turns at most (frames in the rotation). */
  readonly segmentsMax: number;
  private readonly limits: Limits;
  private readonly now: () => number;
  private readonly outbox: Outbox;
  private readonly inbox: Inbox;
  private readonly writer: FrameWriter;
  private readonly hashTrail: HashTrail;
  private readonly outcome: Outcome;
  private readonly stats: OrderStats;
  private readonly pacing = new Pacing();

  private tick = 0;
  private paused = false;
  private rxq = 0;
  private peerFrame: { paused: boolean; rxq: number; slack: number } | null =
    null;
  /** The peer's newest frame said it was stalled on this phone's turn peerAck + 1 (its slack below 0, and not paused). */
  private peerStalled = false;
  /** When peerAck last moved, on the link's clock. */
  private peerAckAt: number;
  /** The list holds the oldest segment's frame alone: the peer starves for it (starving()). */
  private focused = false;
  private peerInLobby = false;

  private stalled = false;
  private stallStart = 0;
  private stallMs = 0;
  private peerResumedAt = -Infinity;
  private framesIn = 0;
  private framesBad = 0;
  private readonly stepped: [number, Faction, Command[]][] = [];

  private dirty = true;
  private version = 0;
  private current: { frames: OutFrame[]; version: number } = {
    frames: [],
    version: 0,
  };

  constructor(o: LockstepOptions) {
    const limits = limitsOf(o);
    this.limits = limits;
    this.local = o.local;
    this.peer = otherSide(o.local);
    this.delay = limits.delay;
    this.capacity = limits.capacity;
    this.turnMax = limits.turnMax;
    this.segmentsMax = limits.segmentsMax;
    this.now = o.now;
    this.hashTrail = new HashTrail(o.setupHash);
    this.outcome = new Outcome(o.now);
    this.stats = new OrderStats(o.now);
    this.outbox = new Outbox(limits, this.stats);
    this.inbox = new Inbox(limits.delay, o.now());
    this.writer = new FrameWriter(
      limits,
      this.outbox,
      this.outcome,
      this.hashTrail,
    );
    this.peerAckAt = o.now();
  }

  // ------------------------------------------------------------ stepping ---

  /**
   * The commands to step tick `tick` with (blue's, then red's, whichever side
   * is local), or null to stall. The first call for a tick seals turn
   * tick + D from `drain()`; later calls for the same tick (a stall) drain
   * nothing. Paused, or once the match has ended, nothing is sealed and it
   * returns null.
   */
  commandsFor(tick: number, drain: () => readonly Command[]): Command[] | null {
    if (tick !== this.tick)
      throw new Error(`lockstep is at tick ${this.tick}, not ${tick}`);
    if (this.over() || this.paused) {
      this.endStall();
      return null;
    }
    const sealing = tick + this.delay;
    if (this.outbox.newestSealed < sealing) {
      this.outbox.seal(sealing, drain(), this.tick, (k) =>
        this.pacing.affordable(k),
      );
      this.dirty = true;
    }
    if (this.inbox.ackThrough < tick) {
      if (!this.stalled) {
        this.stalled = true;
        this.stallStart = this.now();
      }
      // (stalled here, the peer is behind: the slack it reports meanwhile is more than it will keep)
      this.pacing.restart();
      return null;
    }
    this.endStall();
    // blue's, then red's: the sim applies them in array order, and ids come from one shared counter
    return composeTick(
      this.local,
      this.outbox.turn(tick)?.cmds ?? [],
      this.inbox.turn(tick),
    );
  }

  /** After stepping `tick` with commandsFor's commands: fold the world hash into the trail; `decided` if the world now has a winner. */
  afterStep(tick: number, worldHash32: number, decided: Decision | null): void {
    if (tick !== this.tick)
      throw new Error(`lockstep is at tick ${this.tick}, not ${tick}`);
    const step = this.hashTrail.step(tick, worldHash32);
    const sealed = this.outbox.turn(tick);
    if (sealed?.drainedAt) this.stats.stepped(sealed.drainedAt);
    const mine = sealed?.cmds ?? [];
    const theirs = this.inbox.turn(tick);
    for (const [side, cmds] of this.local === "blue"
      ? ([
          ["blue", mine],
          ["red", theirs],
        ] as const)
      : ([
          ["blue", theirs],
          ["red", mine],
        ] as const))
      if (cmds.length) this.stepped.push([tick, side, cmds]);
    this.inbox.release(tick);
    this.tick = tick + 1;
    if (step.checkpoint) this.dirty = true;
    if (step.mismatch) this.markDesync("checkpoint");
    if (
      decided &&
      this.outcome.decide(decided, tick, this.hashTrail.current())
    ) {
      this.endStall();
      this.dirty = true;
    }
    this.outbox.prune(this.tick);
    this.verifyEnd();
  }

  private markDesync(reason: DesyncReason): void {
    if (!this.outcome.desync(reason)) return;
    this.endStall();
    this.dirty = true;
  }

  private verifyEnd(): void {
    if (!this.outcome.verify(this.tick)) return;
    this.endStall();
    this.dirty = true;
  }

  private endStall(): void {
    if (!this.stalled) return;
    this.stallMs += this.now() - this.stallStart;
    this.stalled = false;
  }

  // -------------------------------------------------------------- frames ---

  /**
   * The frames for the air, one per segment, keys (start turns) ascending:
   * hand them to transport.send() when `version` changes. It changes on every
   * rebuild, and they are rebuilt whenever any of them would change (a turn
   * sealed, ackThrough or peerAck moved, a checkpoint, pause or end), or when
   * the list does (the peer starts or stops starving for the oldest segment,
   * which goes alone meanwhile: starving()).
   */
  frames(): { frames: OutFrame[]; version: number } {
    const focus = this.starving();
    if (focus !== this.focused) {
      this.focused = focus;
      this.dirty = true;
    }
    if (this.dirty) {
      this.dirty = false;
      const { ackThrough } = this.inbox;
      const inputs = {
        tick: this.tick,
        ackThrough,
        paused: this.paused,
        rxq: this.rxq,
        focused: this.focused,
      };
      this.current = {
        frames: this.writer.build(inputs),
        version: ++this.version,
      };
      // (every segment's frame says the same slack: tickLag and ack of its `to` add up to ackThrough − tick)
      const to = this.outbox.newestSealed;
      this.pacing.handedOut(
        this.now(),
        lagOf(this.limits, to, this.tick) + ackOf(this.limits, to, ackThrough),
      );
    }
    return this.current;
  }

  /**
   * A packet started at `at` (the link's slots(), this lockstep's clock): it
   * carried the frames last handed out before then, and speed() now compares
   * the slack they said with the peer's (see the header).
   */
  slot(at: number): void {
    this.pacing.slot(at);
  }

  /**
   * The peer starves for the oldest segment: its newest frame says it is
   * stalled on peerAck + 1, which the oldest segment's frame carries, and
   * peerAck hasn't moved for longer than a rotation, a round trip and a
   * packet should take ((open + 1) packets and 2D ticks: pairing's D covers
   * half a round trip). The rotation is strictly periodic, so a loss with the
   * same period (an interferer, every n-th packet) can take that frame every
   * time round, and nothing would ever change: both phones stall, peerAck
   * stays put, the list stays as it is. In a list of its own it goes in every
   * packet, as with K = 1, until the peer holds it.
   */
  private starving(): boolean {
    const open = this.peerStalled ? this.outbox.openSegments() : 1;
    if (open < 2) return false;
    return (
      this.now() - this.peerAckAt >=
      (open + 1) * (this.pacing.period() ?? ROBUST_PERIOD) +
        2 * this.delay * 100
    );
  }

  // ------------------------------------------------------------- receive ---

  /**
   * A packet from the peer: "game" if it was a game frame this phone took,
   * "lobby" for a lobby frame (the peer is still loading), "invalid" otherwise
   * (malformed frames are counted in framesBad; all-zero packets are nothing).
   */
  receive(
    bits: Uint8Array,
    nbits: number,
    at: number,
  ): "game" | "lobby" | "invalid" {
    const type = nbits >= 2 && bits.length ? bits[0]! >> 6 : 0;
    if (type === 2) {
      this.peerInLobby = true;
      return "lobby";
    }
    if (type !== 1) return "invalid";
    let f: GameFrame;
    try {
      // (expected near ackThrough: only turns taken move it, so neither a stale frame nor a garbage one can)
      f = readGameFrame(
        bits,
        nbits,
        this.limits.map,
        this.peer,
        this.inbox.ackThrough,
      );
    } catch (e) {
      if (!(e instanceof CodecError)) throw e;
      this.framesBad++;
      return "invalid";
    }
    this.framesIn++;
    this.peerInLobby = false;
    if (this.peerFrame?.paused && !f.paused) this.peerResumedAt = at;
    this.peerFrame = { paused: f.paused, rxq: f.rxq, slack: f.ack + f.tickLag };
    this.pacing.hear(f.ack + f.tickLag, f.paused, at);
    if (this.outbox.acknowledge(f.ack + f.to)) {
      this.peerAckAt = at;
      this.dirty = true;
    }
    // (while this phone is paused the peer stalls for that, which must not end rotation)
    this.peerStalled = !f.paused && f.ack + f.tickLag < 0;
    this.pacing.watchRotation(
      this.outbox.openSegments() > 1,
      this.peerStalled && !this.paused,
      at,
      this.delay,
    );
    if (
      f.to > this.inbox.ackThrough &&
      f.from <= this.inbox.ackThrough + AHEAD_MAX &&
      this.inbox.take(f, at)
    )
      this.dirty = true;
    if (
      f.checkpoint &&
      this.hashTrail.hear(f.checkpoint.idx, f.checkpoint.trail16, this.tick)
    )
      this.markDesync("checkpoint");
    if (f.end === "left" || f.end === "desync") {
      this.outcome.peerEnded(f.end);
      if (f.end === "desync") this.markDesync("peer");
      this.endStall();
    } else if (f.end === "decided") {
      this.outcome.peerDecided(f, this.tick);
      this.verifyEnd();
    }
    return "game";
  }

  // ------------------------------------------------------------- control ---

  /** Pause is local: frames say so, nothing new is sealed, and the peer stalls within D ticks. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    this.stats.setPaused(paused);
    this.endStall();
    this.pacing.restart();
    this.dirty = true;
  }

  /**
   * This phone's receive quality of the peer (rxqOf(snrDb)). A new value
   * rebuilds the frames: a phone stalled on the peer seals nothing and moves
   * no ack, so nothing else would, and the peer, which picks its transmit mode
   * from it, would go on hearing the quality of before the stall.
   */
  setRxq(rxq: number): void {
    const v = Math.max(0, Math.min(7, Math.floor(rxq) || 0));
    if (v === this.rxq) return;
    this.rxq = v;
    this.dirty = true;
  }

  /**
   * This phone's own transmit period in ms (100 fast, 200 robust): the packet
   * period of its rotation, for the slack gate and starving(). Modes are per
   * direction, so the peer's arrivals, which the period is read off until this
   * is called, can be the other mode's. A new period starts the slack gate's
   * window over: the slack the peer reported of the other mode's packets says
   * nothing of what it will have now. Give the mode in force (the link's
   * stats().txMode), which follows setMode a superframe later: until then the
   * packets go out at the old period.
   */
  setPacketMs(ms: number): void {
    this.pacing.setPacketMs(ms);
  }

  /** Leave ("left") or abort ("desync"): frames say so from now on (the session keeps sending them for 2 s). */
  leave(reason: "left" | "desync"): void {
    if (reason === "desync") return this.markDesync("local");
    if (!this.outcome.leave()) return;
    this.endStall();
    this.dirty = true;
  }

  /**
   * Game speed: the slack trim, clamp(1 + 0.02 × (slack − peerSlack), 0.9,
   * 1.1), with this phone's slack as its newest packet said it (live until
   * slot() reports one): like with like, so the two phones' speeds sum to 2 on
   * average (see the header).
   */
  speed(): number {
    if (!this.peerFrame) return 1;
    return this.pacing.speed(
      this.inbox.ackThrough - this.tick,
      this.peerFrame.slack,
    );
  }

  /** The match is over here: this phone's world is decided, it left or desynced, or the peer left or desynced. */
  over(): boolean {
    return this.outcome.over();
  }

  // -------------------------------------------------------------- status ---

  status(): LockstepStatus {
    this.outcome.expire();
    const { outcome } = this;
    // (the oldest drain tick: pieces that took over replaced orders keep theirs, so it isn't always the front's)
    const oldest = this.outbox.queue.oldestAt(this.tick);
    return {
      tick: this.tick,
      delay: this.delay,
      stalled: this.stalled,
      stallMs: this.stallMs + (this.stalled ? this.now() - this.stallStart : 0),
      slack: this.inbox.ackThrough - this.tick,
      peerSlack: this.peerFrame?.slack ?? null,
      paused: this.paused,
      peerPaused: this.peerFrame?.paused ?? false,
      peerInLobby: this.peerInLobby,
      end: outcome.state,
      peerEnd: outcome.peerState,
      queued: this.outbox.queue.length,
      queuedTicks: this.tick - oldest,
      newestSealed: this.outbox.newestSealed,
      ackThrough: this.inbox.ackThrough,
      peerAck: this.outbox.peerAck,
      lastNewTurnAt: this.inbox.lastNewTurnAt,
      peerResumedAt: this.peerResumedAt,
      desync: outcome.state === "desync",
      desyncReason: outcome.desyncReason,
      endCheck: outcome.check,
      decided: outcome.decision && {
        winner: outcome.decision.winner,
        resigned: outcome.decision.resigned,
        tick: outcome.decision.tick,
      },
      peerRxq: this.peerFrame?.rxq ?? null,
      framesIn: this.framesIn,
      framesBad: this.framesBad,
      orderDelay: this.stats.meanDelay(),
      orderWait: this.stats.wait(),
      segments: this.outbox.openSegments(),
    };
  }

  /** The trail after the last tick stepped. */
  trail(): number {
    return this.hashTrail.current();
  }

  /** The turns as stepped, for Save battle: [tick, side, decoded commands], non-empty only, blue's before red's on a tick. */
  turns(): [number, Faction, Command[]][] {
    return this.stepped.slice();
  }

  /** For "Copy debug info": both trails' checkpoints (the peer's are its trails' low 16 bits) and the end. */
  debug(): {
    delay: number;
    tick: number;
    own: [number, number][];
    peer: [number, number][];
    end: { tick: number; trail: number } | null;
    peerEnd: { tick: number; trail16: number } | null;
  } {
    const { decision, peerReport } = this.outcome;
    const { own, peer } = this.hashTrail.history();
    return {
      delay: this.delay,
      tick: this.tick,
      own,
      peer,
      end: decision && { tick: decision.tick, trail: decision.trail },
      peerEnd: peerReport,
    };
  }
}
