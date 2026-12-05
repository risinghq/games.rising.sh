import type { ModemConfig } from "../modem/core";
import {
  loadWorklet,
  WorkletTransport,
  type WorkletTransportOptions,
} from "../worklet-transport";
import type { MicMode } from "./errors";

/** The transport members the rig and RigLink use: WorkletTransport's. */
export type RigTransport = Pick<
  WorkletTransport,
  | "node"
  | "t0"
  | "onError"
  | "capacity"
  | "send"
  | "poll"
  | "slots"
  | "now"
  | "setMode"
  | "setSessionKey"
  | "stats"
  | "close"
  | "reconfigure"
  | "setGain"
  | "modemStats"
  | "takeGaps"
  | "detectedPlan"
  | "stopped"
>;

export interface WakeLockLike {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener(type: "release", fn: () => void): void;
}

/** What the rig takes from the browser. */
export interface RigEnv {
  navigator: {
    mediaDevices?: {
      getUserMedia(c: MediaStreamConstraints): Promise<MediaStream>;
      enumerateDevices?(): Promise<MediaDeviceInfo[]>;
      addEventListener(type: "devicechange", fn: () => void): void;
      removeEventListener(type: "devicechange", fn: () => void): void;
    };
    wakeLock?: { request(type: "screen"): Promise<WakeLockLike> };
    audioSession?: { type: string };
  };
  document: {
    readonly visibilityState: DocumentVisibilityState;
    addEventListener(type: "visibilitychange", fn: () => void): void;
    removeEventListener(type: "visibilitychange", fn: () => void): void;
  } | null;
  /** A new link context (null: no Web Audio). */
  createContext(): AudioContext | null;
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(h: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(h: unknown): void;
  loadWorklet(ctx: AudioContext): Promise<void>;
  createTransport(
    ctx: AudioContext,
    cfg: ModemConfig,
    opts: WorkletTransportOptions,
  ): RigTransport;
}

/**
 * The wake lock is there but does nothing: an iOS Home Screen app before
 * 18.4, where request() resolves and the screen still dims and locks
 * (WebKit bug 254545: the lock turned off UIApplication's idle timer, and a
 * Home Screen app is a view service, not a UIApplication; the Safari 18.4
 * release notes list "Fixed Wake Lock API for Home Screen Web Apps").
 * `navigator.standalone`, which only Apple's WebKit has, is true in a Home
 * Screen app (and in a Mac's Dock web app: no touch screen). The version
 * comes from the engine, not the user agent (an iPad's names no iOS
 * version): Iterator helpers shipped in the same release.
 */
function wakeLockIsDud(
  nav: { standalone?: unknown; maxTouchPoints?: number },
  engine: object = globalThis,
): boolean {
  if (nav.standalone !== true || !nav.maxTouchPoints) return false;
  const it = (engine as { Iterator?: { prototype?: { map?: unknown } } })
    .Iterator;
  return typeof it?.prototype?.map !== "function";
}

/** The browser's RigEnv. */
function browserEnv(): RigEnv {
  const nav = navigator as Navigator & {
    audioSession?: { type: string };
    standalone?: boolean;
  };
  return {
    navigator: {
      mediaDevices: nav.mediaDevices,
      wakeLock:
        "wakeLock" in nav && !wakeLockIsDud(nav) ? nav.wakeLock : undefined,
      audioSession: nav.audioSession,
    },
    document,
    createContext: () => {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      return AC ? new AC({ latencyHint: "interactive" }) : null;
    },
    now: () => performance.now(),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (h) => window.clearTimeout(h as number),
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (h) => window.clearInterval(h as number),
    loadWorklet,
    createTransport: (ctx, cfg, opts) => new WorkletTransport(ctx, cfg, opts),
  };
}

export interface RigOptions {
  micMode: MicMode;
  /** Stand-ins for the browser's pieces (tests). */
  env?: Partial<RigEnv>;
}

/** The browser env, but only for the pieces the caller didn't stub (so tests never touch window). */
export function browserEnvLazy(
  stub: Partial<RigEnv> | undefined,
): Partial<RigEnv> {
  const all: (keyof RigEnv)[] = [
    "navigator",
    "document",
    "createContext",
    "now",
    "setTimeout",
    "clearTimeout",
    "setInterval",
    "clearInterval",
    "loadWorklet",
    "createTransport",
  ];
  if (stub && all.every((k) => k in stub)) return {};
  return browserEnv();
}
