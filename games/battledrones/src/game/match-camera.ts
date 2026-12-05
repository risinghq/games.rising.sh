import type { FxEvent, World } from "../sim/types";
import { mountCineToggle, type CineToggle } from "../ui/cinecam";
import { sfx } from "../core/audio";
import { CINE_KEY, Director } from "./director";
import type { CameraRig } from "./three/camera";

const MIN_ZOOM = 18;
export const MAX_ZOOM = 110;
export const DEFAULT_ZOOM = 42;

/** What the camera asks of the match around it. */
export interface CameraHost {
  /** The HQ-kill cinematic owns the camera. */
  cinematic(): boolean;
  /** Where the action is, and the tile the play area is centred on (for the director's shots). */
  viewCentre(): { x: number; y: number };
  playCentre(): { x: number; y: number };
  notify(text: string): void;
}

/**
 * The player's camera over a match: smooth zoom toward a target, pan momentum,
 * keyboard panning, and (AI vs AI) the director's cinematic shots, which the
 * player's own camera input takes over for a moment.
 */
export class MatchCamera {
  /** Smooth-zoom target and its screen anchor point (CSS px). */
  private targetZoom = DEFAULT_ZOOM;
  private zoomAnchor: { x: number; y: number } | null = null;
  /** Pan momentum: CSS-px/frame velocity that decays after release. */
  private glide: { x: number; y: number } | null = null;
  private lastPan = { x: 0, y: 0 };
  private readonly keys = new Set<string>();
  private director: Director | null = null;
  private directorOn = true;
  private toggle: CineToggle | null = null;

  constructor(
    private readonly rig: CameraRig,
    private readonly world: World,
    private readonly host: CameraHost,
  ) {}

  /** AI vs AI: the director takes the camera (on unless switched off before), with a 🎥 button in `hudRoot`. */
  enableDirector(hudRoot: HTMLElement): void {
    this.director = new Director(this.world);
    try {
      this.directorOn = localStorage.getItem(CINE_KEY) !== "0";
    } catch {
      /* storage blocked: on */
    }
    this.toggle = mountCineToggle(hudRoot, () => this.toggleDirector());
  }

  destroy(): void {
    this.toggle?.destroy();
  }

  get zoomTarget(): number {
    return this.targetZoom;
  }

  /** Zoom to `z` (within limits) at once, with no smoothing left to do. */
  setZoom(z: number): void {
    this.rig.zoom = this.clampedZoom(z);
    this.targetZoom = this.rig.zoom;
  }

  /** Re-fit the zoom limits after the window changed size. */
  refit(): void {
    this.setZoom(this.rig.zoom);
    this.rig.apply();
  }

  /** The player took the camera: the director steps back for a while. */
  take(): void {
    this.director?.hold();
  }

  stopGlide(): void {
    this.glide = null;
  }

  /** Nudge the smooth-zoom target (zoom buttons, +/- keys, wheel). */
  zoomBy(factor: number, anchorX?: number, anchorY?: number): void {
    this.take();
    this.targetZoom = this.clampedZoom(this.targetZoom * factor);
    this.zoomAnchor =
      anchorX !== undefined && anchorY !== undefined
        ? { x: anchorX, y: anchorY }
        : null;
  }

  /** A pinch is immediate: the target follows. */
  pinch(scale: number, cx: number, cy: number): void {
    this.take();
    this.rig.zoomAround(this.clampedZoom(this.rig.zoom * scale), cx, cy);
    this.targetZoom = this.rig.zoom;
  }

  pan(dx: number, dy: number): void {
    this.take();
    this.rig.pan(dx, dy);
    this.lastPan = { x: dx, y: dy };
    this.glide = null;
  }

  /** A pan that ends moving keeps gliding. */
  endPan(): void {
    if (Math.hypot(this.lastPan.x, this.lastPan.y) > 3)
      this.glide = { ...this.lastPan };
    this.lastPan = { x: 0, y: 0 };
  }

  centerOn(x: number, y: number): void {
    this.take();
    this.glide = null;
    this.rig.centerOn(x, y);
  }

