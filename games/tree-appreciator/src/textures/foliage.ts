import { DEG, RNG, TAU, clamp, hashStr, lerp } from "../util.js";
import { type Ctx, cached, gray, makeCanvas, toTex } from "./canvas.js";
import {
  type ProfileName,
  drawTwig,
  paintFan,
  paintLeaf,
  paintPalmate,
} from "./leafPaint.js";

/* Foliage cards: one texture per leaf kind, drawn at the bottom centre of a
   square canvas so a card can be planted on a twig. */

const CARD = 256;

type Painter = (g: Ctx, r: RNG) => void;

const needles: Painter = (g, r) => {
  const S = CARD;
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
};

/** A cloud-pruned pad of scale foliage. */
const pad: Painter = (g, r) => {
  const S = CARD;
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++)
    blobs.push([
      S * r.range(0.22, 0.78),
      S * r.range(0.38, 0.62),
      S * r.range(0.13, 0.22),
    ]);
  const inside = (x: number, y: number) =>
    blobs.some((b) => (x - b[0]) ** 2 + ((y - b[1]) * 1.25) ** 2 < b[2] * b[2]);
  for (let i = 0; i < 2600; i++) {
    const x = r.range(0, S),
      y = r.range(S * 0.15, S * 0.85);
    if (!inside(x, y)) continue;
    const top = 1 - (y - S * 0.2) / (S * 0.7);
    const l = clamp(0.55 + 0.45 * top + r.range(-0.12, 0.12), 0.35, 1);
    g.fillStyle = gray(l);
    g.beginPath();
    g.ellipse(x, y, r.range(3, 6.5), r.range(2.5, 5), r.range(0, TAU), 0, TAU);
    g.fill();
  }
  drawTwig(g, S * 0.5, S, S * 0.5, S * 0.6, S * 0.02, S * 0.03, S * 0.016, 0.3);
};

/** A feathery compound leaf: pinnae along a rachis, each lined with leaflets. */
const compound: Painter = (g, r) => {
  const S = CARD;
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
        for (const leaflet of [-1, 1]) {
          g.save();
          g.translate(px, py);
          g.rotate(ang + leaflet * 1.2);
          g.fillStyle = gray(r.range(0.72, 1));
          g.beginPath();
          g.ellipse(0, -5, 2.3, 5.5, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      }
    }
  }
};

/** Blades fanned out from one stalk, for ginkgo and maple. */
function bladeSpray(
  count: number,
  spread: number,
  jitter: number,
  pivotY: number,
  stalk: { endY: number; bend: number; w0: number; w1: number; light: number },
  size: [number, number],
  paint: (g: Ctx, R: number, light: number) => void,
): Painter {
  return (g, r) => {
    const S = CARD;
    drawTwig(
      g,
      S * 0.5,
      S,
      S * 0.5,
      S * stalk.endY,
      S * stalk.bend,
      S * stalk.w0,
      S * stalk.w1,
      stalk.light,
    );
    for (let i = 0; i < count; i++) {
      const a =
        lerp(-spread, spread, i / (count - 1)) + r.range(-jitter, jitter);
      g.save();
      g.translate(S * 0.5, S * pivotY);
      g.rotate(a);
      paint(g, S * r.range(size[0], size[1]), r.range(0.82, 1));
      g.restore();
    }
  };
}

const fan = bladeSpray(
  5,
  0.85,
  0.12,
  0.62,
  { endY: 0.55, bend: 0, w0: 0.025, w1: 0.015, light: 0.35 },
  [0.25, 0.31],
  paintFan,
);

const palmate = bladeSpray(
  4,
  0.95,
  0.15,
  0.6,
  { endY: 0.58, bend: 0.01, w0: 0.025, w1: 0.014, light: 0.33 },
  [0.2, 0.25],
  paintPalmate,
);

interface TwigLook {
  count: number;
  length: [number, number];
  width: [number, number];
  profile: ProfileName;
  /** Angle from the twig, degrees. */
  angle: [number, number];
  petiole: number;
  serrate?: number;
  /** Birch: two drooping side twiglets, and every third leaf hangs off them. */
  drooping?: boolean;
}

const TWIG_LOOKS: Record<string, TwigLook> = {
  lobed: {
    count: 7,
    length: [0.34, 0.42],
    width: [0.12, 0.15],
    profile: "lobed",
    angle: [30, 55],
    petiole: 0.02,
  },
  ovate: {
    count: 7,
    length: [0.32, 0.4],
    width: [0.11, 0.135],
    profile: "ovate",
    angle: [35, 60],
    petiole: 0.03,
  },
  round: {
    count: 11,
    length: [0.17, 0.22],
    width: [0.075, 0.095],
    profile: "roundish",
    angle: [40, 75],
    petiole: 0.035,
    serrate: 0.07,
    drooping: true,
  },
  elliptic: {
    count: 8,
    length: [0.3, 0.38],
    width: [0.085, 0.105],
    profile: "elliptic",
    angle: [30, 55],
    petiole: 0.02,
  },
  lance: {
    count: 9,
    length: [0.32, 0.38],
    width: [0.045, 0.055],
    profile: "lance",
    angle: [20, 40],
    petiole: 0.01,
  },
};

const DEFAULT_TWIG_LOOK = TWIG_LOOKS.ovate!;

/** A twig with alternating leaves. */
function twigPainter(look: TwigLook): Painter {
  return (g, r) => {
    const S = CARD;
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
    if (look.drooping) {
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
    const lance = look.profile === "lance";
    for (let k = 0; k < look.count; k++) {
      const t = 0.18 + 0.82 * (k / (look.count - 1));
      let [x, y] = tw(t);
      const side = k % 2 ? 1 : -1;
      let ang = side * r.range(look.angle[0], look.angle[1]) * DEG;
      if (k === look.count - 1) ang = r.range(-0.1, 0.1);
      if (look.drooping && k % 3 === 0) {
        const q = tw(clamp(t - 0.1, 0, 1));
        x = q[0] + side * S * 0.14;
        y = q[1] + S * 0.04;
      }
      const length =
          S *
          r.range(look.length[0], look.length[1]) *
          (0.82 + 0.18 * Math.sin(Math.PI * t)),
        width = S * r.range(look.width[0], look.width[1]);
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      paintLeaf(g, length, width, look.profile, r.range(0.82, 1), {
        petiole: S * look.petiole,
        serrate: look.serrate,
        nv: lance ? 0 : 5,
        veins: !lance,
      });
      g.restore();
    }
  };
}

function painterFor(kind: string): Painter {
  switch (kind) {
    case "needle":
      return needles;
    case "pad":
      return pad;
    case "compound":
      return compound;
    case "fan":
      return fan;
    case "palmate":
      return palmate;
    default:
      return twigPainter(TWIG_LOOKS[kind] ?? DEFAULT_TWIG_LOOK);
  }
}

export function texLeafCluster(kind: string, seed = 7) {
  if (kind === "strand") return texStrand();
  return cached("leaf:" + kind, () => {
    const { canvas, g } = makeCanvas(CARD, CARD);
    g.lineJoin = "round";
    painterFor(kind)(g, new RNG(seed + hashStr(kind)));
    return toTex(canvas);
  });
}

/** A tall card of long thin blades along one stem, for grasses and willow. */
export function texStrand() {
  return cached("strand", () => {
    const W = 128,
      H = 512,
      { canvas, g } = makeCanvas(W, H),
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
        {
          veins: false,
        },
      );
      g.restore();
    }
    return toTex(canvas);
  });
}
