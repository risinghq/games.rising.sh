import * as THREE from "three";
import { DEG, RNG, TAU, clamp, hashStr, lerp, makeNoise2 } from "./util.js";

/* ============================================================
   Procedural canvas textures: leaves, blossoms, bark, grass,
   particles. Leaf textures are drawn in greys so per-instance
   colour can tint them; blossoms are drawn in colour.
   ============================================================ */
const TEX = {};
const gray = (l, a = 1) => {
  const v = Math.round(clamp(l, 0, 1) * 255);
  return a === 1 ? `rgb(${v},${v},${v})` : `rgba(${v},${v},${v},${a})`;
};

export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
export function toTex(c, opts = {}) {
  const t = new THREE.CanvasTexture(c);
  t.encoding = opts.linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
  t.anisotropy = opts.aniso || 4;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  return t;
}

/* ---- leaf outline helpers (leaf points toward -y, base at 0,0) ---- */
function leafOutline(g, L, W, profile, opts = {}) {
  const N = 48,
    R = [],
    Lf = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    let w = profile(t);
    if (opts.serrate) w *= 1 - opts.serrate * (i % 2);
    R.push([w * W, -t * L]);
    Lf.push([-w * W, -t * L]);
  }
  g.beginPath();
  g.moveTo(0, 0);
  for (const p of R) g.lineTo(p[0], p[1]);
  for (let i = Lf.length - 1; i >= 0; i--) g.lineTo(Lf[i][0], Lf[i][1]);
  g.closePath();
}
const PROFILES = {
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
};

function paintLeaf(g, L, W, profileName, light, opts = {}) {
  const prof = PROFILES[profileName] || PROFILES.ovate;
  // petiole
  const pet = opts.petiole || 0;
  if (pet) {
    g.strokeStyle = gray(light * 0.55);
    g.lineWidth = Math.max(1, W * 0.12);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -pet);
    g.stroke();
    g.translate(0, -pet);
  }
  leafOutline(g, L, W, prof, opts);
  const grd = g.createLinearGradient(0, 0, 0, -L);
  grd.addColorStop(0, gray(light * 0.8));
  grd.addColorStop(0.55, gray(light * 0.95));
  grd.addColorStop(1, gray(light * 1.0));
  g.fillStyle = grd;
  g.fill();
  g.lineWidth = Math.max(0.8, W * 0.05);
  g.strokeStyle = gray(light * 0.62, 0.55);
  g.stroke();
  // midrib
  g.strokeStyle = gray(light * 0.66, 0.9);
  g.lineWidth = Math.max(0.8, W * 0.07);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -L * 0.93);
  g.stroke();
  // side veins
  if (opts.veins !== false) {
    g.strokeStyle = gray(light * 0.74, 0.7);
    g.lineWidth = Math.max(0.5, W * 0.035);
    const nv = opts.nv || 5;
    for (let i = 1; i <= nv; i++) {
      const t = i / (nv + 1.2),
        y = -t * L,
        w = prof(t) * W * 0.85;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y - w * 0.8);
      g.moveTo(0, y);
      g.lineTo(-w, y - w * 0.8);
      g.stroke();
    }
  }
}

function drawTwig(g, x0, y0, x1, y1, bend, w0, w1, light) {
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps,
      t1 = (i + 1) / steps;
    const P = (t) => [
      lerp(x0, x1, t) + Math.sin(t * Math.PI) * bend,
      lerp(y0, y1, t),
    ];
    const a = P(t0),
      b = P(t1);
    g.strokeStyle = gray(light);
    g.lineCap = "round";
    g.lineWidth = lerp(w0, w1, t0);
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  return (t) => [
    lerp(x0, x1, t) + Math.sin(t * Math.PI) * bend,
    lerp(y0, y1, t),
  ];
}

