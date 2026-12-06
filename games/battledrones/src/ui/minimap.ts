import { BUILDINGS, GOLIATH } from "../sim/balance";
import { Vis } from "../sim/fog";
import { unitSeenBy } from "../sim/infantry";
import type { Faction, Unit, World } from "../sim/types";
import { mapThumbUrl } from "../game/assets";
import { PLAYER, isRooted, type Controller } from "../core/controller";
import type { SurvivalHud } from "./survival";

const MINIMAP_PX = 256;
/** Under Uncharted, unscouted ground on the minimap: solid (the usual shroud's colour, opaque). */
const MINIMAP_SHROUD = "rgb(5,7,12)";
/**
 * Minimap marks in side colours, not friend and foe: blue is blue on both
 * phones of a sound duel. Unit blips come in two tints of each side's colour,
 * the brighter one for our own army so it still stands out. Blue's own tint
 * and red's foe tint are the two the minimap always used, so blue's player
 * sees it exactly as before; a red player sees red lifted a step and blue
 * dimmed by about the same step (7 L*), still clear of blue's building fill.
 */
const MINIMAP_SIDE: Record<
  Faction,
  {
    building: string;
    own: string;
    foe: string;
    ring: string;
    goliath: string;
    goliathRim: string;
  }
> = {
  blue: {
    building: "#3d8bff",
    own: "#9fd0ff",
    foe: "#78bcff",
    ring: "rgba(159,208,255,0.6)",
    goliath: "#cfe8ff",
    goliathRim: "#1d4f8f",
  },
  red: {
    building: "#ff4a3a",
    own: "#ffccc2",
    foe: "#ffb0a0",
    ring: "rgba(255,140,120,0.6)",
    goliath: "#ff7a66",
    goliathRim: "#5a0f08",
  },
  green: {
    building: "#2fbf55",
    own: "#c2f7cf",
    foe: "#8ee6a4",
    ring: "rgba(150,240,170,0.6)",
    goliath: "#c8ffd6",
    goliathRim: "#0f4d22",
  },
  purple: {
    building: "#9a55ff",
    own: "#e3ccff",
    foe: "#c9a8ff",
    ring: "rgba(200,160,255,0.6)",
    goliath: "#e6d4ff",
    goliathRim: "#3a1270",
  },
};

/**
 * The minimap blip of one of side `f`'s units, as `pov`'s player sees it. A
 * spectator (null) has no army of its own and sees what blue's player sees,
 * which is what spectators have always seen.
 */
export function minimapDot(f: Faction, pov: Faction | null): string {
  const side = MINIMAP_SIDE[f];
  return f === (pov ?? "blue") ? side.own : side.foe;
}

/**
 * Under Uncharted, the minimap's unexplored tiles as solid rects (x, y, w, h, … in px of an S-px
 * minimap): a run per row, on whole pixels, covering every pixel an unexplored tile touches —
 * translucent tiles meeting mid-pixel would let the map's thumbnail through at their seams.
 */
export function shroudRects(
  vis: ArrayLike<number>,
  W: number,
  H: number,
  S: number,
): number[] {
  const k = S / W;
  const out: number[] = [];
  for (let ty = 0; ty < H; ty++) {
    const y0 = Math.floor(ty * k);
    const y1 = Math.ceil((ty + 1) * k);
    for (let tx = 0; tx < W;) {
      if (vis[ty * W + tx] !== Vis.Unexplored) {
        tx++;
        continue;
      }
      const run = tx;
      while (tx < W && vis[ty * W + tx] === Vis.Unexplored) tx++;
      const x0 = Math.floor(run * k);
      out.push(x0, y0, Math.ceil(tx * k) - x0, y1 - y0);
    }
  }
  return out;
}

/** What the minimap reads from the game. */
interface MinimapDeps {
  world: World;
  ctrl: Controller;
  uncharted: boolean;
  viewQuad(): { x: number; y: number }[];
  centerCamera(wx: number, wy: number): void;
  matchSeconds(): number;
  wrecks?: () => { x: number; y: number }[];
  calldowns?: () => { x: number; y: number; r: number; enemy: boolean }[];
  minimapOverlay?: (ctx: CanvasRenderingContext2D, k: number) => void;
  /** Last Stand's wave arrow. */
  survival: Pick<SurvivalHud, "drawMinimap"> | null;
}

interface Minimap {
  /** Redraw at most four times a second; call it every frame. */
  update(nowMs: number): void;
  /** An alert ring at a tile: "hit" for damage taken, "inbound" for a raid on its way. */
  ping(x: number, y: number, kind?: "hit" | "inbound"): void;
}

