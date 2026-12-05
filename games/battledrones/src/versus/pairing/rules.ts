import { PACKET_SYMBOLS, TS } from "../../link/modem/params";
import type { BandPlan, ModemMode } from "../../link/transport";
import { hash32 } from "../../sim/rand";
import { MUTATOR_IDS } from "../../sim/rules";
import { DELAY_MAX, DELAY_MIN, mapCode, type DuelConfig } from "./frame";

/** Round trips kept; D comes from their median. */
export const RTT_KEPT = 5;
/** Round trips the host waits for before it offers a config. */
export const RTT_MIN = 3;
/** Fast mode needs both phones' last this many frames … */
export const FAST_FRAMES = 10;
/**
 * … to report at least this rxq (12 dB): one step above the lowest at which
 * fast delivers 98% everywhere. Over RoomLink (both plans, 48/48 and 48/44.1
 * kHz, 20 and 40 cm, noise swept, both directions; 20 s of fast per point)
 * fast delivered every packet wherever the receiver reported rxq 3 (9–12 dB),
 * while the worst point reporting 2 (6–9 dB) delivered 50–100% by plan, rate
 * and distance, and at 1 13–50%. The rxq the lobby reports is of robust
 * packets; at the same noise it read as fast's within 1.5 dB (the same rxq
 * at 127 of 136 points). The session returns to fast at the same rxq.
 */
export const FAST_RXQ = 4;
/**
 * The host offers fast as soon as both windows qualify, robust only once they
 * have failed to at the frame they filled and at this many of its frames
 * after it, in a row. A receiver's SNR reads low for its first packets after
 * lock while its clock tracker converges, at a relative clock offset of
 * 500–600 ppm (the modem's ±300 per phone), and the session's running mean
 * lags it further. Over RoomLink (both plans, 10–50 cm, 48 and 44.1 kHz,
 * ±300 and ±250 ppm) those first frames read rxq 1–3 on links that settled
 * at 15–29 dB, and it took the host's window up to 6 frames to clear of them,
 * the low plan's guest's up to 2. The host freezes on the first offer the
 * guest echoes, so without this wait a window that still held them started
 * such a match robust, at robust's longer D: 27 of 45 high-plan pairings at
 * 500–600 ppm, against 6 with it (each on a link under 14 dB one way); on the
 * low plan 8 against 6, and at 0 ppm the same either way. It costs a robust
 * start these frames (1.6 s on the high plan, 3.2 s on the low) and a fast
 * one nothing.
 */
export const ROBUST_WAIT_FRAMES = 8;
/** Picking times out after this long (from the config being agreed on this phone). */
export const PICK_TIMEOUT_MS = 20_000;
/** Nothing heard for this long: the lobby suggests one phone taps Host and the other Join. */
export const NOTHING_HEARD_MS = 8_000;
/**
 * The input delay's margin over half the round trip and a packet period (ms):
 * decoding, the gap a superframe's sync symbol (50 ms) leaves every 10–20
 * packets, the feed's frame quantization and the tick phase between the
 * phones. The smallest multiple of 10 that keeps stalls at 0.5% of the match
 * or less wherever D ≤ 8 can (see delayFor).
 */
export const DELAY_MARGIN_MS = 50;

export const VERSION_MESSAGE =
  "These phones run different versions: reload both";
export const FAILED_MESSAGE = "Pairing failed: tap to retry";
export const NOTHING_HEARD_MESSAGE =
  "Nothing heard yet. One phone taps Host, the other Join";

// ------------------------------------------------------------ the rules ---

/** A packet's period in a mode on a plan (ms): its symbols back to back (100 and 200 ms; 200 and 400 on the low plan). */
export const packetMs = (plan: BandPlan, mode: ModemMode): number =>
  Math.round(PACKET_SYMBOLS[plan][mode] * TS * 1000);

