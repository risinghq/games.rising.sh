import { FAST_FRAMES, FAST_RXQ, ROBUST_WAIT_FRAMES } from "./rules";
import { pushKept } from "./samples";

/**
 * Whether the link is good enough for fast mode: the receive quality of this
 * phone's last frames on the air (those built since it first heard a peer) and
 * of the peer's last frames that heard this phone. Survives a pairing's restarts.
 */
export class LinkQuality {
  private readonly own: number[] = [];
  private readonly peer: number[] = [];
  /** This phone's frames in a row at which both windows were full and didn't qualify for fast. */
  private slowRun = 0;

  /** A frame went out carrying `rxq`. */
  sent(rxq: number): void {
    pushKept(this.own, rxq, FAST_FRAMES);
    if (this.full()) this.slowRun = this.fast() ? 0 : this.slowRun + 1;
  }

  /** The peer's frame that hears this phone said `rxq`. */
  heard(rxq: number): void {
    pushKept(this.peer, rxq, FAST_FRAMES);
  }

  /**
   * The mode to offer, or null while the windows are not ready: fast as soon
   * as both windows qualify, robust only once they have said robust for
   * ROBUST_WAIT_FRAMES more frames (a receiver's first packets after lock read low).
   */
  verdict(): "fast" | "robust" | null {
    if (!this.full()) return null;
    if (this.fast()) return "fast";
    return this.slowRun > ROBUST_WAIT_FRAMES ? "robust" : null;
  }

  /** Both windows hold FAST_FRAMES frames. */
  private full(): boolean {
    return this.own.length >= FAST_FRAMES && this.peer.length >= FAST_FRAMES;
  }

  /** Every frame in both windows reports FAST_RXQ or better. */
  private fast(): boolean {
    return (
      this.own.every((q) => q >= FAST_RXQ) &&
      this.peer.every((q) => q >= FAST_RXQ)
    );
  }
}
