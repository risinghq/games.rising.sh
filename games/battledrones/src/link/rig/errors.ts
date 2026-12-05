/** "raw": no echo cancellation, noise suppression or gain control (the default); "ec": echo cancellation on. */
export type MicMode = "raw" | "ec";

export type RigErrorReason =
  | "no-audio"
  | "no-worklet"
  | "mic-refused"
  | "no-mic"
  | "rate"
  | "update";

/** What the lobby says for each reason ("rate" carries the modem's own sentence). */
export const RIG_MESSAGES: Readonly<
  Record<Exclude<RigErrorReason, "rate">, string>
> = {
  "no-audio": "This browser can't play the sound link",
  "no-worklet": "This browser can't run the sound link",
  "mic-refused": "Microphone refused",
  "no-mic": "No microphone available: close other apps using it and try again",
  update: "A new version is ready: reload this phone (and your friend's)",
};

/** What to do about a reason, in a line: under the lobby's error, and the reconnect cover's after a failed tap. */
export const RIG_ADVICE: Readonly<Partial<Record<RigErrorReason, string>>> = {
  "mic-refused":
    "Allow the microphone for this site in the browser's settings, then try again.",
  rate: "Try again with headphones and Bluetooth disconnected.",
  "no-audio": "Try another browser.",
  "no-worklet": "Try another browser.",
};

export class RigError extends Error {
  constructor(
    readonly reason: RigErrorReason,
    message: string = reason === "rate"
      ? "This phone's audio can't carry the sound link"
      : RIG_MESSAGES[reason],
  ) {
    super(message);
    this.name = "RigError";
  }
}

/** Why the link's audio was lost ("modem": the modem stopped, WorkletTransport.stopped). */
export type LostReason =
  | "track-ended"
  | "track-muted"
  | "context"
  | "devicechange"
  | "modem";

export type RigStatus =
  | "opening"
  | "tap-to-start"
  | "running"
  | "lost"
  | "failed"
  | "closed";

export function asRigError(e: unknown): RigError {
  return e instanceof RigError ? e : new RigError("no-mic");
}

/** getUserMedia's errors, as the lobby tells them. */
export function micError(e: unknown): RigError {
  const name = (e as { name?: unknown } | null)?.name;
  if (
    name === "NotAllowedError" ||
    name === "SecurityError" ||
    name === "PermissionDeniedError"
  )
    return new RigError("mic-refused");
  return new RigError("no-mic");
}
