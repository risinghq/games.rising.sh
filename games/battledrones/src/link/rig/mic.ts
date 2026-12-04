import type { MicMode } from "./errors";

/** The getUserMedia audio constraints for a mic mode. */
export function micConstraints(mode: MicMode): MediaTrackConstraints {
  return { echoCancellation: mode === "ec", noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } };
}

/** The rate a stream's microphone track reports (getSettings), or null when the browser doesn't say. */
export function micRate(s: MediaStream): number | null {
  let sr: number | undefined;
  try {
    sr = s.getAudioTracks()[0]?.getSettings?.().sampleRate;
  } catch {
    sr = undefined;
  }
  return typeof sr === "number" && Number.isFinite(sr) && sr > 0 ? sr : null;
}

/** Close a context unless it already is (closing a closed one rejects). */
export function closeContext(ctx: AudioContext): void {
  if (ctx.state !== "closed") void ctx.close().catch(() => undefined);
}
