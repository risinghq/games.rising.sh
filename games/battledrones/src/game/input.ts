import { PLAYER, type Controller, type TapHit } from "../core/controller";
import {
  GestureRecognizer,
  isHoldRelease,
  strandedPointers,
  type GesturePointer,
} from "./gestures";
import type { MatchCamera } from "./match-camera";
import type { MatchOverlay } from "./overlay";
import type { PlacementView } from "./placement-view";
import type { EntityRenderer } from "./render/entities";
import type { CameraRig } from "./three/camera";
import type { Awareness } from "./awareness-view";
import type { CommandUi } from "../ui/command";
import type { Hud } from "../ui/hud";
import type { PowerPanel } from "../ui/powers";
import type { World } from "../sim/types";

export interface InputDeps {
  canvas: HTMLCanvasElement;
  rig: CameraRig;
  world: World;
  entities: EntityRenderer;
  ctrl: Controller;
  place: PlacementView;
  overlay: MatchOverlay;
  camera: MatchCamera;
  power: PowerPanel;
  hud: Hud;
  aware: Awareness;
  command: CommandUi;
  pick(sx: number, sy: number): TapHit;
  /** The HQ-kill cinematic owns the camera: no input reaches the map. */
  cinematic(): boolean;
  /** The clock waits for the player's opener pick: pause stays off. */
  waitingForOpener(): boolean;
  /** A duel runs at one speed. */
  interactive: boolean;
}

/** A screen box, in CSS px. */
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The player's hands on a match: pointer and wheel events become taps, boxes,
 * pans and pinches (gestures.ts), and those become commands, selections and
 * camera moves. Keys act on the same targets.
 */
export class MatchInput {
  private readonly gest: GestureRecognizer;
  /** Shift was held on the click that fires a tap (it adds or removes a unit), or ends a box (it adds the box). */
  private shift = false;
  /** Touch pointers down on the map, where last seen (client px): checked against the real fingers. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private readonly unbind: (() => void)[] = [];

  constructor(private readonly d: InputDeps) {
    this.gest = new GestureRecognizer({
      onTap: (sx, sy, type) => this.tap(sx, sy, type),
      onDoubleTap: (sx, sy) => this.doubleTap(sx, sy),
      onBoxStart: (sx, sy) => {
        d.overlay.boxRect = { x0: sx, y0: sy, x1: sx, y1: sy };
      },
      onBoxMove: (sx, sy) => {
        if (d.overlay.boxRect) {
          d.overlay.boxRect.x1 = sx;
          d.overlay.boxRect.y1 = sy;
        }
      },
      onBoxEnd: (sx, sy, released) => this.endBox(sx, sy, released),
      onPan: (dx, dy) => d.camera.pan(dx, dy),
      onPanEnd: () => d.camera.endPan(),
      onPinch: (scale, cx, cy) => d.camera.pinch(scale, cx, cy),
      onRightClick: (sx, sy) => this.rightClick(sx, sy),
      onWheel: (deltaY, sx, sy) =>
        d.camera.zoomBy(deltaY > 0 ? 0.85 : 1.18, sx, sy),
    });
    this.bindPointer();
    this.bindKeys();
  }

  /** Every frame: long-presses mature, double-tap windows close. */
  tick(now: number): void {
    this.gest.tick(now);
  }

  /** A touch the placement ghost declined (a finger off the ghost) goes to the map's gestures. */
  handoff(p: GesturePointer): void {
    this.gest.down(p, performance.now());
  }

  /** Drop any gesture in progress (the match ended). */
  reset(): void {
    this.gest.reset();
  }

  destroy(): void {
    for (const f of this.unbind) f();
  }

  // ---------------------------------------------------------- gestures ---

  private worldAt(sx: number, sy: number): { x: number; y: number } {
    return this.d.rig.ground(sx, sy);
  }

  private tap(
    sx: number,
    sy: number,
    type: GesturePointer["pointerType"],
  ): void {
    const d = this.d;
    if (d.place.tap(sx, sy, type)) return; // placing: move the ghost / build
    const p = this.worldAt(sx, sy);
    if (d.power.tapWorld(p.x, p.y)) return; // an armed calldown fires here
    d.ctrl.tapWorld(p.x, p.y, d.pick(sx, sy), this.shift);
  }