/* ---- cluster textures (256x256, anchor at bottom centre) ---- */
export function texLeafCluster(kind, seed = 7) {
  const key = "leaf:" + kind;
  if (TEX[key]) return TEX[key];
  const S = 256,
    c = makeCanvas(S, S),
    g = c.getContext("2d"),
    r = new RNG(seed + hashStr(kind));
  g.lineJoin = "round";
  if (kind === "needle") {
    const tw = drawTwig(
      g,
      S * 0.5,
      S,
      S * 0.52,
      S * 0.04,
      S * 0.03,
      S * 0.03,
      S * 0.012,
      0.36,
    );
    for (let i = 0; i < 170; i++) {
      const t = 0.06 + 0.94 * (i / 170) + r.range(-0.01, 0.01);
      const [x, y] = tw(t),
        side = i % 2 ? 1 : -1;
      const ang = side * r.range(48, 72) * DEG - 0.15 * side;
      const len = S * r.range(0.17, 0.25) * (1 - t * 0.45);
      const ex = x + Math.sin(ang) * len,
        ey = y - Math.cos(ang) * len;
      const mx = (x + ex) / 2,
        my = (y + ey) / 2;
      const l = r.range(0.62, 1.0);
      g.lineCap = "round";
      g.strokeStyle = gray(l * 0.7);
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(mx, my);
      g.stroke();
      g.strokeStyle = gray(l);
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(mx, my);
      g.lineTo(ex, ey);
      g.stroke();
    }
  } else if (kind === "pad") {
    // cloud-pruned pad of scale foliage
    const blobs = [];
    for (let i = 0; i < 7; i++)
      blobs.push([
        S * r.range(0.22, 0.78),
        S * r.range(0.38, 0.62),
        S * r.range(0.13, 0.22),
      ]);
    const inside = (x, y) =>
      blobs.some(
        (b) => (x - b[0]) ** 2 + ((y - b[1]) * 1.25) ** 2 < b[2] * b[2],
      );
    for (let i = 0; i < 2600; i++) {
      const x = r.range(0, S),
        y = r.range(S * 0.15, S * 0.85);
      if (!inside(x, y)) continue;
      const top = 1 - (y - S * 0.2) / (S * 0.7);
      const l = clamp(0.55 + 0.45 * top + r.range(-0.12, 0.12), 0.35, 1);
      g.fillStyle = gray(l);
      g.beginPath();
      g.ellipse(
        x,
        y,
        r.range(3, 6.5),
        r.range(2.5, 5),
        r.range(0, TAU),
        0,
        TAU,
      );
      g.fill();
    }
    drawTwig(
      g,
      S * 0.5,
      S,
      S * 0.5,
      S * 0.6,
      S * 0.02,
      S * 0.03,
      S * 0.016,
      0.3,
    );
  } else if (kind === "compound") {
    const tw = drawTwig(
      g,
      S * 0.5,
      S,
      S * 0.5,
      S * 0.08,
      S * 0.04,
      S * 0.02,
      S * 0.008,
      0.35,
    );
    const pinnae = 6;
    for (let p = 0; p < pinnae; p++) {
      const t = 0.25 + (0.75 * p) / (pinnae - 1);
      const [x, y] = tw(t);
      for (const side of [-1, 1]) {
        const ang = side * (r.range(55, 75) * DEG) * (1 - t * 0.35);
        const len = S * r.range(0.24, 0.3) * (1 - t * 0.4);
        g.strokeStyle = gray(0.45);
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
        g.stroke();
        for (let k = 1; k <= 11; k++) {
          const u = k / 12,
            px = x + Math.sin(ang) * len * u,
            py = y - Math.cos(ang) * len * u;
          for (const s2 of [-1, 1]) {
            const a2 = ang + s2 * 1.2;
            g.save();
            g.translate(px, py);
            g.rotate(a2);
            g.fillStyle = gray(r.range(0.72, 1));
            g.beginPath();
            g.ellipse(0, -5, 2.3, 5.5, 0, 0, TAU);
            g.fill();
            g.restore();
          }
        }
      }
    }
  } else if (kind === "strand") {
    // tall card handled by texStrand()
    return texStrand();
  } else if (kind === "fan") {
    drawTwig(g, S * 0.5, S, S * 0.5, S * 0.55, 0, S * 0.025, S * 0.015, 0.35);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = lerp(-0.85, 0.85, i / (n - 1)) + r.range(-0.12, 0.12);
      g.save();
      g.translate(S * 0.5, S * 0.62);
      g.rotate(a);
      paintFan(g, S * r.range(0.25, 0.31), r.range(0.82, 1), r);
      g.restore();
    }
  } else if (kind === "palmate") {
    drawTwig(
      g,
      S * 0.5,
      S,
      S * 0.5,
      S * 0.58,
      S * 0.01,
      S * 0.025,
      S * 0.014,
      0.33,
    );
    const n = 4;
    for (let i = 0; i < n; i++) {
      const a = lerp(-0.95, 0.95, i / (n - 1)) + r.range(-0.15, 0.15);
      g.save();
      g.translate(S * 0.5, S * 0.6);
      g.rotate(a);
      paintPalmate(g, S * r.range(0.2, 0.25), r.range(0.82, 1), r);
      g.restore();
    }
  } else {
    // twig with alternating leaves: lobed / ovate / round / elliptic
    const cfg =
      {
        lobed: {
          n: 7,
          L: [0.34, 0.42],
          W: [0.12, 0.15],
          prof: "lobed",
          ang: [30, 55],
          pet: 0.02,
        },
        ovate: {
          n: 7,
          L: [0.32, 0.4],
          W: [0.11, 0.135],
          prof: "ovate",
          ang: [35, 60],
          pet: 0.03,
        },
        round: {
          n: 11,
          L: [0.17, 0.22],
          W: [0.075, 0.095],
          prof: "roundish",
          ang: [40, 75],
          pet: 0.035,
          serrate: 0.07,
        },
        elliptic: {
          n: 8,
          L: [0.3, 0.38],
          W: [0.085, 0.105],
          prof: "elliptic",
          ang: [30, 55],
          pet: 0.02,
        },
        lance: {
          n: 9,
          L: [0.32, 0.38],
          W: [0.045, 0.055],
          prof: "lance",
          ang: [20, 40],
          pet: 0.01,
        },
      }[kind] || null;
    const C = cfg || {
      n: 7,
      L: [0.32, 0.4],
      W: [0.11, 0.13],
      prof: "ovate",
      ang: [35, 60],
      pet: 0.03,
    };
    const bend = S * r.range(-0.06, 0.06);
    const tw = drawTwig(
      g,
      S * 0.5,
      S,
      S * 0.5 + bend * 0.5,
      S * 0.16,
      bend,
      S * 0.022,
      S * 0.01,
      0.34,
    );
    if (kind === "round") {
      // two drooping side twiglets for birch
      drawTwig(
        g,
        ...tw(0.35),
        S * 0.18,
        S * 0.4,
        -S * 0.03,
        S * 0.012,
        S * 0.006,
        0.34,
      );
      drawTwig(
        g,
        ...tw(0.55),
        S * 0.82,
        S * 0.36,
        S * 0.03,
        S * 0.012,
        S * 0.006,
        0.34,
      );
    }
    for (let k = 0; k < C.n; k++) {
      const t = 0.18 + 0.82 * (k / (C.n - 1));
      let [x, y] = tw(t);
      const side = k % 2 ? 1 : -1;
      let ang = side * r.range(C.ang[0], C.ang[1]) * DEG;
      if (k === C.n - 1) ang = r.range(-0.1, 0.1);
      if (kind === "round" && k % 3 === 0) {
        const q = tw(clamp(t - 0.1, 0, 1));
        x = q[0] + side * S * 0.14;
        y = q[1] + S * 0.04;
      }
      const L =
          S * r.range(C.L[0], C.L[1]) * (0.82 + 0.18 * Math.sin(Math.PI * t)),
        W = S * r.range(C.W[0], C.W[1]);
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      paintLeaf(g, L, W, C.prof, r.range(0.82, 1), {
        petiole: S * C.pet,
        serrate: C.serrate,
        nv: C.prof === "lance" ? 0 : 5,
        veins: C.prof !== "lance",
      });
      g.restore();
    }
  }
  return (TEX[key] = toTex(c));
}

