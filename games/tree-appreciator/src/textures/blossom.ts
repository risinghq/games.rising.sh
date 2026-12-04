import { RNG, TAU, hashStr } from "../util.js";
import { type Ctx, cached, makeCanvas, toTex } from "./canvas.js";
import { PROFILES, leafOutline } from "./leafPaint.js";

/* Coloured blossom clusters, drawn in colour rather than grey. */

const SIZE = 256;

function paintTwigs(g: Ctx, r: RNG, color: string): void {
  const S = SIZE;
  const twig = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    g.strokeStyle = color;
    g.lineCap = "round";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2 + r.range(-12, 12), (y0 + y1) / 2, x1, y1);
    g.stroke();
  };
  twig(S * 0.5, S, S * 0.5, S * 0.2, 5);
  twig(S * 0.5, S * 0.62, S * 0.2, S * 0.3, 3);
  twig(S * 0.5, S * 0.5, S * 0.82, S * 0.26, 3);
}

function paintJacaranda(g: Ctx, r: RNG): void {
  const S = SIZE;
  for (let i = 0; i < 46; i++) {
    const cx = S * r.range(0.18, 0.82),
      cy = S * r.range(0.12, 0.66);
    const a = r.range(-0.6, 0.6);
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    const grd = g.createLinearGradient(0, 10, 0, -14);
    grd.addColorStop(0, "#6c4fb8");
    grd.addColorStop(1, "#b8a2ee");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(-4, 10);
    g.quadraticCurveTo(-9, -6, -7, -13);
    g.quadraticCurveTo(0, -17, 7, -13);
    g.quadraticCurveTo(9, -6, 4, 10);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(70,40,120,.35)";
    g.beginPath();
    g.ellipse(0, -11, 4, 2.2, 0, 0, TAU);
    g.fill();
    g.restore();
  }
}

interface FiveFlowerStyle {
  petalStops: [number, string][];
  centre: string;
  stray: string;
  count: number;
  scale: number;
}

const APPLE_FLOWER: FiveFlowerStyle = {
  petalStops: [
    [0, "#f6e7ea"],
    [0.7, "#fffafa"],
    [1, "#f2b6c3"],
  ],
  centre: "#e7c449",
  stray: "#e9a3b2",
  count: 7,
  scale: 1.15,
};

const CHERRY_FLOWER: FiveFlowerStyle = {
  petalStops: [
    [0, "#e98aa5"],
    [0.45, "#f7c3d2"],
    [1, "#fff1f5"],
  ],
  centre: "#c24d6e",
  stray: "#e47d9b",
  count: 11,
  scale: 1,
};

function paintYoungLeaves(g: Ctx): void {
  const S = SIZE;
  for (const [x, y, a] of [
    [0.36, 0.6, -0.9],
    [0.66, 0.56, 0.8],
  ] as const) {
    g.save();
    g.translate(S * x, S * y);
    g.rotate(a);
    g.fillStyle = "#7fae4a";
    leafOutline(g, 60, 17, PROFILES.ovate);
    g.fill();
    g.restore();
  }
}

function paintPetal(g: Ctx, R: number, stops: [number, string][]): void {
  const grd = g.createLinearGradient(0, 0, 0, -R);
  for (const [at, color] of stops) grd.addColorStop(at, color);
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(R * 0.55, -R * 0.25, R * 0.5, -R * 0.95, R * 0.12, -R);
  g.lineTo(0, -R * 0.88);
  g.lineTo(-R * 0.12, -R);
  g.bezierCurveTo(-R * 0.5, -R * 0.95, -R * 0.55, -R * 0.25, 0, 0);
  g.fill();
}

function paintFiveFlower(g: Ctx, r: RNG, style: FiveFlowerStyle): void {
  const S = SIZE;
  for (let i = 0; i < style.count; i++) {
    const cx = S * r.range(0.16, 0.84),
      cy = S * r.range(0.1, 0.62),
      R = r.range(17, 24) * style.scale;
    const rot = r.range(0, TAU);
    for (let p = 0; p < 5; p++) {
      g.save();
      g.translate(cx, cy);
      g.rotate(rot + (p * TAU) / 5);
      paintPetal(g, R, style.petalStops);
      g.restore();
    }
    g.fillStyle = style.centre;
    g.beginPath();
    g.arc(cx, cy, R * 0.2, 0, TAU);
    g.fill();
    g.fillStyle = "#f5d66a";
    for (let s = 0; s < 8; s++) {
      const a = (s * TAU) / 8;
      g.beginPath();
      g.arc(
        cx + Math.cos(a) * R * 0.3,
        cy + Math.sin(a) * R * 0.3,
        1.6,
        0,
        TAU,
      );
      g.fill();
    }
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = style.stray;
    g.beginPath();
    g.ellipse(
      S * r.range(0.15, 0.85),
      S * r.range(0.15, 0.7),
      5,
      7,
      r.range(0, 3),
      0,
      TAU,
    );
    g.fill();
  }
}

export function texBlossom(kind: string) {
  return cached("bloom:" + kind, () => {
    const { canvas, g } = makeCanvas(SIZE, SIZE),
      r = new RNG(hashStr(kind));
    paintTwigs(g, r, kind === "jacaranda" ? "#4d4038" : "#4a3430");
    if (kind === "jacaranda") paintJacaranda(g, r);
    else {
      if (kind === "apple") paintYoungLeaves(g);
      paintFiveFlower(g, r, kind === "apple" ? APPLE_FLOWER : CHERRY_FLOWER);
    }
    return toTex(canvas);
  });
}
