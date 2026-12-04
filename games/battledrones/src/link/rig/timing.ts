/** The ways out of the overlay: Leave is offered after this many failed reconnects. */
export const LEAVE_AFTER_FAILURES = 2;
/**
 * A reconnect counts as having worked once the link has held this long
 * after it: lost again sooner (a modem that stops again at every rebuild,
 * a microphone that drops at once), the tap failed after all, so the
 * overlay still reaches Leave.
 */
export const RECOVERED_MS = 10_000;
/** The lobby starts lockstep, and the overlay closes, after this much gap-free capture (ms). */
export const CAPTURE_OK_MS = 1500;
/** onLost thresholds (ms). */
export const MUTED_MS = 1000;
export const NOT_RUNNING_MS = 500;
/** How long to wait on a resume() after the gesture (ms), and before calling a reconnect failed. */
export const RESUME_WAIT_MS = 300;
export const RECONNECT_WAIT_MS = 1000;
/** How long the watch waits for a mic mode switch's request before calling the microphone gone (ms). */
export const SWITCH_WAIT_MS = 3000;
/** The watch's poll (ms). */
export const TICK_MS = 100;
