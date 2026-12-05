// The app object the UI hangs off, and the parts every module reads from it.
import type { createHud } from "../hud.js";
import type { createDock } from "../dock.js";
import type { createSheets } from "../sheets.js";
import type { createCards } from "../cards.js";
import type { createDialog } from "../dialog.js";
import type { createToasts } from "../toasts.js";
import type { createPins } from "../pins.js";
import type { createDebug } from "../debug.js";
import type { createBanner } from "../banner.js";
import type { createCaption } from "../caption.js";
import type { Game, NewGameOpts } from "../../sim/game.js";
import type { State } from "../../sim/types.js";
import type { Renderer } from "../../render/types.js";
import type { Api } from "../types.js";
import type { Settings } from "../../sim/settings.js";

export interface AppParams {
  seed?: number;
  new?: boolean;
  jump?: string | null;
  speed?: string | null;
  debug?: boolean;
  mute?: boolean;
  render?: string;
}

/** Game, title lifecycle and the frame-to-frame state of the UI. */
export interface AppState {
  R: Renderer;
  settings: Settings;
  params: AppParams;
  game: Game | null;
  preview: State | null;
  mode: string;
  touchedAt: number;
  lastInput: number;
  lastAlert: number;
  glides?: number;
  director?: {
    back: { x: number; z: number; zoom: number | undefined };
    t: number;
    glides: number | undefined;
  } | null;
  debug?: ReturnType<typeof createDebug>;
  savedAt?: number;
  saveWarned?: boolean;
  pausedByHide?: boolean;
}

/** The UI parts built over the api. They exist before the first frame; the api reads them only when a method runs. */
export interface Parts {
  hud: ReturnType<typeof createHud>;
  dock: ReturnType<typeof createDock>;
  sheets: ReturnType<typeof createSheets>;
  cards: ReturnType<typeof createCards>;
  dialog: ReturnType<typeof createDialog>;
  toasts: ReturnType<typeof createToasts>;
  pins: ReturnType<typeof createPins>;
  banner: ReturnType<typeof createBanner>;
  caption: ReturnType<typeof createCaption>;
}

/** What createApp returns; main.ts drives the game through these. */
export interface App extends AppState, Partial<Parts> {
  api: Api;
  start?(): void;
  startNow?(opts?: NewGameOpts): Game;
  attach?(g: Game): void;
  detach?(): void;
  showTitleScreen?(): void;
  save?(): boolean;
  continueGame?(): void;
  newFarm?(): Promise<void>;
}

/** The last moment the player touched the screen or the camera. */
export const lastTouch = (app: AppState) =>
  Math.max(app.touchedAt, app.R.cam?.touchedAt ?? -1e9);