function paintFan(g, R, light, r) {
  g.strokeStyle = gray(light * 0.5);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -R * 0.45);
  g.stroke();
  g.translate(0, -R * 0.42);
  const a0 = -58 * DEG,
    a1 = 58 * DEG,
    N = 40;
  g.beginPath();
  g.moveTo(0, 0);
  for (let i = 0; i <= N; i++) {
    const a = lerp(a0, a1, i / N);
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

function paintPalmate(g, R, light, r) {
  const pet = R * 0.55;
  g.strokeStyle = gray(light * 0.5);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -pet);
  g.stroke();
  g.translate(0, -pet);
  const lobes = [
    [0, 1],
    [-52, 0.86],
    [52, 0.86],
    [-102, 0.55],
    [102, 0.55],
  ];
  const N = 120;
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = lerp(-150, 150, i / N) * DEG;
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

export function texStrand() {
  const key = "strand";
  if (TEX[key]) return TEX[key];
  const W = 128,
    H = 512,
    c = makeCanvas(W, H),
    g = c.getContext("2d"),
    r = new RNG(99);
  const tw = drawTwig(g, W * 0.5, H, W * 0.52, 6, W * 0.06, 3, 1.2, 0.36);
  for (let k = 0; k < 26; k++) {
    const t = 0.04 + (0.96 * k) / 25;
    const [x, y] = tw(t),
      side = k % 2 ? 1 : -1;
    g.save();
    g.translate(x, y);
    g.rotate(side * r.range(18, 34) * DEG);
    paintLeaf(
      g,
      r.range(54, 70) * (1 - t * 0.25),
      r.range(5.5, 7.5),
      "lance",
      r.range(0.8, 1),
      { veins: false },
    );
    g.restore();
  }
  return (TEX[key] = toTex(c));
}

/* ---- coloured blossom clusters ---- */
export function texBlossom(kind) {
  const key = "bloom:" + kind;
  if (TEX[key]) return TEX[key];
  const S = 256,
    c = makeCanvas(S, S),
    g = c.getContext("2d"),
    r = new RNG(hashStr(kind));
  const bark = kind === "jacaranda" ? "#4d4038" : "#4a3430";
  const twig = (x0, y0, x1, y1, w) => {
    g.strokeStyle = bark;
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
  if (kind === "jacaranda") {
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
  } else {
    const isApple = kind === "apple";
    if (isApple) {
      // a pair of young leaves
      for (const [x, y, a] of [
        [0.36, 0.6, -0.9],
        [0.66, 0.56, 0.8],
      ]) {
        g.save();
        g.translate(S * x, S * y);
        g.rotate(a);
        g.fillStyle = "#7fae4a";
        leafOutline(g, 60, 17, PROFILES.ovate);
        g.fill();
        g.restore();
      }
    }
    const flowers = isApple ? 7 : 11;
    for (let i = 0; i < flowers; i++) {
      const cx = S * r.range(0.16, 0.84),
        cy = S * r.range(0.1, 0.62),
        R = r.range(17, 24) * (isApple ? 1.15 : 1);
      const rot = r.range(0, TAU);
      for (let p = 0; p < 5; p++) {
        const a = rot + (p * TAU) / 5;
        g.save();
        g.translate(cx, cy);
        g.rotate(a);
        const grd = g.createLinearGradient(0, 0, 0, -R);
        if (isApple) {
          grd.addColorStop(0, "#f6e7ea");
          grd.addColorStop(0.7, "#fffafa");
          grd.addColorStop(1, "#f2b6c3");
        } else {
          grd.addColorStop(0, "#e98aa5");
          grd.addColorStop(0.45, "#f7c3d2");
          grd.addColorStop(1, "#fff1f5");
        }
        g.fillStyle = grd;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(R * 0.55, -R * 0.25, R * 0.5, -R * 0.95, R * 0.12, -R);
        g.lineTo(0, -R * 0.88);
        g.lineTo(-R * 0.12, -R);
        g.bezierCurveTo(-R * 0.5, -R * 0.95, -R * 0.55, -R * 0.25, 0, 0);
        g.fill();
        g.restore();
      }
      g.fillStyle = isApple ? "#e7c449" : "#c24d6e";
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
      g.fillStyle = isApple ? "#e9a3b2" : "#e47d9b";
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
  return (TEX[key] = toTex(c));
}

/* ---- bark (256x512, tiles both ways) ---- */
export function texBark(kind) {
  const key = "bark:" + kind;
  if (TEX[key]) return TEX[key];
  const W = 256,
    H = 512,
    c = makeCanvas(W, H),
    g = c.getContext("2d"),
    r = new RNG(hashStr(kind) + 3);
  const wrapDraw = (fn) => {
    for (const dx of [-W, 0, W])
      for (const dy of [-H, 0, H]) {
        g.save();
        g.translate(dx, dy);
        fn();
        g.restore();
      }
  };
  const noise = makeNoise2(hashStr(kind));
  const speckle = (n, l0, l1, s0, s1) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = gray(r.range(l0, l1), r.range(0.2, 0.6));
      g.fillRect(
        r.range(0, W),
        r.range(0, H),
        r.range(s0, s1),
        r.range(s0, s1),
      );
    }
  };
  if (kind === "furrowed" || kind === "fibrous") {
    g.fillStyle = gray(kind === "fibrous" ? 0.6 : 0.56);
    g.fillRect(0, 0, W, H);
    const lines = kind === "fibrous" ? 46 : 24;
    for (let i = 0; i < lines; i++) {
      const x0 = r.range(0, W),
        A = r.range(4, kind === "fibrous" ? 6 : 14),
        k1 = r.int(1, 3),
        k2 = r.int(3, 6),
        ph = r.range(0, TAU),
        ph2 = r.range(0, TAU);
      const w = kind === "fibrous" ? r.range(1.5, 4) : r.range(3, 8),
        dark = r.range(0.14, 0.3);
      wrapDraw(() => {
        g.strokeStyle = gray(dark);
        g.lineWidth = w;
        g.lineCap = "round";
        g.beginPath();
        for (let y = 0; y <= H; y += 8) {
          const x =
            x0 +
            A * Math.sin((TAU * k1 * y) / H + ph) +
            A * 0.4 * Math.sin((TAU * k2 * y) / H + ph2);
          if (
            kind === "furrowed" &&
            Math.sin((TAU * 3 * y) / H + ph * 3 + i) > 0.86
          ) {
            g.stroke();
            g.beginPath();
            continue;
          }
          y === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
        g.strokeStyle = gray(dark + 0.42, 0.55);
        g.lineWidth = w * 0.4;
        g.beginPath();
        for (let y = 0; y <= H; y += 8) {
          const x =
            x0 +
            w * 1.1 +
            A * Math.sin((TAU * k1 * y) / H + ph) +
            A * 0.4 * Math.sin((TAU * k2 * y) / H + ph2);
          y === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      });
    }
    if (kind === "furrowed")
      for (let i = 0; i < 60; i++) {
        const x = r.range(0, W),
          y = r.range(0, H);
        wrapDraw(() => {
          g.strokeStyle = gray(0.25, 0.6);
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + r.range(6, 18), y + r.range(-2, 2));
          g.stroke();
        });
      }
    speckle(900, 0.3, 0.8, 1, 3);
  } else if (kind === "birch") {
    g.fillStyle = gray(0.93);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = r.range(0, W);
      wrapDraw(() => {
        g.fillStyle = gray(r.range(0.8, 0.9), 0.5);
        g.fillRect(x, 0, r.range(1, 4), H);
      });
    }
    for (let i = 0; i < 190; i++) {
      const x = r.range(0, W),
        y = r.range(0, H),
        w = r.range(6, 38),
        h = r.range(1.2, 3.2);
      wrapDraw(() => {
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
      wrapDraw(() => {
        g.fillStyle = gray(0.1, 0.92);
        g.beginPath();
        g.moveTo(x - s * 1.6, y - s * 0.5);
        g.quadraticCurveTo(x, y + s * 0.2, x + s * 1.6, y - s * 0.5);
        g.quadraticCurveTo(x, y + s * 1.1, x - s * 1.6, y - s * 0.5);
        g.fill();
      });
    }
    speckle(500, 0.6, 0.95, 1, 2);
  } else if (kind === "plates") {
    g.fillStyle = gray(0.2);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = r.range(0, W),
        y = r.range(0, H),
        w = r.range(24, 60),
        h = r.range(40, 110),
        l = r.range(0.46, 0.7);
      wrapDraw(() => {
        g.fillStyle = gray(l);
        g.beginPath();
        const pts = 7;
        for (let k = 0; k < pts; k++) {
          const a = (k / pts) * TAU;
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
    speckle(700, 0.3, 0.8, 1, 3);
  } else {
    // smooth (cherry/apple/maple/ginkgo/baobab)
    const base = kind === "baobab" ? 0.66 : 0.55;
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const n = noise(x / 22, y / 60) * 0.6 + noise(x / 7, y / 9) * 0.4;
        const v = clamp(base + (n - 0.5) * 0.22, 0, 1) * 255,
          i = (y * W + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    if (kind === "baobab") {
      for (let i = 0; i < 40; i++) {
        const y = r.range(0, H),
          ph = r.range(0, TAU);
        wrapDraw(() => {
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
        wrapDraw(() => {
          g.fillStyle = gray(r.chance(0.5) ? 0.78 : 0.3, 0.7);
          g.fillRect(x, y, w, r.range(1.2, 2.4));
        });
      }
    }
    speckle(400, 0.35, 0.8, 1, 2);
  }
  return (TEX[key] = toTex(c, { repeat: true }));
}

export function texGround() {
  if (TEX.ground) return TEX.ground;
  const S = 512,
    c = makeCanvas(S, S),
    g = c.getContext("2d"),
    n = makeNoise2(5),
    r = new RNG(77);
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      // tileable by sampling noise on a torus-ish wrap (blend corners)
      const f = (xx, yy) =>
        n(xx / 40, yy / 40) * 0.55 +
        n(xx / 12, yy / 12) * 0.3 +
        n(xx / 4, yy / 4) * 0.15;
      const u = x / S,
        v = y / S;
      const val =
        f(x, y) * (1 - u) * (1 - v) +
        f(x - S, y) * u * (1 - v) +
        f(x, y - S) * (1 - u) * v +
        f(x - S, y - S) * u * v;
      const l = clamp(0.78 + (val - 0.5) * 0.26, 0, 1) * 255,
        i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = l;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = gray(r.range(0.55, 1), 0.35);
    g.fillRect(r.range(0, S), r.range(0, S), 2, 2);
  }
  return (TEX.ground = toTex(c, { repeat: true }));
}

export function texGrass() {
  if (TEX.grass) return TEX.grass;
  const S = 128,
    c = makeCanvas(S, S),
    g = c.getContext("2d"),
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
  return (TEX.grass = toTex(c));
}

export function texSoftDot() {
  if (TEX.dot) return TEX.dot;
  const S = 64,
    c = makeCanvas(S, S),
    g = c.getContext("2d");
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,.8)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  return (TEX.dot = toTex(c));
}
export function texPetal() {
  if (TEX.petal) return TEX.petal;
  const S = 64,
    c = makeCanvas(S, S),
    g = c.getContext("2d");
  g.translate(S / 2, S * 0.85);
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(S * 0.34, -S * 0.15, S * 0.3, -S * 0.62, S * 0.06, -S * 0.7);
  g.lineTo(0, -S * 0.62);
  g.lineTo(-S * 0.06, -S * 0.7);
  g.bezierCurveTo(-S * 0.3, -S * 0.62, -S * 0.34, -S * 0.15, 0, 0);
  g.fill();
  return (TEX.petal = toTex(c));
}
export function texLeafSprite() {
  if (TEX.leafSprite) return TEX.leafSprite;
  const S = 64,
    c = makeCanvas(S, S),
    g = c.getContext("2d");
  g.translate(S / 2, S * 0.92);
  paintLeaf(g, S * 0.82, S * 0.3, "ovate", 1, { nv: 3, petiole: 3 });
  return (TEX.leafSprite = toTex(c));
}
export function texSparkle() {
  if (TEX.sparkle) return TEX.sparkle;
  const S = 64,
    c = makeCanvas(S, S),
    g = c.getContext("2d");
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.2, "rgba(255,255,255,.5)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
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
  return (TEX.sparkle = toTex(c));
}
export function texWeb() {
  if (TEX.web) return TEX.web;
  const S = 256,
    c = makeCanvas(S, S),
    g = c.getContext("2d"),
    r = new RNG(12);
  const cx = S / 2,
    cy = S / 2,
    spokes = 15,
    ang = [];
  for (let i = 0; i < spokes; i++)
    ang.push((i / spokes) * TAU + r.range(-0.08, 0.08));
  g.strokeStyle = "rgba(255,255,255,.95)";
  g.lineWidth = 1.6;
  for (const a of ang) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * S * 0.49, cy + Math.sin(a) * S * 0.49);
    g.stroke();
  }
  g.lineWidth = 1.2;
  let rad = 10;
  g.beginPath();
  for (let turn = 0; rad < S * 0.46; turn++) {
    for (let i = 0; i < spokes; i++) {
      const a = ang[i];
      rad += 0.55;
      const x = cx + Math.cos(a) * rad,
        y = cy + Math.sin(a) * rad;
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
  return (TEX.web = toTex(c));
}
export function texLichen() {
  if (TEX.lichen) return TEX.lichen;
  const S = 128,
    c = makeCanvas(S, S),
    g = c.getContext("2d"),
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
        k
          ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
          : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.fill();
    }
  }
  return (TEX.lichen = toTex(c));
}