/**
 * D = clamp(ceil((rtt / 2 + P + M) / 100 ms), 3, 8): rtt the round trip's
 * median (packet start to fully received, both ways: transport.ts
 * LinkPacket.at), P the starting mode's packet period on the plan (packetMs:
 * a sealed turn waits up to a packet for the next one to start), M
 * DELAY_MARGIN_MS.
 *
 * M by measurement: two Sessions over RoomLink through pairing into a match,
 * AIs on both sides, 1200 ticks, no added loss, mode adaptation off; stall
 * counted on the phone that stalled more. What binds is a robust start on the
 * high plan: its lobby packets are the match's, so a turn has M and what
 * ceil() rounds up beyond rtt / 2 + P, and nothing more. With D forced to 5
 * or 6 and both phones' audio path stepped from 10 to 180 ms (10–50 cm, 48
 * and 44.1 kHz, up to ±300 ppm; 102 runs), so that this margin, 100·D −
 * rtt / 2 − P, ran from 0 to 90 ms: under 15 ms every run stalled over 0.5%
 * (0.65–1.76%), at 15–35 ms 4 of 10, at 35–40 ms 1 of 7 (0.55%), at 40–46
 * none of 9 (0.48% at most; another review's run at 41 ms stalled 0.54%), at
 * 46–57 ms none of 35 (0.49% at most, three over 0.4%) and from 57 ms none of
 * 33 (0.22%). No packet was lost in any of them: the stall is the sync
 * symbol's gap and the phase of packets against ticks. M = 50.
 *
 * With it, at the room's 75 ms audio path (the round trip 546–557 ms on the
 * high plan, 947–956 on the low), D came out 5 for a fast start and 6 for a
 * robust one on the high plan (at most 0.17% in 6 and 0.08% in 6 runs, ±300
 * ppm among them), 4 or 5 for a fast start at 50 ms (0.08%), and 8 for both
 * on the low plan: fast 0.00% in 4, robust 5.4–7.6% in 4. The low plan's
 * robust turns need about a second (D = 10, past DELAY_MAX): its 400 ms
 * packets alone take two fifths of it. Over PacketAir with the margin exactly
 * 50 ms (latencies 150–450 ms, six phases each), no run of fast or robust on
 * either plan stalled after its first 50 ticks, and none more than 0.34% in
 * all. A latency shorter than the packet's own period (PacketAir's is start
 * to fully received) is no link, and says nothing: robust on the low plan's
 * 400 ms packets at 350 ms stalled 0.71%, at 150 ms up to 0.76%.
 *
 * The round trip holds two of the lobby's robust packets, not the match's, so
 * a fast start gets more delay than fast needs over the modem (100 ms more on
 * the high plan, 200 on the low: 5 where 4 sufficed, 8 where 6 did); over
 * PacketAir, whose latency is the same in either mode, it is what the formula
 * assumes. And a match keeps its D when the session falls back to robust,
 * so from a fast start robust's turns get 100 ms (the low plan's 200) less
 * than this would give them (session.ts).
 */
export const delayFor = (rttMs: number, periodMs: number): number =>
  Math.max(
    DELAY_MIN,
    Math.min(
      DELAY_MAX,
      Math.ceil((rttMs / 2 + periodMs + DELAY_MARGIN_MS) / 100),
    ),
  );

/** The hash both phones compare: the config, the band plan and both nonces, in 16 bits (never 0, which means none). */
export function confHash(
  c: DuelConfig,
  plan: BandPlan,
  hostNonce: number,
  guestNonce: number,
): number {
  const m = mapCode(c.mapId);
  let mask = 0;
  for (let i = 0; i < MUTATOR_IDS.length; i++)
    if (c.mutators.includes(MUTATOR_IDS[i]!)) mask |= 1 << i;
  const h = hash32(
    0x5d0c,
    m.code,
    m.seed ?? 0,
    mask,
    c.delay,
    c.hostSide === "blue" ? 0 : 1,
    c.fast ? 1 : 0,
    plan === "high" ? 0 : 1,
    hostNonce,
    guestNonce,
  );
  return h & 0xffff || 0xffff;
}

/** The match seed: hash32(hostNonce, guestNonce, 1). */
export const matchSeed = (hostNonce: number, guestNonce: number): number =>
  hash32(hostNonce, guestNonce, 1);
