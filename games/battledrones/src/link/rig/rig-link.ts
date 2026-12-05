// fallow-ignore-file unused-class-member
import type { ModemConfig, ModemStats } from "../modem/core";
import type {
  LinkPacket,
  LinkStats,
  LinkTransport,
  ModemMode,
  OutFrame,
} from "../transport";
import type { RigTransport } from "./env";

/** A config for createLink: the rate is the context's. */
export type LinkConfig = Omit<ModemConfig, "sampleRate"> & {
  sampleRate?: number;
};

/**
 * The link the session holds: WorkletTransport's members, over whichever
 * transport the rig has now (one per context; reconnect may rebuild it).
 */
export class RigLink implements LinkTransport {
  private cur: RigTransport;
  private cfg: ModemConfig;
  private frames: OutFrame[] | null = null;
  private mode: ModemMode | null = null;
  private keys: [number, number] | null = null;
  private carry: LinkPacket[] = [];
  private carrySlots: number[] = [];
  private err: ((message: string) => void) | null = null;
  private closed = false;
  /** (rig) The link closed itself: the rig stops counting capture. */
  onClose: (() => void) | null = null;
  /** (rig) The modem under it stopped (a fatal error, the processor failing), after onError heard why: the rig takes it as a lost link. */
  onStopped: (() => void) | null = null;

  constructor(t: RigTransport, cfg: ModemConfig) {
    this.cur = t;
    this.cfg = { ...cfg };
    this.listen(t);
  }

  /** The modem's node now (a rebuild replaces it). */
  get node(): AudioWorkletNode {
    return this.cur.node;
  }

  /** now()'s zero, the same across rebuilds. */
  get t0(): number {
    return this.cur.t0;
  }

  /**
   * The config as last set, and the rig rebuilds from it. A Join's "detect"
   * becomes the plan the detection found, receiving "host", once the modem
   * has moved itself there: a transport rebuilt on "detect" would offer the
   * smaller plan's 186 bits until it locked again, and the match's frames,
   * sized to the plan found, wouldn't fit it.
   */
  get config(): Readonly<ModemConfig> {
    const found = this.cfg.rx === "detect" ? this.cur.detectedPlan() : null;
    if (found) {
      this.cfg.plan = found;
      this.cfg.rx = "host";
    }
    return this.cfg;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  /** The worklet's errors (WorkletTransport.onError), kept across rebuilds. */
  get onError(): ((message: string) => void) | null {
    return this.err;
  }

  set onError(fn: ((message: string) => void) | null) {
    this.err = fn;
  }

  capacity(): number {
    return this.cur.capacity();
  }

  send(frames: readonly OutFrame[]): void {
    if (this.closed) return;
    this.cur.send(frames);
    this.frames = frames.map((f) => ({
      bits: f.bits.slice(0, (f.nbits + 7) >> 3),
      nbits: f.nbits,
      key: f.key,
    }));
  }

  poll(): LinkPacket[] {
    const p = this.cur.poll();
    if (!this.carry.length) return p;
    const all = this.carry.concat(p);
    this.carry = [];
    return all;
  }

  slots(): number[] {
    const s = this.cur.slots();
    if (!this.carrySlots.length) return s;
    const all = this.carrySlots.concat(s);
    this.carrySlots = [];
    return all;
  }

  now(): number {
    return this.cur.now();
  }

  setMode(mode: ModemMode): void {
    if (this.closed) return;
    this.cur.setMode(mode);
    this.mode = mode;
  }

  setSessionKey(hostNonce: number, guestNonce: number): void {
    if (this.closed) return;
    this.cur.setSessionKey(hostNonce, guestNonce);
    this.keys = [hostNonce, guestNonce];
  }

  stats(): LinkStats {
    return this.cur.stats();
  }

  reconfigure(cfg: Partial<ModemConfig>): void {
    if (this.closed) return;
    this.cur.reconfigure(cfg);
    const c = this.cfg;
    c.plan = cfg.plan ?? c.plan;
    c.tx = cfg.tx ?? c.tx;
    c.rx = cfg.rx ?? c.rx;
    if (cfg.gain !== undefined) c.gain = cfg.gain;
  }

  setGain(gain: number): void {
    if (this.closed) return;
    this.cur.setGain(gain);
    this.cfg.gain = gain;
  }

  modemStats(): ModemStats | null {
    return this.cur.modemStats();
  }

  /** The modem under it stopped (WorkletTransport.stopped): what tells a fatal error from a refused message. */
  get stopped(): boolean {
    return this.cur.stopped;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.cur.close();
    this.carry = [];
    this.carrySlots = [];
    this.onClose?.();
  }

  /** (rig) Capture gaps since the last call, on this link's clock. */
  takeGaps(): { at: number; ms: number }[] {
    return this.closed ? [] : this.cur.takeGaps();
  }

  /** (rig) Swap in the transport of a rebuilt context: unread packets carry over, the old one closes, the new one gets the frames, mode and session key. */
  replace(next: RigTransport): void {
    const old = this.cur;
    this.carry.push(...old.poll());
    this.carrySlots.push(...old.slots());
    old.onError = null;
    old.close();
    this.cur = next;
    this.listen(next);
    if (this.closed) {
      next.close();
      return;
    }
    if (this.frames) next.send(this.frames);
    if (this.mode) next.setMode(this.mode);
    if (this.keys) next.setSessionKey(this.keys[0], this.keys[1]);
  }

  /**
   * A transport's errors go to onError; then, when its modem stopped (not a
   * message it only refused) and the link still runs on it, to the rig.
   * After onError: a holder that lets the link or the rig go on the error
   * (the lobby, before the match) owns it, and the rig hears nothing.
   */
  private listen(t: RigTransport): void {
    t.onError = (message) => {
      try {
        this.err?.(message);
      } finally {
        if (t.stopped && t === this.cur && !this.closed) this.onStopped?.();
      }
    };
  }
}
