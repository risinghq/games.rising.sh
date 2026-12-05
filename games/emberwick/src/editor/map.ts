// ---- for the map: what custom areas look like from above ---------------------------------------------------------------------------
import { TAU, col } from "../core/shared.js";
import type { EditorPoint } from "../areas/types.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { edBind } from "./input/keyboard.js";

export function drawAreasOnMap(
  g: CanvasRenderingContext2D,
  W: (x: number, z: number) => [number, number],
  k: number,
  big: boolean,
) {
  if (!AREAS.list.length) return;
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const a of AREAS.list)
    for (const h of a.handles) {
      if (!h.o) continue;
      const kind = h.obj.kind;
      if (kind === "path" && h.o.pts) {
        g.strokeStyle = "rgba(160,128,86,0.9)";
        g.lineWidth = h.o.P.width! / k;
        g.beginPath();
        h.o.pts.forEach((p: EditorPoint, i: number) => {
          const q = W(p[0], p[1]);
          if (i) g.lineTo(...q);
          else g.moveTo(...q);
        });
        g.stroke();
      }
    }
  for (const a of AREAS.list)
    for (const h of a.handles) {
      if (!h.o) continue;
      const kind = h.obj.kind;
      if (
        (kind === "fence" || kind === "wall" || kind === "hedgerow") &&
        h.o.pts
      ) {
        g.strokeStyle =
          kind === "hedgerow" ? "rgba(40,70,30,0.9)" : "rgba(60,46,32,0.9)";
        g.lineWidth = Math.max(1, 0.5 / k);
        g.beginPath();
        h.o.pts.forEach((p: EditorPoint, i: number) => {
          const q = W(p[0], p[1]);
          if (i) g.lineTo(...q);
          else g.moveTo(...q);
        });
        g.stroke();
      }
      if (h.building?.footprint) {
        const b = h.building,
          footprint = b.footprint;
        if (footprint) {
          g.beginPath();
          footprint.forEach((p: EditorPoint, i: number) => {
            const q = W(p[0], p[1]);
            if (i) g.lineTo(...q);
            else g.moveTo(...q);
          });
          g.closePath();
          g.fillStyle = "#" + col(b.mapColor).getHexString();
          g.fill();
          g.lineWidth = Math.max(1, 0.35 / k);
          g.strokeStyle = "rgba(20,14,10,0.85)";
          g.stroke();
        }
      } else if (kind === "pond" && h.o) {
        g.fillStyle = "rgba(70,130,160,0.85)";
        g.beginPath();
        g.arc(...W(h.o.x, h.o.z), (h.o.P.radius! * 0.85) / k, 0, TAU);
        g.fill();
      } else if ((kind === "tree" || kind === "grove") && h.o) {
        g.fillStyle = "rgba(30,50,24,0.55)";
        const r = kind === "grove" ? h.o.P.radius! : 1.4 * h.o.s;
        g.beginPath();
        g.arc(...W(h.o.x, h.o.z), r! / k, 0, TAU);
        g.fill();
      } else if (["well", "stall", "tent", "campfire"].includes(kind)) {
        g.fillStyle = kind === "campfire" ? "#e08a3a" : "#8a7a68";
        g.beginPath();
        g.arc(...W(h.o.x, h.o.z), 1.2 / k, 0, TAU);
        g.fill();
      }
    }
  if (big) {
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
  g.restore();
}

edBind(); // F2 works from the moment the game is up
