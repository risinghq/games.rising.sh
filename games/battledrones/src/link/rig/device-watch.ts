import type { RigEnv } from "./env";

/**
 * Whether the set of audio inputs and outputs really changed. Chrome fires
 * devicechange when microphone permission is granted, as labels appear, and
 * Safari from getUserMedia itself, so an event counts only against a snapshot
 * taken after each microphone request. An event from before the latest request
 * resolved doesn't count (the new stream is on the route as it is now), nor
 * does the first look when no snapshot has come back yet (it becomes the
 * snapshot). Without enumerateDevices every event counts.
 */
export class DeviceWatch {
  private snapshot: string | null = null;
  private changedFlag = false;
  /** Counts the microphone requests that resolved. */
  private epoch = 0;
  private readonly onEvent = () => this.look();

  constructor(
    private readonly env: RigEnv,
    private readonly isClosed: () => boolean,
    private readonly onChange: () => void,
  ) {}

  listen(): void {
    this.env.navigator.mediaDevices?.addEventListener(
      "devicechange",
      this.onEvent,
    );
  }

  stop(): void {
    this.env.navigator.mediaDevices?.removeEventListener(
      "devicechange",
      this.onEvent,
    );
  }

  get changed(): boolean {
    return this.changedFlag;
  }

  /** A microphone request resolved: its stream is on the route as it is now. */
  micGranted(): void {
    this.epoch++;
    void this.key().then((key) => (this.snapshot = key));
  }

  /** A new stream clears an earlier change. */
  clear(): void {
    this.changedFlag = false;
  }

  /** The audio inputs and outputs, as one string (null: can't tell). */
  private async key(): Promise<string | null> {
    const md = this.env.navigator.mediaDevices;
    if (!md?.enumerateDevices) return null;
    try {
      const list = await md.enumerateDevices();
      return list
        .filter((d) => d.kind === "audioinput" || d.kind === "audiooutput")
        .map((d) => `${d.kind}:${d.deviceId}`)
        .sort()
        .join("|");
    } catch {
      return null;
    }
  }

  private look(): void {
    if (this.isClosed()) return;
    const epoch = this.epoch;
    void this.key().then((key) => {
      if (this.isClosed() || epoch !== this.epoch) return;
      if (key !== null) {
        // no snapshot back yet (or none possible then): this is the first look, not a change
        if (this.snapshot === null) {
          this.snapshot = key;
          return;
        }
        if (key === this.snapshot) return;
        this.snapshot = key;
      }
      this.changedFlag = true;
      this.onChange();
    });
  }
}