  private doubleTap(sx: number, sy: number): void {
    const d = this.d;
    if (d.place.tap(sx, sy)) return; // 2nd tap lands on the ghost it just moved: build
    const hit = d.pick(sx, sy);
    if (hit.kind !== "ownUnit") return;
    if (this.shift) return d.ctrl.toggleUnit(hit.id); // quick Shift+clicks each toggle a unit
    const kind = d.world.units.get(hit.id)?.kind;
    const ids = [...d.world.units.values()]
      .filter(
        (u) =>
          u.faction === PLAYER && u.kind === kind && d.rig.onScreen(u.x, u.y),
      )
      .map((u) => u.id);
    d.ctrl.selectUnits(ids);
  }

  private endBox(sx: number, sy: number, released: boolean): void {
    const d = this.d;
    const start = d.overlay.boxRect;
    if (!start) return;
    d.overlay.boxRect = null;
    // cut short (a second finger to pinch, a cancelled pointer): no drop, no selection
    if (!released) return;
    // a long-press released without dragging (the degenerate box): an armed
    // calldown fires there (press and hold to aim), as a tap would; else, with
    // loaded Condors selected, they fly there and drop their squads (and a
    // lift selected flies its Goliath there and sets it down)
    if (isHoldRelease(start.x0, start.y0, sx, sy)) {
      const p = this.worldAt(sx, sy);
      if (d.power.tapWorld(p.x, p.y)) return;
      if (d.ctrl.dropAt(p.x, p.y)) return;
    }
    const ids = this.unitsInBox({
      x0: Math.min(start.x0, sx),
      y0: Math.min(start.y0, sy),
      x1: Math.max(start.x0, sx),
      y1: Math.max(start.y0, sy),
    });
    if (ids.length === 0) return;
    if (this.shift) d.ctrl.addUnits(ids); // Shift+drag adds to the selection
    else d.ctrl.selectUnits(ids);
  }

  /** The player's units DRAWN inside `box` (aircraft by where they fly), combat units first: a box over the mining line shouldn't grab harvesters. */
  private unitsInBox(box: Box): number[] {
    const { world, entities, rig } = this.d;
    const inBox = [...world.units.values()].filter((u) => {
      if (u.faction !== PLAYER) return false;
      const p = entities.pos(u.id);
      const s = p
        ? rig.project(p.x, p.y, (p.h + p.top) / 2)
        : rig.project(u.x, u.y);
      return s.x >= box.x0 && s.x <= box.x1 && s.y >= box.y0 && s.y <= box.y1;
    });
    const army = inBox.filter((u) => u.kind !== "harvester");
    return (army.length > 0 ? army : inBox).map((u) => u.id);
  }

  private rightClick(sx: number, sy: number): void {
    const d = this.d;
    if (d.power.targeting) return d.power.cancel(); // right-click disarms a calldown
    if (d.ctrl.placing) {
      d.ctrl.placing = null; // right-click cancels placement
      return;
    }
    const p = this.worldAt(sx, sy);
    let hit = d.pick(sx, sy);
    // right-click on our own Condor with squads selected (or a squad with Condors selected) loads it,
    // and on our own Goliath with two empty Condors selected lifts it
    if (hit.kind === "ownUnit" && d.ctrl.boardTap(hit.id)) return;
    // right-click never re-selects; own entities count as ground
    if (hit.kind === "ownUnit" || hit.kind === "ownBuilding")
      hit = { kind: "ground" };
    d.ctrl.tapWorld(p.x, p.y, hit);
  }

  // -------------------------------------------------------- DOM events ---

