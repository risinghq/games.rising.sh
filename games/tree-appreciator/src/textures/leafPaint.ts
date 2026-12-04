import { DEG, lerp } from "../util.js";
import { type Ctx, gray } from "./canvas.js";

/* Leaf drawing primitives. A leaf points toward -y with its base at (0, 0). */

type Profile = (t: number) => number;
export type ProfileName = keyof typeof PROFILES;
type Point = [number, number];

export const PROFILES = {
  ovate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.9),
  elliptic: (t) => Math.pow(Math.sin(Math.PI * t), 0.75),
  lance: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 1.15),
  obovate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.35)), 0.8),
  lobed: (t) => {
    const base = Math.pow(Math.sin(Math.PI * Math.pow(t, 1.25)), 0.75);
    const lob =
      t > 0.12 && t < 0.94
        ? 0.58 +
          0.42 * Math.pow(Math.abs(Math.sin(t * Math.PI * 4.6 + 0.3)), 0.55)
        : 1;
    return base * lob;
  },
  roundish: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.7),
} satisfies Record<string, Profile>;

export interface LeafOptions {
  petiole?: number;
  serrate?: number;
  veins?: boolean;
  /** Side veins per side. */
  nv?: number;
}

export function leafOutline(
  g: Ctx,
  length: number,
  width: number,
  profile: Profile,
  serrate = 0,
): void {
  const steps = 48,
    right: Point[] = [],
    left: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let w = profile(t);
    if (serrate) w *= 1 - serrate * (i % 2);
    right.push([w * width, -t * length]);
    left.push([-w * width, -t * length]);
  }
  g.beginPath();
  g.moveTo(0, 0);
  for (const p of right) g.lineTo(p[0], p[1]);
  for (let i = left.length - 1; i >= 0; i--) g.lineTo(left[i]![0], left[i]![1]);
  g.closePath();
}

export function paintLeaf(
  g: Ctx,
  length: number,
  width: number,
  profileName: ProfileName,
  light: number,
  opts: LeafOptions = {},
): void {
  const profile = PROFILES[profileName];
  const petiole = opts.petiole || 0;
  if (petiole) {
    g.strokeStyle = gray(light * 0.55);
    g.lineWidth = Math.max(1, width * 0.12);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -petiole);
    g.stroke();
    g.translate(0, -petiole);
  }
  leafOutline(g, length, width, profile, opts.serrate);
  const grd = g.createLinearGradient(0, 0, 0, -length);
  grd.addColorStop(0, gray(light * 0.8));
  grd.addColorStop(0.55, gray(light * 0.95));
  grd.addColorStop(1, gray(light * 1.0));
  g.fillStyle = grd;
  g.fill();
  g.lineWidth = Math.max(0.8, width * 0.05);
  g.strokeStyle = gray(light * 0.62, 0.55);
  g.stroke();
  g.strokeStyle = gray(light * 0.66, 0.9);
  g.lineWidth = Math.max(0.8, width * 0.07);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -length * 0.93);
  g.stroke();
  if (opts.veins === false) return;
  g.strokeStyle = gray(light * 0.74, 0.7);
  g.lineWidth = Math.max(0.5, width * 0.035);
  const veins = opts.nv || 5;
  for (let i = 1; i <= veins; i++) {
    const t = i / (veins + 1.2),
      y = -t * length,
      w = profile(t) * width * 0.85;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y - w * 0.8);
    g.moveTo(0, y);
    g.lineTo(-w, y - w * 0.8);
    g.stroke();
  }
}

/** Fan-shaped (ginkgo) blade on a short stalk. */
export function paintFan(g: Ctx, R: number, light: number): void {
  g.strokeStyle = gray(light * 0.5);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -R * 0.45);
  g.stroke();
  g.translate(0, -R * 0.42);
  const a0 = -58 * DEG,
    a1 = 58 * DEG,
    steps = 40;
  g.beginPath();
  g.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const a = lerp(a0, a1, i / steps);
    let rr = R * (0.95 + 0.05 * Math.sin(i * 1.7));
    const notch = Math.exp(-Math.pow(a / 0.07, 2)) * 0.3;
    rr *= 1 - notch;
    g.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr);
  }
  g.closePath();
  const grd = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
  grd.addColorStop(0, gray(light * 0.78));
  grd.addColorStop(1, gray(light));
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = gray(light * 0.7, 0.6);
  g.lineWidth = 1;
  g.stroke();
  g.strokeStyle = gray(light * 0.72, 0.5);
  g.lineWidth = 0.8;
  for (let i = 1; i < 12; i++) {
    const a = lerp(a0, a1, i / 12);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.sin(a) * R * 0.92, -Math.cos(a) * R * 0.92);
    g.stroke();
  }
}

/** Five-lobed (maple) blade on a stalk. */
export function paintPalmate(g: Ctx, R: number, light: number): void {
  const stalk = R * 0.55;
  g.strokeStyle = gray(light * 0.5);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -stalk);
  g.stroke();
  g.translate(0, -stalk);
  const lobes: Point[] = [
    [0, 1],
    [-52, 0.86],
    [52, 0.86],
    [-102, 0.55],
    [102, 0.55],
  ];
  const steps = 120;
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = lerp(-150, 150, i / steps) * DEG;
    let m = 0.26;
    for (const [la, ls] of lobes) {
      const d = (a - la * DEG) / 0.36;
      m = Math.max(m, ls * Math.max(0, 1 - d * d) ** 0.55);
    }
    m *= 1 - 0.06 * (i % 2);
    const rr = R * m;
    const x = Math.sin(a) * rr,
      y = -Math.cos(a) * rr;
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.closePath();
  const grd = g.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
  grd.addColorStop(0, gray(light * 0.8));
  grd.addColorStop(1, gray(light));
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = gray(light * 0.66, 0.6);
  g.lineWidth = 1;
  g.stroke();
  g.strokeStyle = gray(light * 0.68, 0.75);
  g.lineWidth = 1.2;
  for (const [la, ls] of lobes) {
    const a = la * DEG;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.sin(a) * R * ls * 0.9, -Math.cos(a) * R * ls * 0.9);
    g.stroke();
  }
}

/** Draw a tapering, bent twig and return its point at parameter t. */
export function drawTwig(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bend: number,
  w0: number,
  w1: number,
  light: number,
): (t: number) => Point {
  const pointAt = (t: number): Point => [
    lerp(x0, x1, t) + Math.sin(t * Math.PI) * bend,
    lerp(y0, y1, t),
  ];
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const a = pointAt(t0),
      b = pointAt((i + 1) / steps);
    g.strokeStyle = gray(light);
    g.lineCap = "round";
    g.lineWidth = lerp(w0, w1, t0);
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  return pointAt;
}