  keyDown(code: string): void {
    this.keys.add(code);
    this.take();
  }

  keyUp(code: string): void {
    this.keys.delete(code);
  }

  releaseKeys(): void {
    this.keys.clear();
  }

  /** The director's events (hits, kills, captures) steer its next shot. */
  observe(fx: readonly FxEvent[], simSeconds: number): void {
    this.director?.events(fx, simSeconds);
  }

  /** The 🎥 button, or C: hand the camera to the director or take it back. */
  toggleDirector(): void {
    if (!this.director) return;
    this.directorOn = !this.directorOn;
    try {
      localStorage.setItem(CINE_KEY, this.directorOn ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (this.directorOn)
      this.director.reset({ ...this.host.viewCentre(), zoom: this.rig.zoom });
    this.toggle?.set(this.directorOn, false);
    sfx.play("click", 0.5);
    this.host.notify(
      this.directorOn
        ? "🎥 Cinematic camera on"
        : "🎥 Cinematic camera off — the camera is yours",
    );
  }

  /** Advance the camera by `delta` real ms. */
  update(delta: number): void {
    if (this.followDirector(delta)) return;
    this.easeZoom(delta);
    if (this.host.cinematic()) return; // the finale owns the camera (its pan and push-in): no keys, no momentum
    this.panByKeys(delta);
    this.coast(delta);
  }

  /**
   * The zoom the screen allows: zoomed all the way out, a big screen may take
   * in (most of) the whole map.
   */
  private clampedZoom(z: number): number {
    const fit = Math.min(
      this.rig.width / (this.world.width + 8),
      this.rig.height / (this.world.height * 0.8 + 8),
    );
    return Math.min(MAX_ZOOM, Math.max(Math.max(fit, MIN_ZOOM), z));
  }

  /**
   * AI vs AI with the director on: put the camera where it says. False when it
   * isn't driving this frame (off, the player has the camera for a moment, or
   * the finale owns it).
   */
  private followDirector(delta: number): boolean {
    const director = this.director;
    if (!director) return false;
    this.toggle?.set(this.directorOn, director.held);
    if (!this.directorOn || this.host.cinematic()) return false;
    const rig = this.rig;
    const shot = director.update(delta / 1000, {
      ...this.host.viewCentre(),
      zoom: rig.zoom,
    });
    this.toggle?.set(true, !shot);
    if (!shot) return false;
    this.setZoom(shot.zoom);
    this.zoomAnchor = null;
    this.glide = null;
    const c = this.host.playCentre();
    rig.placeAt(shot.x, shot.y, c.x, c.y);
    return true;
  }

  private easeZoom(delta: number): void {
    const rig = this.rig;
    if (Math.abs(rig.zoom - this.targetZoom) <= 0.01) return;
    const t = 1 - Math.pow(0.0025, delta / 1000);
    const next = rig.zoom + (this.targetZoom - rig.zoom) * t;
    const a = this.zoomAnchor ?? { x: rig.width / 2, y: rig.height / 2 };
    rig.zoomAround(this.clampedZoom(next), a.x, a.y);
  }

  /** Arrows / WASD, speed in CSS px/s. */
  private panByKeys(delta: number): void {
    const k = this.keys;
    let kx = 0;
    let ky = 0;
    if (k.has("ArrowLeft") || k.has("KeyA")) kx -= 1;
    if (k.has("ArrowRight") || k.has("KeyD")) kx += 1;
    if (k.has("ArrowUp") || k.has("KeyW")) ky -= 1;
    if (k.has("ArrowDown") || k.has("KeyS")) ky += 1;
    if (kx === 0 && ky === 0) return;
    const step = (700 * delta) / 1000;
    this.take();
    this.rig.pan(-kx * step, -ky * step);
    this.glide = null;
  }

  /** Pan momentum after a release. */
  private coast(delta: number): void {
    const g = this.glide;
    if (!g) return;
    this.rig.pan(g.x, g.y);
    const friction = Math.pow(0.9, delta / (1000 / 60));
    g.x *= friction;
    g.y *= friction;
    if (Math.hypot(g.x, g.y) < 0.4) this.glide = null;
  }
}
