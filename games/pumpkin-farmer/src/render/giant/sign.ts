import * as THREE from "three";
import { PI, M, C, part, liveTex, CYL } from "../kit.js";
import { estText } from "../../sim/giant.js";
import { T } from "../../sim/tuning.js";
import { SIGN_X, SIGN_Z } from "./constants.js";
import type { GiantContext, GiantFrame } from "./types.js";

const PAINT_SECONDS = T.firsts.signPaintS;
/** The name is painted across the first 85% of the paint; the "est." fades in over the rest. */
const NAME_PAINT_SHARE = 0.85;
/** The paint progress is rounded to this many steps, so the canvas redraws at most that often. */
const PAINT_STEPS = 48;

type SignDrawArgs = [name: string, estimate: string, progress?: number];

function drawSign(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  ...[name, estimate, progress = 1]: SignDrawArgs
) {
  g.fillStyle = "#3f4c43";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#b9a98c";
  g.lineWidth = 10;
  g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = "#f3efe4";
  g.textAlign = "center";
  let px = 46;
  g.font = `700 ${px}px Georgia, serif`;
  while (g.measureText(name).width > w - 34 && px > 16)
    g.font = `700 ${--px}px Georgia, serif`;
  const baseline = 58 + px * 0.3;
  if (progress >= 1) g.fillText(name, w / 2, baseline);
  else {
    // The brush moves left to right and the name appears behind it.
    const textWidth = g.measureText(name).width;
    const left = (w - textWidth) / 2;
    const edge = left + textWidth * Math.min(1, progress / NAME_PAINT_SHARE);
    g.save();
    g.beginPath();
    g.rect(0, 0, edge, h);
    g.clip();
    g.fillText(name, w / 2, baseline);
    g.restore();
    if (progress < NAME_PAINT_SHARE) {
      g.fillStyle = "#e9b27a";
      g.beginPath();
      g.arc(edge, 50 + Math.sin(progress * 40) * 9, 6, 0, PI * 2);
      g.fill();
    }
  }
  if (progress < NAME_PAINT_SHARE) return;
  px = 26;
  g.font = `italic ${px}px Georgia, serif`;
  while (g.measureText(estimate).width > w - 30 && px > 14)
    g.font = `italic ${--px}px Georgia, serif`;
  g.globalAlpha = Math.min(
    1,
    (progress - NAME_PAINT_SHARE) / (1 - NAME_PAINT_SHARE),
  );
  g.fillStyle = "#e9b27a";
  g.fillText(estimate, w / 2, 124);
  g.globalAlpha = 1;
}

/** The sign post with a live canvas: her name over "est. 1,2?? lb", the motif of the hidden weight. */
export function createSign({ root, groundY }: GiantContext) {
  const texture = liveTex(256, 160, drawSign);
  part(
    CYL,
    C(0x9b8774),
    [SIGN_X, groundY + 0.55, SIGN_Z],
    [0.05, 1.1, 0.05],
    [0, 0, 0],
    root,
  );
  part(
    new THREE.PlaneGeometry(1.15, 0.72),
    M(0xffffff, { map: texture.tex, flatShading: false }),
    [SIGN_X, groundY + 1.15, SIGN_Z + 0.05],
    [1, 1, 1],
    [0, -PI / 4, 0],
    root,
  );
  let paintProgress = 1;

  return {
    texture,
    /** Her new name is painted on after the cull. */
    startPainting() {
      paintProgress = 0;
    },
    sync({ plant, fruiting, deltaTime }: GiantFrame) {
      const blowout = plant.split === "blowout";
      const name = blowout
        ? "THE ONE THAT GOT AWAY"
        : (
            plant.name || (fruiting ? "Unnamed" : "Grandpa's corner")
          ).toUpperCase();
      const estimate = blowout
        ? plant.name || ""
        : fruiting
          ? estText(plant.est)
          : plant.seed?.short || "growing...";
      paintProgress = Math.min(1, paintProgress + deltaTime / PAINT_SECONDS);
      texture.paint(
        name,
        estimate,
        Math.round(paintProgress * PAINT_STEPS) / PAINT_STEPS,
      );
    },
  };
}