  private on<K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ): void {
    el.addEventListener(type, fn as EventListener, opts);
    this.unbind.push(() =>
      el.removeEventListener(type, fn as EventListener, opts),
    );
  }

  private onWindow<K extends keyof WindowEventMap>(
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ): void {
    window.addEventListener(type, fn as EventListener, opts);
    this.unbind.push(() =>
      window.removeEventListener(type, fn as EventListener, opts),
    );
  }

  private toPointer(e: PointerEvent): GesturePointer {
    const r = this.d.canvas.getBoundingClientRect();
    return {
      id: e.pointerId,
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      pointerType: (e.pointerType || "mouse") as GesturePointer["pointerType"],
      button: e.button,
    };
  }

  /** An armed calldown's preview follows the mouse, or the finger on the map. */
  private aim(p: GesturePointer): void {
    if (!this.d.power.targeting) return;
    const q = this.worldAt(p.x, p.y);
    this.d.power.aim(q.x, q.y);
  }

  private bindPointer(): void {
    const { canvas, place, camera } = this.d;
    this.on(canvas, "pointerdown", (e) => {
      if (this.d.cinematic()) return; // the camera belongs to the cinematic now
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events can't be captured */
      }
      camera.stopGlide(); // touching the map stops any glide
      if (e.pointerType === "touch")
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = this.toPointer(e);
      this.aim(p);
      if (place.down(p)) return; // a finger on the ghost drags it
      this.gest.down(p, performance.now());
    });
    this.on(canvas, "pointermove", (e) => {
      const f = this.fingers.get(e.pointerId);
      if (f) {
        f.x = e.clientX;
        f.y = e.clientY;
      }
      const p = this.toPointer(e);
      this.aim(p);
      if (!place.move(p)) this.gest.move(p, performance.now());
    });
    this.on(canvas, "pointerup", (e) => {
      this.fingers.delete(e.pointerId);
      const p = this.toPointer(e);
      this.shift = e.shiftKey;
      if (!place.up(p)) this.gest.up(p, performance.now());
    });
    this.on(canvas, "pointercancel", (e) => {
      this.fingers.delete(e.pointerId);
      const p = this.toPointer(e);
      if (!place.up(p)) this.gest.cancel(p);
    });
    // iOS Safari can end a touch with neither pointerup nor pointercancel (an
    // abandoned edge swipe), leaving a finger counted as down for good: every
    // later touch became the second finger of a pinch (pan and zoom still
    // worked; taps and boxes never did). Each touchstart lists the fingers
    // really down (wherever they landed): let go of pointers with none there.
    this.onWindow(
      "touchstart",
      (e) => {
        const gone = strandedPointers(this.fingers, e.touches);
        if (gone.length === 0) return;
        for (const id of gone) {
          this.fingers.delete(id);
          place.forget(id);
        }
        this.gest.forget(gone, performance.now());
      },
      { capture: true, passive: true },
    );
    this.on(
      canvas,
      "wheel",
      (e) => {
        e.preventDefault();
        if (this.d.cinematic()) return;
        const r = canvas.getBoundingClientRect();
        this.gest.wheel(e.deltaY, e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
  }

  private bindKeys(): void {
    this.onWindow("keydown", (e) => {
      if (isTyping(e)) return;
      this.panKey(e);
      if (e.key === "Escape") return this.escape();
      if (this.d.cinematic() || e.repeat) return; // (the cinematic: no zoom, squads or jumps)
      this.command(e);
    });
    this.onWindow("keyup", (e) => this.d.camera.keyUp(e.code));
    this.onWindow("blur", () => this.d.camera.releaseKeys());
  }

  /** Arrows and WASD pan the camera (not with Ctrl/Cmd held). */
  private panKey(e: KeyboardEvent): void {
    const arrow = e.code.startsWith("Arrow");
    if (!arrow && !["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) return;
    if (!e.ctrlKey && !e.metaKey) this.d.camera.keyDown(e.code);
    if (arrow) e.preventDefault();
  }

  private escape(): void {
    this.d.power.cancel();
    this.d.ctrl.placing = null;
    this.d.ctrl.clearSelection();
  }

  private command(e: KeyboardEvent): void {
    const { ctrl, camera, hud, aware } = this.d;
    if (e.key === "+" || e.key === "=") camera.zoomBy(1.3);
    else if (e.key === "-" || e.key === "_") camera.zoomBy(1 / 1.3);
    else if ((e.key === "p" || e.key === " ") && !this.d.waitingForOpener()) {
      if (e.key === " ") e.preventDefault();
      hud.togglePause();
    } else if (e.key === "q") ctrl.selectArmy();
    else if (e.key === "u") ctrl.unloadSelected();
    else if (e.key === "g") ctrl.toggleAnchor(); // selected Goliaths anchor, or pack up
    else if (e.key === "Delete") ctrl.sellSelected();
    else if (e.key === "." && !this.d.interactive) aware.cycleSpeed(); // (a duel runs at one speed)
    else if (e.key === "j") aware.jump();
    else if (e.key === "c") camera.toggleDirector();
    else if (/^Digit[1-3]$/.test(e.code)) {
      // squads: 1–3 select (twice: fly there); Ctrl/Cmd/Shift + 1–3 save
      const save = e.ctrlKey || e.metaKey || e.shiftKey;
      if (save) e.preventDefault();
      this.d.command.key(Number(e.code.slice(5)) - 1, save);
    }
  }
}

function isTyping(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return (
    !!t &&
    (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
  );
}
