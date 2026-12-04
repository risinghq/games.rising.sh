import { RNG, TAU, hashStr, makeNoise2 } from "../util.js";
import {
  type Ctx,
  cached,
  gray,
  makeCanvas,
  paintGrayField,
  toTex,
} from "./canvas.js";

/* Bark, 256x512, tiling both ways. */

const W = 256;
const H = 512;

interface Pen {
  g: Ctx;
  r: RNG;
  /** Run `draw` at the nine wrapped offsets so marks tile across the edges. */
  wrapped(draw: () => void): void;
  speckle(count: number, l0: number, l1: number, s0: number, s1: number): void;
}

function makePen(g: Ctx, r: RNG): Pen {
  return {
    g,
    r,
    wrapped(draw) {
      for (const dx of [-W, 0, W])
        for (const dy of [-H, 0, H]) {
          g.save();
          g.translate(dx, dy);
          draw();
          g.restore();
        }
    },
    speckle(count, l0, l1, s0, s1) {
      for (let i = 0; i < count; i++) {
        g.fillStyle = gray(r.range(l0, l1), r.range(0.2, 0.6));
        g.fillRect(
          r.range(0, W),
          r.range(0, H),
          r.range(s0, s1),
          r.range(s0, s1),
        );
      }
    },
  };
}

function fill(g: Ctx, light: number): void {
  g.fillStyle = gray(light);
  g.fillRect(0, 0, W, H);
}

/** Long wavy grooves running down the trunk. */
function paintGrooves(pen: Pen, kind: "furrowed" | "fibrous"): void {
  const { g, r } = pen;
  const furrowed = kind === "furrowed";
  fill(g, furrowed ? 0.56 : 0.6);
  const lines = furrowed ? 24 : 46;
  for (let i = 0; i < lines; i++) {
    const x0 = r.range(0, W),
      amp = r.range(4, furrowed ? 14 : 6),
      k1 = r.int(1, 3),
      k2 = r.int(3, 6),
      ph = r.range(0, TAU),
      ph2 = r.range(0, TAU);
    const w = furrowed ? r.range(3, 8) : r.range(1.5, 4),
      dark = r.range(0.14, 0.3);
    const xAt = (y: number) =>
      x0 +
      amp * Math.sin((TAU * k1 * y) / H + ph) +
      amp * 0.4 * Math.sin((TAU * k2 * y) / H + ph2);
    pen.wrapped(() => {
      g.strokeStyle = gray(dark);
      g.lineWidth = w;
      g.lineCap = "round";
      g.beginPath();
      for (let y = 0; y <= H; y += 8) {
        if (furrowed && Math.sin((TAU * 3 * y) / H + ph * 3 + i) > 0.86) {
          g.stroke();
          g.beginPath();
          continue;
        }
        y === 0 ? g.moveTo(xAt(y), y) : g.lineTo(xAt(y), y);
      }
      g.stroke();
      g.strokeStyle = gray(dark + 0.42, 0.55);
      g.lineWidth = w * 0.4;
      g.beginPath();
      for (let y = 0; y <= H; y += 8) {
        const x = xAt(y) + w * 1.1;
        y === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    });
  }
  if (furrowed)
    for (let i = 0; i < 60; i++) {
      const x = r.range(0, W),
        y = r.range(0, H);
      pen.wrapped(() => {
        g.strokeStyle = gray(0.25, 0.6);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + r.range(6, 18), y + r.range(-2, 2));
        g.stroke();
      });
    }
  pen.speckle(900, 0.3, 0.8, 1, 3);
}

