/** A version mismatch takes this many frames of another version within WINDOW_MS (and no peer there): one stray frame isn't a verdict. */
const FRAMES = 3;
const WINDOW_MS = 5000;

/** Arrival times of recent frames of another version. */
export class MismatchWatch {
  private readonly times: number[] = [];

  /** A frame of another version arrived at `at`: true once enough have come to end the pairing. */
  hear(at: number): boolean {
    const ts = this.times;
    if (ts[ts.length - 1] !== at) ts.push(at);
    while (at - ts[0]! > WINDOW_MS) ts.shift();
    return ts.length >= FRAMES;
  }

  clear(): void {
    this.times.length = 0;
  }
}
