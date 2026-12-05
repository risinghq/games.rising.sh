import { MIN_RATE } from "../modem/params";
import type { BandPlan } from "../transport";
import type { MicMode } from "./errors";

/** The getUserMedia audio constraints for a mic mode. */
export function micConstraints(mode: MicMode): MediaTrackConstraints {
  return {
    echoCancellation: mode === "ec",
    noiseSuppression: false,
    autoGainControl: false,
    channelCount: { ideal: 1 },
  };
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

/**
 * The microphone's own rate, when the browser reports one, can't carry
 * `plan`: the hardware captures at it whatever the context's rate (a
 * Bluetooth headset holds an iPhone at 16 kHz), so the friend's band
 * never reaches the modem.
 */
export function micRateProblem(
  plan: BandPlan,
  s: MediaStream | null,
): string | null {
  const sr = s ? micRate(s) : null;
  if (sr === null || sr >= MIN_RATE[plan]) return null;
  return `This phone's microphone runs at ${sr} Hz, which the sound link can't use`;
}

/** Close a context unless it already is (closing a closed one rejects). */
export function closeContext(ctx: AudioContext): void {
  if (ctx.state !== "closed") void ctx.close().catch(() => undefined);
}
