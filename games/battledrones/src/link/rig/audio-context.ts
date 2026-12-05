import type { RigEnv } from "./env";
import { closeContext } from "./mic";
import { RESUME_WAIT_MS } from "./timing";

/** A new link context (null: none could be made). */
export function makeContext(env: RigEnv): AudioContext | null {
  try {
    return env.createContext();
  } catch {
    return null;
  }
}

/** resume() and a 1-sample silent buffer: what a gesture must do for sound to start on a phone. */
export function wakeUp(ctx: AudioContext): void {
  try {
    void ctx.resume().catch(() => undefined);
    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start();
  } catch {
    /* a closed context: the caller sees its state */
  }
}

/** Resume again and wait (at most `ms`) for it to take. */
export async function settleResume(
  env: RigEnv,
  ctx: AudioContext,
  ms = RESUME_WAIT_MS,
): Promise<boolean> {
  if (ctx.state === "running") return true;
  let timer: unknown = null;
  await Promise.race([
    ctx.resume().then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((r) => (timer = env.setTimeout(r, ms))),
  ]);
  env.clearTimeout(timer);
  return (ctx.state as string) === "running";
}

/**
 * A context made now, woken, when its rate is higher than `ctx`'s (else
 * null, and it is closed): once capture has activated the session, Safari
 * reads the session's rate afresh for a new context, and a page that is
 * capturing may start one without a tap.
 */
export function higherRate(
  env: RigEnv,
  ctx: AudioContext,
): AudioContext | null {
  const again = makeContext(env);
  if (again && again.sampleRate > ctx.sampleRate && again.audioWorklet) {
    wakeUp(again);
    return again;
  }
  if (again) closeContext(again);
  return null;
}