/** Pale paper bark with dark lenticels and a few knot scars. */
function paintBirch(pen: Pen): void {
  const { g, r } = pen;
  fill(g, 0.93);
  for (let i = 0; i < 70; i++) {
    const x = r.range(0, W);
    pen.wrapped(() => {
      g.fillStyle = gray(r.range(0.8, 0.9), 0.5);
      g.fillRect(x, 0, r.range(1, 4), H);
    });
  }
  for (let i = 0; i < 190; i++) {
    const x = r.range(0, W),
      y = r.range(0, H),
      w = r.range(6, 38),
      h = r.range(1.2, 3.2);
    pen.wrapped(() => {
      g.fillStyle = gray(r.range(0.18, 0.42), 0.85);
      g.beginPath();
      g.ellipse(x, y, w / 2, h / 2, 0, 0, TAU);
      g.fill();
    });
  }
  for (let i = 0; i < 9; i++) {
    const x = r.range(0, W),
      y = r.range(0, H),
      s = r.range(10, 26);
    pen.wrapped(() => {
      g.fillStyle = gray(0.1, 0.92);
      g.beginPath();
      g.moveTo(x - s * 1.6, y - s * 0.5);
      g.quadraticCurveTo(x, y + s * 0.2, x + s * 1.6, y - s * 0.5);
      g.quadraticCurveTo(x, y + s * 1.1, x - s * 1.6, y - s * 0.5);
      g.fill();
    });
  }
  pen.speckle(500, 0.6, 0.95, 1, 2);
}

/** Dark bark broken into pale scaly plates. */
function paintPlates(pen: Pen): void {
  const { g, r } = pen;
  fill(g, 0.2);
  for (let i = 0; i < 70; i++) {
    const x = r.range(0, W),
      y = r.range(0, H),
      w = r.range(24, 60),
      h = r.range(40, 110),
      l = r.range(0.46, 0.7);
    pen.wrapped(() => {
      g.fillStyle = gray(l);
      g.beginPath();
      const corners = 7;
      for (let k = 0; k < corners; k++) {
        const a = (k / corners) * TAU;
        const rx = (w / 2) * r.range(0.8, 1.05),
          ry = (h / 2) * r.range(0.8, 1.05);
        const px = x + Math.cos(a) * rx,
          py = y + Math.sin(a) * ry;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = gray(l + 0.15, 0.5);
      g.lineWidth = 2;
      g.stroke();
    });
  }
  pen.speckle(700, 0.3, 0.8, 1, 3);
}

/** Cherry, apple, maple, ginkgo and baobab: noise with light marks. */
function paintSmooth(pen: Pen, kind: string): void {
  const { g, r } = pen;
  const baobab = kind === "baobab";
  const base = baobab ? 0.66 : 0.55;
  const noise = makeNoise2(hashStr(kind));
  paintGrayField(g, W, H, (x, y) => {
    const n = noise(x / 22, y / 60) * 0.6 + noise(x / 7, y / 9) * 0.4;
    return base + (n - 0.5) * 0.22;
  });
  if (baobab) {
    for (let i = 0; i < 40; i++) {
      const y = r.range(0, H),
        ph = r.range(0, TAU);
      pen.wrapped(() => {
        g.strokeStyle = gray(0.45, 0.45);
        g.lineWidth = r.range(1, 2.5);
        g.beginPath();
        for (let x = -10; x <= W + 10; x += 8) {
          const yy = y + 4 * Math.sin((x / W) * TAU * 2 + ph);
          x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
        }
        g.stroke();
      });
    }
  } else {
    for (let i = 0; i < 150; i++) {
      const x = r.range(0, W),
        y = r.range(0, H),
        w = r.range(5, 20);
      pen.wrapped(() => {
        g.fillStyle = gray(r.chance(0.5) ? 0.78 : 0.3, 0.7);
        g.fillRect(x, y, w, r.range(1.2, 2.4));
      });
    }
  }
  pen.speckle(400, 0.35, 0.8, 1, 2);
}

export function texBark(kind: string) {
  return cached("bark:" + kind, () => {
    const { canvas, g } = makeCanvas(W, H);
    const pen = makePen(g, new RNG(hashStr(kind) + 3));
    if (kind === "furrowed" || kind === "fibrous") paintGrooves(pen, kind);
    else if (kind === "birch") paintBirch(pen);
    else if (kind === "plates") paintPlates(pen);
    else paintSmooth(pen, kind);
    return toTex(canvas, { repeat: true });
  });
}
