import type * as THREE from "three";
import type { KFIRES } from "../core/kfires.js";
import type { ActorEntity } from "../chars/types.js";
import type {
  ActorBubble,
  ActorMapSpot,
  ActorToast,
  ActorTyping,
  RegionName,
} from "./shared.js";
import type {
  RulesDialogChoice,
  RulesDialogueSpeaker,
} from "../dialog/types.js";
import type { EditorArea } from "../areas/types.js";

export interface EmberwickUI {
  bubbles: ActorBubble[];
  toasts: ActorToast[];
  dlgTyping: ActorTyping | null;
  mapBase: HTMLCanvasElement | null;
  mapUG: HTMLCanvasElement | null;
  colliderLines: THREE.LineSegments[] | null;
  bannerT: number;
  lastPlace: string;
  region: RegionName | null;
  regionT: number;
  paused: boolean;
  idle: number;
  mapT: number;
  statT: number;
  trackT: number;
  trackId: string | null;
  areaIn: EditorArea | null;
  mapHoverF: ActorMapSpot | null;
  warmEl: HTMLElement | null;
  _fn: string | undefined;
  _dl: string | undefined;
  _pv: string | undefined;
  _pn: string | undefined;
  _pt: string | undefined;
  status(s: string): void;
  ready(): void;
  begin(save: { q?: { main?: number }; time?: number } | null): void;
  toTitle(): void;
  init(): void;
  toggleCutaway(): void;
  togglePanel(): void;
  cycleTime(): void;
  showBanner(name: string, sub: string, quick?: boolean): void;
  partyBanter(b: { id?: string }): void;
  bubble(c: ActorEntity | undefined, text: string, dur?: number): void;
  dlgLine(
    who: RulesDialogueSpeaker,
    text: string,
    o?: Record<string, unknown>,
  ): void;
  dlgChoices(list: RulesDialogChoice[] | null): void;
  selChoice(): void;
  typing(): boolean;
  finishTyping(): void;
  hideDialog(): void;
  toast(title: string, text: string, kind?: string, dur?: number): void;
  letterbox(on: boolean): void;
  fade(to: number, sec?: number): void;
  vision(on: boolean): void;
  flash(kind: string): void;
  boss(on: boolean, k?: number, name?: string): void;
  buildSpellbar(): void;
  updateSpellbar(): void;
  updateTracker(): void;
  trackTarget(): { x: number; z: number; ug?: boolean } | null;
  modalOpen(): boolean;
  closeModals(): void;
  openJournal(): void;
  buildMap(): void;
  drawMap(): void;
  openMap(): void;
  travelSpots(): Array<(typeof KFIRES)[number]>;
  canTravel(): boolean;
  drawBigMap(): void;
  mapPick(e: MouseEvent): ActorMapSpot | null;
  mapHover(e: MouseEvent): void;
  mapClick(e: MouseEvent): void;
  saveCodeOf(json: string): string;
  parseSaveCode(code: string): unknown | null;
  openSaveCode(): void;
  openMenu(): void;
  showEnding(e: { eyebrow?: string; title: string; text: string[] }): void;
  joyShow(x: number, y: number): void;
  joyMove(dx: number, dy: number): void;
  joyHide(): void;
  toggleColliders(): void;
  buildPortraits(): void;
  update(dt: number, t: number): void;
  updateStats(dt: number): void;
}