/** The corner map: draws the battlefield, and a press on it flies the camera there. */
export function createMinimap(
  canvas: HTMLCanvasElement,
  api: MinimapDeps,
): Minimap {
  const { world: w, uncharted } = api;
  canvas.width = MINIMAP_PX;
  canvas.height = MINIMAP_PX;
  const mctx = canvas.getContext("2d")!;
  // (under Uncharted it only ever shows through scouted tiles: drawMinimap)
  const thumb = new Image();
  thumb.src = mapThumbUrl(w.mapId);
  const pings: { x: number; y: number; t: number; kind?: "hit" | "inbound" }[] =
    [];

  const moveCameraTo = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    api.centerCamera(
      ((e.clientX - r.left) / r.width) * w.width,
      ((e.clientY - r.top) / r.height) * w.height,
    );
  };
  let pressed = false;
  canvas.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    pressed = true;
    canvas.setPointerCapture(e.pointerId);
    moveCameraTo(e);
  });
  canvas.addEventListener("pointermove", (e) => pressed && moveCameraTo(e));
  canvas.addEventListener("pointerup", () => (pressed = false));

  /** The map's thumbnail, or plain ground until it has loaded. */
  function drawGround(S: number): void {
    mctx.clearRect(0, 0, S, S);
    if (thumb.complete && thumb.naturalWidth > 0)
      mctx.drawImage(thumb, 0, 0, S, S);
    else {
      mctx.fillStyle = "#26301f";
      mctx.fillRect(0, 0, S, S);
    }
  }

  function drawFog(S: number, k: number, vis: ArrayLike<number>): void {
    for (let ty = 0; ty < w.height; ty++)
      for (let tx = 0; tx < w.width; tx++) {
        const v = vis[ty * w.width + tx];
        if (v === Vis.Visible || (uncharted && v === Vis.Unexplored)) continue;
        mctx.fillStyle =
          v === Vis.Unexplored ? "rgba(5,7,12,0.96)" : "rgba(5,7,12,0.5)";
        mctx.fillRect(tx * k, ty * k, k + 0.5, k + 0.5);
      }
    if (!uncharted) return;
    mctx.fillStyle = MINIMAP_SHROUD;
    const r = shroudRects(vis, w.width, w.height, S);
    for (let i = 0; i < r.length; i += 4)
      mctx.fillRect(r[i]!, r[i + 1]!, r[i + 2]!, r[i + 3]!);
  }

  /** Resource fields that still hold anything. */
  function drawScrap(k: number, fogOn: boolean, vis: ArrayLike<number>): void {
    mctx.fillStyle = "rgba(255,214,110,0.55)";
    for (let i = 0; i < w.terrain.length; i++) {
      if (w.scrap[i]! <= 0) continue;
      const tx = i % w.width;
      const ty = (i - tx) / w.width;
      if (fogOn && vis[i] === Vis.Unexplored) continue;
      mctx.fillRect(tx * k + k * 0.25, ty * k + k * 0.25, k * 0.5, k * 0.5);
    }
  }

  /** Wrecks worth salvaging (fog-respecting: the renderer only lists ones we've seen). */
  function drawWrecks(k: number): void {
    mctx.fillStyle = "#ffd66e";
    for (const r of api.wrecks?.() ?? [])
      mctx.fillRect(r.x * k - 2, r.y * k - 2, 4, 4);
  }

  /** Enemy buildings as last seen under fog (all of them without), then ours. */
  function drawBuildings(k: number, fogOn: boolean): void {
    const enemy = fogOn
      ? [...w.fog[PLAYER].known.values()]
      : [...w.buildings.values()].filter((b) => b.faction !== PLAYER);
    const own = [...w.buildings.values()].filter((b) => b.faction === PLAYER);
    for (const b of [...enemy, ...own]) {
      const size = BUILDINGS[b.kind].size;
      mctx.fillStyle = MINIMAP_SIDE[b.faction].building;
      mctx.fillRect(b.tx * k, b.ty * k, size * k, size * k);
    }
  }

  /** Unit blips; returns the Goliaths, which are drawn on top. */
  function drawUnits(k: number, fogOn: boolean): Unit[] {
    const goliaths: Unit[] = [];
    for (const u of w.units.values()) {
      // (in sight, and not a Sniper Team hidden in the woods; an enemy Goliath can't hide)
      if (u.faction !== PLAYER && fogOn && !unitSeenBy(w, PLAYER, u)) continue;
      mctx.fillStyle = minimapDot(
        u.faction,
        api.ctrl.spectator ? null : PLAYER,
      );
      if (u.goliath) goliaths.push(u);
      else mctx.fillRect(u.x * k - 2, u.y * k - 2, 4, 4);
    }
    return goliaths;
  }

  /** A big outlined diamond, an anchored one ringed with its build ring. */
  function drawGoliath(u: Unit, k: number): void {
    const side = MINIMAP_SIDE[u.faction];
    const x = u.x * k;
    const y = u.y * k;
    if (isRooted(u)) {
      mctx.strokeStyle = side.ring;
      mctx.lineWidth = 1;
      mctx.beginPath();
      mctx.arc(
        x,
        y,
        Math.max(7, (GOLIATH.buildRing + GOLIATH.footprint / 2) * k),
        0,
        Math.PI * 2,
      );
      mctx.stroke();
    }
    // (the minimap shows at under half its canvas size on a phone: a unit blip is ~2 px there, this ~8)
    const r = 9;
    mctx.beginPath();
    mctx.moveTo(x, y - r);
    mctx.lineTo(x + r, y);
    mctx.lineTo(x, y + r);
    mctx.lineTo(x - r, y);
    mctx.closePath();
    mctx.fillStyle = side.goliath;
    mctx.fill();
    mctx.strokeStyle = side.goliathRim;
    mctx.lineWidth = 2.5;
    mctx.stroke();
  }

  function ring(x: number, y: number, r: number, style: string, width: number) {
    mctx.strokeStyle = style;
    mctx.lineWidth = width;
    mctx.beginPath();
    mctx.arc(x, y, r, 0, Math.PI * 2);
    mctx.stroke();
  }

  /** Calldown reticles in flight (public: shown through the fog). */
  function drawCalldowns(k: number): void {
    for (const c of api.calldowns?.() ?? [])
      ring(
        c.x * k,
        c.y * k,
        Math.max(4, c.r * k),
        c.enemy ? "#ff3b30" : "#ffd23f",
        2,
      );
  }

  /** Alert pings, dropping each after three seconds. */
  function drawPings(k: number): void {
    const now = api.matchSeconds();
    for (let i = pings.length - 1; i >= 0; i--) {
      const p = pings[i]!;
      const age = now - p.t;
      if (age > 3) pings.splice(i, 1);
      else if (p.kind === "inbound") drawInbound(p.x * k, p.y * k, age);
      else
        ring(
          p.x * k,
          p.y * k,
          4 + age * 8,
          `rgba(255,80,60,${1 - age / 3})`,
          2,
        );
    }
  }

  /** A raid on its way: two amber rings, bigger and slower. */
  function drawInbound(x: number, y: number, age: number): void {
    for (const off of [0, 0.6]) {
      const a = Math.max(0, age - off);
      ring(x, y, 6 + a * 14, `rgba(255,190,70,${Math.max(0, 1 - a / 3)})`, 3);
    }
  }

  /** The camera's footprint. */
  function drawView(k: number): void {
    const quad = api.viewQuad();
    mctx.strokeStyle = "rgba(255,255,255,0.85)";
    mctx.lineWidth = 1.5;
    mctx.beginPath();
    quad.forEach((p, i) =>
      i === 0 ? mctx.moveTo(p.x * k, p.y * k) : mctx.lineTo(p.x * k, p.y * k),
    );
    mctx.closePath();
    mctx.stroke();
  }

  function drawMinimap(): void {
    const S = MINIMAP_PX;
    const k = S / w.width;
    const fogOn = api.ctrl.showFog;
    const vis = w.fog[PLAYER].vis;
    drawGround(S);
    if (fogOn) drawFog(S, k, vis);
    drawScrap(k, fogOn, vis);
    drawWrecks(k);
    drawBuildings(k, fogOn);
    for (const u of drawUnits(k, fogOn)) drawGoliath(u, k);
    api.minimapOverlay?.(mctx, k); // Uplinks and supply crates (game/render/objectives/)
    drawCalldowns(k);
    drawPings(k);
    api.survival?.drawMinimap(mctx, k, performance.now());
    drawView(k);
  }

  let lastDrawAt = 0;
  return {
    update(nowMs) {
      if (nowMs - lastDrawAt <= 250) return;
      lastDrawAt = nowMs;
      drawMinimap();
    },
    ping(x, y, kind) {
      if (pings.length < 12 || kind === "inbound")
        pings.push({ x, y, t: api.matchSeconds(), kind });
    },
  };
}
