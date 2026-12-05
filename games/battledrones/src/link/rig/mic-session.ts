import type { DeviceWatch } from "./device-watch";
import type { RigEnv } from "./env";
import { RigError, micError, type MicMode } from "./errors";
import { micConstraints } from "./mic";

/** Stop every track of a stream. */
export function stopStream(s: MediaStream | null): void {
  for (const t of s?.getTracks() ?? []) t.stop();
}

/**
 * The microphone the rig holds: the stream, its audio track (watched through
 * `onTrackEvent` for ended, mute and unmute) and the source node that carries
 * it into the context. A new stream replaces the old one and stops its tracks.
 */
export class MicSession {
  private stream_: MediaStream | null = null;
  private track_: MediaStreamTrack | null = null;
  private source: MediaStreamAudioSourceNode | null = null;

  constructor(
    private readonly env: RigEnv,
    private readonly devices: DeviceWatch,
    private readonly onTrackEvent: () => void,
  ) {}

  get stream(): MediaStream | null {
    return this.stream_;
  }

  get track(): MediaStreamTrack | null {
    return this.track_;
  }

  /** getUserMedia in `mode`; rejects with the RigError the failure maps to. */
  request(mode: MicMode): Promise<MediaStream> {
    const md = this.env.navigator.mediaDevices;
    if (!md?.getUserMedia) return Promise.reject(new RigError("no-mic"));
    try {
      return md
        .getUserMedia({ audio: micConstraints(mode), video: false })
        .then(
          (s) => {
            this.devices.micGranted();
            return s;
          },
          (e: unknown) => {
            throw micError(e);
          },
        );
    } catch (e) {
      return Promise.reject(micError(e));
    }
  }

  /** Take a new stream: the source moves to it on `ctx`, the old tracks stop. */
  take(s: MediaStream, ctx: AudioContext): void {
    const old = this.stream_;
    this.unwatchTrack();
    this.source?.disconnect();
    this.stream_ = s;
    // a new stream is on the route as it is now
    if (s !== old) this.devices.clear();
    this.track_ = s.getAudioTracks()[0] ?? null;
    for (const type of TRACK_EVENTS)
      this.track_?.addEventListener(type, this.onTrackEvent);
    this.source = ctx.createMediaStreamSource(s);
    if (old && old !== s) stopStream(old);
  }

  /** Connect the source to the link's node (nothing when there is no source). */
  connect(node: AudioNode): boolean {
    if (!this.source) return false;
    this.source.connect(node);
    return true;
  }

  disconnect(): void {
    this.source?.disconnect();
  }

  /** Forget the source: its context is being replaced. */
  dropSource(): void {
    this.source?.disconnect();
    this.source = null;
  }

  /** Stop watching and stop the tracks. */
  release(): void {
    this.unwatchTrack();
    stopStream(this.stream_);
    this.stream_ = null;
    this.track_ = null;
    this.source = null;
  }

  private unwatchTrack(): void {
    for (const type of TRACK_EVENTS)
      this.track_?.removeEventListener(type, this.onTrackEvent);
  }
}

const TRACK_EVENTS = ["ended", "mute", "unmute"] as const;
