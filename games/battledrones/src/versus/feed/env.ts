import { fullscreen } from "../../ui/fullscreen";

/** The browser around the feed (tests pass their own pieces). */
export interface FeedEnv {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
  /** Null: no animation frames (the timer alone pumps). */
  requestAnimationFrame: ((fn: () => void) => unknown) | null;
  cancelAnimationFrame(id: unknown): void;
  /** Null: no DOM (no overlays, no report section, no visibility). */
  document: Document | null;
  /** pagehide (the page going away): the record and onExit. */
  window: Pick<Window, "addEventListener" | "removeEventListener"> | null;
  /** localStorage (the win/loss record) and sessionStorage (the rematch), or null where blocked. */
  local: Pick<Storage, "getItem" | "setItem"> | null;
  session: Pick<Storage, "getItem" | "setItem"> | null;
  /** Back to the menu (or into the rematch): fullscreen.reload(). */
  reload(): void;
  /** For the record's `created`. */
  date(): Date;
}

function storage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

export function browserEnv(): FeedEnv {
  if (typeof window === "undefined")
    return {
      setInterval: () => null,
      clearInterval: () => undefined,
      requestAnimationFrame: null,
      cancelAnimationFrame: () => undefined,
      document: null,
      window: null,
      local: null,
      session: null,
      reload: () => undefined,
      date: () => new Date(),
    };
  return {
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (id) => window.clearInterval(id as number),
    requestAnimationFrame: (fn) => window.requestAnimationFrame(fn),
    cancelAnimationFrame: (id) => window.cancelAnimationFrame(id as number),
    document,
    window,
    local: storage("localStorage"),
    session: storage("sessionStorage"),
    reload: () => fullscreen.reload(),
    date: () => new Date(),
  };
}
