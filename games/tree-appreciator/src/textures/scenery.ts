import { RNG, TAU, makeNoise2 } from "../util.js";
import {
  type Ctx,
  cached,
  gray,
  makeCanvas,
  paintGrayField,
  toTex,
} from "./canvas.js";
import { paintLeaf } from "./leafPaint.js";

/* Ground, grass and the small sprites for particles and decor. All are grey
   or white so material colour tints them. */

export function texGround() {
  return cached("ground", () => {
    const S = 512,
      { canvas, g } = makeCanvas(S, S),
      n = makeNoise2(5),
      r = new RNG(77);
    const field = (x: number, y: number) =>
      n(x / 40, y / 40) * 0.55 +
      n(x / 12, y / 12) * 0.3 +
      n(x / 4, y / 4) * 0.15;
    // Blend the field with its shifted copies so the tile has no seam.
    paintGrayField(g, S, S, (x, y) => {
      const u = x / S,
        v = y / S;
      const val =
        field(x, y) * (1 - u) * (1 - v) +
        field(x - S, y) * u * (1 - v) +
        field(x, y - S) * (1 - u) * v +
        field(x - S, y - S) * u * v;
      return 0.78 + (val - 0.5) * 0.26;
    });
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = gray(r.range(0.55, 1), 0.35);
      g.fillRect(r.range(0, S), r.range(0, S), 2, 2);
    }
    return toTex(canvas, { repeat: true });
  });
}

export function texGrass() {
  return cached("grass", () => {
    const S = 128,
      { canvas, g } = makeCanvas(S, S),
      r = new RNG(31);
    for (let i = 0; i < 30; i++) {
      const x0 = r.range(S * 0.2, S * 0.8),
        h = r.range(S * 0.45, S * 0.98),
        lean = r.range(-S * 0.25, S * 0.25),
        w = r.range(2.5, 5);
      const grd = g.createLinearGradient(0, S, 0, S - h);
      grd.addColorStop(0, gray(0.72));
      grd.addColorStop(1, gray(r.range(0.92, 1)));
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(x0 - w, S);
      g.quadraticCurveTo(
        x0 + lean * 0.3 - w * 0.5,
        S - h * 0.6,
        x0 + lean,
        S - h,
      );
      g.quadraticCurveTo(x0 + lean * 0.3 + w * 0.5, S - h * 0.6, x0 + w, S);
      g.fill();
    }
    return toTex(canvas);
  });
}

const SPRITE = 64;

function glow(g: Ctx, shoulder: number, shoulderAlpha: number): void {
  const S = SPRITE;
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(shoulder, `rgba(255,255,255,${shoulderAlpha})`);
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
}

export function texSoftDot() {
  return cached("dot", () => {
    const { canvas, g } = makeCanvas(SPRITE, SPRITE);
    glow(g, 0.25, 0.8);
    return toTex(canvas);
  });
}

export function texPetal() {
  return cached("petal", () => {
    const S = SPRITE,
      { canvas, g } = makeCanvas(S, S);
    g.translate(S / 2, S * 0.85);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(
      S * 0.34,
      -S * 0.15,
      S * 0.3,
      -S * 0.62,
      S * 0.06,
      -S * 0.7,
    );
    g.lineTo(0, -S * 0.62);
    g.lineTo(-S * 0.06, -S * 0.7);
    g.bezierCurveTo(-S * 0.3, -S * 0.62, -S * 0.34, -S * 0.15, 0, 0);
    g.fill();
    return toTex(canvas);
  });
}

export function texLeafSprite() {
  return cached("leafSprite", () => {
    const S = SPRITE,
      { canvas, g } = makeCanvas(S, S);
    g.translate(S / 2, S * 0.92);
    paintLeaf(g, S * 0.82, S * 0.3, "ovate", 1, { nv: 3, petiole: 3 });
    return toTex(canvas);
  });
}

/** A soft glow with a four-point star. */
export function texSparkle() {
  return cached("sparkle", () => {
    const S = SPRITE,
      { canvas, g } = makeCanvas(S, S);
    glow(g, 0.2, 0.5);
    g.fillStyle = "rgba(255,255,255,.9)";
    g.beginPath();
    g.moveTo(S / 2, 2);
    g.lineTo(S / 2 + 3, S / 2);
    g.lineTo(S / 2, S - 2);
    g.lineTo(S / 2 - 3, S / 2);
    g.fill();
    g.beginPath();
    g.moveTo(2, S / 2);
    g.lineTo(S / 2, S / 2 + 3);
    g.lineTo(S - 2, S / 2);
    g.lineTo(S / 2, S / 2 - 3);
    g.fill();
    return toTex(canvas);
  });
}

export function texWeb() {
  return cached("web", () => {
    const S = 256,
      { canvas, g } = makeCanvas(S, S),
      r = new RNG(12);
    const cx = S / 2,
      cy = S / 2,
      spokes = 15,
      angles: number[] = [];
    for (let i = 0; i < spokes; i++)
      angles.push((i / spokes) * TAU + r.range(-0.08, 0.08));
    g.strokeStyle = "rgba(255,255,255,.95)";
    g.lineWidth = 1.6;
    for (const a of angles) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * S * 0.49, cy + Math.sin(a) * S * 0.49);
      g.stroke();
    }
    g.lineWidth = 1.2;
    let radius = 10;
    g.beginPath();
    for (let turn = 0; radius < S * 0.46; turn++) {
      for (let i = 0; i < spokes; i++) {
        const a = angles[i]!;
        radius += 0.55;
        const x = cx + Math.cos(a) * radius,
          y = cy + Math.sin(a) * radius;
        turn === 0 && i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
    }
    g.stroke();
    for (let i = 0; i < 40; i++) {
      g.fillStyle = "rgba(255,255,255,.9)";
      g.beginPath();
      g.arc(r.range(20, S - 20), r.range(20, S - 20), r.range(0.8, 2), 0, TAU);
      g.fill();
    }
    return toTex(canvas);
  });
}

export function texLichen() {
  return cached("lichen", () => {
    const S = 128,
      { canvas, g } = makeCanvas(S, S),
      r = new RNG(44);
    for (let i = 0; i < 9; i++) {
      const x = r.range(26, S - 26),
        y = r.range(26, S - 26),
        R = r.range(10, 24);
      for (let ring = 3; ring >= 0; ring--) {
        g.fillStyle = gray(0.62 + ring * 0.1);
        g.beginPath();
        for (let k = 0; k <= 30; k++) {
          const a = (k / 30) * TAU;
          const rr =
            R * (0.55 + ring * 0.15) * (0.85 + 0.15 * Math.sin(a * 7 + i));
          const px = x + Math.cos(a) * rr,
            py = y + Math.sin(a) * rr;
          k ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.fill();
      }
    }
    return toTex(canvas);
  });
}
