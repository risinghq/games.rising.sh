// ---- for the map: what custom areas look like from above ---------------------------------------------------------------------------
import { TAU, col } from "../core/shared.js";
import type { EditorHandle, EditorPoint } from "../areas/types.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { edBind } from "./input/keyboard.js";

type ToMap = (x: number, z: number) => [number, number];
type Placed = NonNullable<EditorHandle["o"]>;

const SMALL = ["well", "stall", "tent", "campfire"];

function trace(g: CanvasRenderingContext2D, W: ToMap, pts: EditorPoint[]) {
  g.beginPath();
  pts.forEach((p: EditorPoint, i: number) => {
    const q = W(p[0], p[1]);
    if (i) g.lineTo(...q);
    else g.moveTo(...q);
  });
}

function dot(
  g: CanvasRenderingContext2D,
  W: ToMap,
  o: Placed,
  fill: string,
  r: number,
) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(...W(o.x, o.z), r, 0, TAU);
  g.fill();
}

// paths go down first so fences, houses and trees sit on top of them
function drawPaths(g: CanvasRenderingContext2D, W: ToMap, k: number) {
  for (const a of AREAS.list)
    for (const h of a.handles) {
      if (!h.o || h.obj.kind !== "path" || !h.o.pts) continue;
      g.strokeStyle = "rgba(160,128,86,0.9)";
      g.lineWidth = h.o.P.width! / k;
      trace(g, W, h.o.pts);
      g.stroke();
    }
}

function drawPiece(
  g: CanvasRenderingContext2D,
  W: ToMap,
  k: number,
  h: EditorHandle,
) {
  const o = h.o;
  if (!o) return;
  const kind = h.obj.kind;
  if ((kind === "fence" || kind === "wall" || kind === "hedgerow") && o.pts) {
    g.strokeStyle =
      kind === "hedgerow" ? "rgba(40,70,30,0.9)" : "rgba(60,46,32,0.9)";
    g.lineWidth = Math.max(1, 0.5 / k);
    trace(g, W, o.pts);
    g.stroke();
  }
  const b = h.building;
  if (b?.footprint) {
    trace(g, W, b.footprint);
    g.closePath();
    g.fillStyle = "#" + col(b.mapColor).getHexString();
    g.fill();
    g.lineWidth = Math.max(1, 0.35 / k);
    g.strokeStyle = "rgba(20,14,10,0.85)";
    g.stroke();
  } else if (kind === "pond")
    dot(g, W, o, "rgba(70,130,160,0.85)", (o.P.radius! * 0.85) / k);
  else if (kind === "tree" || kind === "grove")
    dot(
      g,
      W,
      o,
      "rgba(30,50,24,0.55)",
      (kind === "grove" ? o.P.radius! : 1.4 * o.s) / k,
    );
  else if (SMALL.includes(kind))
    dot(g, W, o, kind === "campfire" ? "#e08a3a" : "#8a7a68", 1.2 / k);
}

function drawNames(g: CanvasRenderingContext2D, W: ToMap) {
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const a of AREAS.list) {
    if (!a.hdr) continue;
    const [x, y] = W(a.hdr.x, a.hdr.z - a.hdr.r * 0.55);
    g.font = '700 20px "Alegreya Sans SC", sans-serif';
    g.lineWidth = 5;
    g.strokeStyle = "rgba(14,10,6,0.75)";
    g.strokeText(a.hdr.name, x, y);
    g.fillStyle = "#ffd38a";
    g.fillText(a.hdr.name, x, y);
  }
}

export function drawAreasOnMap(
  g: CanvasRenderingContext2D,
  W: ToMap,
  k: number,
  big: boolean,
) {
  if (!AREAS.list.length) return;
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  drawPaths(g, W, k);
  for (const a of AREAS.list) for (const h of a.handles) drawPiece(g, W, k, h);
  if (big) drawNames(g, W);
  g.restore();
}

edBind(); // F2 works from the moment the game is up
