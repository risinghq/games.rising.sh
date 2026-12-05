import { readItem, writeItem } from "@rising/storage-kit";
// The carving panel (Halloween, stage carve), and restoring a carving after a reload.
import { el, icon } from "../dom.js";
import { porchPlant } from "../../sim/winter.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { CARVE_KEY, LW, UI } from "./ctx.js";

// ------------------------------------------------------------ the carving panel (Halloween, stage 'carve')
// The face is a canvas with rib shading; strokes go to a second, hidden mask canvas (R = Shave, a soft glow; G = Punch,
// a blaze) that the renderer projects onto her front hemisphere when you press Done.
const N = 256;
export interface StencilShape {
  t: "shave" | "punch";
  fill?: number[][];
  dot?: number[];
  line?: number[][];
}
const STENCILS: Record<string, StencilShape[]> = {
  grin: [
    {
      t: "punch",
      fill: [
        [0.27, 0.42],
        [0.4, 0.42],
        [0.335, 0.3],
      ],
    },
    {
      t: "punch",
      fill: [
        [0.6, 0.42],
        [0.73, 0.42],
        [0.665, 0.3],
      ],
    },
    {
      t: "punch",
      fill: [
        [0.46, 0.55],
        [0.54, 0.55],
        [0.5, 0.47],
      ],
    },
    {
      t: "punch",
      fill: [
        [0.24, 0.62],
        [0.32, 0.7],
        [0.4, 0.64],
        [0.5, 0.72],
        [0.6, 0.64],
        [0.68, 0.7],
        [0.76, 0.62],
        [0.68, 0.82],
        [0.5, 0.86],
        [0.32, 0.82],
      ],
    },
  ],
  whiskers: [
    { t: "punch", dot: [0.38, 0.38, 0.035] },
    { t: "punch", dot: [0.62, 0.38, 0.035] },
    {
      t: "shave",
      line: [
        [0.5, 0.42],
        [0.52, 0.52],
        [0.5, 0.62],
        [0.46, 0.7],
      ],
    },
    ...(
      [
        [-1, 0.56],
        [-1, 0.62],
        [-1, 0.68],
        [1, 0.56],
        [1, 0.62],
        [1, 0.68],
      ] satisfies [number, number][]
    ).map(([s, y]): StencilShape => ({
      t: "shave",
      line: [
        [0.5 + s * 0.08, y],
        [0.5 + s * 0.36, y - 0.04 + (y - 0.62) * 0.8],
      ],
    })),
    {
      t: "punch",
      line: [
        [0.4, 0.78],
        [0.6, 0.78],
      ],
    },
  ],
  cloud: [
    {
      t: "shave",
      line: Array.from({ length: 33 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        const r = 0.28 + 0.04 * Math.cos(a * 6);
        return [0.5 + Math.cos(a) * r * 1.1, 0.55 + Math.sin(a) * r * 0.7];
      }),
    },
    {
      t: "punch",
      line: [
        [0.36, 0.5],
        [0.42, 0.53],
        [0.47, 0.5],
      ],
    },
    {
      t: "punch",
      line: [
        [0.53, 0.5],
        [0.58, 0.53],
        [0.64, 0.5],
      ],
    },
    {
      t: "punch",
      line: [
        [0.45, 0.64],
        [0.5, 0.66],
        [0.55, 0.64],
      ],
    },
    {
      t: "shave",
      line: [
        [0.2, 0.86],
        [0.35, 0.83],
        [0.5, 0.87],
        [0.65, 0.83],
        [0.8, 0.86],
      ],
    },
  ],
  possum: [
    { t: "shave", dot: [0.28, 0.26, 0.09] },
    { t: "shave", dot: [0.72, 0.26, 0.09] },
    { t: "punch", dot: [0.4, 0.45, 0.035] },
    { t: "punch", dot: [0.6, 0.45, 0.035] },
    {
      t: "punch",
      fill: [
        [0.46, 0.56],
        [0.54, 0.56],
        [0.5, 0.64],
      ],
    },
    {
      t: "shave",
      line: [
        [0.3, 0.6],
        [0.44, 0.62],
      ],
    },
    {
      t: "shave",
      line: [
        [0.56, 0.62],
        [0.7, 0.6],
      ],
    },
    {
      t: "punch",
      line: [
        [0.4, 0.72],
        [0.5, 0.76],
        [0.6, 0.72],
      ],
    },
  ],
};
const BRUSH = { shave: 15, punch: 9 };
function faceBg(g: CanvasRenderingContext2D, col = "#e39a52") {
  const gr = g.createRadialGradient(
    N * 0.45,
    N * 0.38,
    N * 0.1,
    N / 2,
    N / 2,
    N * 0.7,
  );
  gr.addColorStop(0, "#f2b977");
  gr.addColorStop(0.55, col);
  gr.addColorStop(1, "#a8571f");
  g.fillStyle = gr;
  g.fillRect(0, 0, N, N);
  g.strokeStyle = "rgba(120, 55, 15, 0.28)";
  g.lineWidth = 3;
  for (let i = 1; i < 6; i++) {
    const x = (i / 6) * N;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + (x - N / 2) * 0.35, N / 2, x, N);
    g.stroke();
  }
}
export function carvePanel(s: State, api: Api) {
  const p = porchPlant(s),
    face = el("canvas.wi-face", {
      width: N,
      height: N,
      "aria-label": "Carve her: draw with your finger",
    });
  const mask = document.createElement("canvas");
  mask.width = mask.height = N;
  if (!(face instanceof HTMLCanvasElement)) return el("div.wi-carve.card", {});
  const fg = face.getContext("2d", { willReadFrequently: true }),
    mg = mask.getContext("2d", { willReadFrequently: true });
  if (!fg || !mg) return el("div.wi-carve.card", {});
  const COL =
    own(
      { O: "#e39a52", S: "#e8a77a", T: "#d8b07c", W: "#ebe4d2" },
      p?.color ?? "",
    ) ?? "#e39a52";
  faceBg(fg, COL);
  let tool: "shave" | "punch" = "punch",
    stencil: string | null = null,
    drawing: [number, number][] | null = null;
  const undo: [ImageData, ImageData][] = [];
  const snap = () => {
    undo.push([fg.getImageData(0, 0, N, N), mg.getImageData(0, 0, N, N)]);
    if (undo.length > 8) undo.shift();
  };
  const ink = (t: "shave" | "punch") => ({
    face: t === "punch" ? "#2a1a0e" : "#f6c886",
    mask: t === "punch" ? "rgb(0,255,0)" : "rgb(255,0,0)",
    w: BRUSH[t],
  });
  const stroke = (
    t: "shave" | "punch",
    pts: [number, number][],
    width?: number,
  ) => {
    const I = ink(t);
    for (const [g, c] of [
      [fg, I.face],
      [mg, I.mask],
    ] satisfies [CanvasRenderingContext2D, string][]) {
      g.save();
      g.globalCompositeOperation = g === mg ? "lighter" : "source-over";
      g.strokeStyle = c;
      g.lineWidth = width ?? I.w;
      g.lineCap = g.lineJoin = "round";
      if (t === "shave" && g === fg) {
        g.shadowColor = "rgba(255, 220, 150, 0.8)";
        g.shadowBlur = 6;
      }
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      const p0 = pts[0];
      if (pts.length === 1 && p0) g.lineTo(p0[0] + 0.1, p0[1]);
      g.stroke();
      g.restore();
    }
    if (t === "punch") {
      fg.save();
      fg.strokeStyle = "rgba(255, 196, 92, 0.55)";
      fg.lineWidth = 2;
      fg.beginPath();
      pts.forEach(([x, y], i) => (i ? fg.lineTo(x, y) : fg.moveTo(x, y)));
      fg.stroke();
      fg.restore();
    }
  };
  const fill2 = (t: "shave" | "punch", pts: [number, number][]) => {
    const I = ink(t);
    for (const [g, c] of [
      [fg, I.face],
      [mg, I.mask],
    ] satisfies [CanvasRenderingContext2D, string][]) {
      g.save();
      g.globalCompositeOperation = g === mg ? "lighter" : "source-over";
      g.fillStyle = c;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
      g.restore();
    }
  };
  const at = (e: PointerEvent): [number, number] => {
    const r = face.getBoundingClientRect();
    return [
      ((e.clientX - r.left) / r.width) * N,
      ((e.clientY - r.top) / r.height) * N,
    ];
  };
  face.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    try {
      face.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic or lost pointer */
    }
    snap();
    drawing = [at(e)];
    stroke(tool, drawing);
    api.haptic(6);
  });
  face.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const q = at(e);
    const last = drawing.at(-1);
    if (last) stroke(tool, [last, q]);
    drawing.push(q);
  });
  const end = () => {
    if (drawing) {
      drawing = null;
      api.sound(tool === "punch" ? "squish" : "tick");
    }
  };
  face.addEventListener("pointerup", end);
  face.addEventListener("pointercancel", end);
  const applyStencil = (id: string) => {
    snap();
    stencil = id;
    for (const sh of own(STENCILS, id) ?? []) {
      const sc = (pts: number[][]): [number, number][] =>
        pts.map(([x = 0, y = 0]) => [x * N, y * N]);
      if (sh.fill) fill2(sh.t, sc(sh.fill));
      else if (sh.dot) {
        const [x = 0, y = 0, r = 0] = sh.dot;
        fill2(
          sh.t,
          Array.from({ length: 16 }, (_, i): [number, number] => [
            (x + Math.cos((i / 16) * Math.PI * 2) * r) * N,
            (y + Math.sin((i / 16) * Math.PI * 2) * r) * N,
          ]),
        );
      } else stroke(sh.t, sc(sh.line ?? []));
    }
    api.sound("plink");
    api.haptic(10);
  };
  const tools = el(
    "div.seg.wi-tools",
    { role: "group", "aria-label": "Brush" },
    (["shave", "punch"] satisfies ("shave" | "punch")[]).map((t) =>
      el(
        "button",
        {
          class: t === tool ? "on" : null,
          data: { t },
          onclick: () => {
            tool = t;
            tools
              .querySelectorAll("button")
              .forEach((b) => b.classList.toggle("on", b.dataset.t === t));
            api.sound("tick");
          },
        },
        el(
          "span",
          {},
          el("b", { text: LW.brushes[t][0] }),
          el("small", { text: LW.brushes[t][1] }),
        ),
      ),
    ),
  );
  const sten = el(
    "div.wi-stencils",
    {},
    Object.keys(STENCILS).map((id) =>
      el(
        "button.chip",
        { onclick: () => applyStencil(id) },
        own(LW.stencils, id) ?? id,
      ),
    ),
  );
  const done = el("button.btn.primary", {
    html: `${icon("check")}<span>Done: light her up</span>`,
    onclick: () => {
      const d = mg.getImageData(0, 0, N, N).data;
      let g = 0;
      for (let i = 1; i < d.length; i += 16) {
        const di = d[i];
        if (di != null && di > 40) g++;
      }
      const r = api.dispatch({
        type: "winter/carve",
        plot: p?.plot,
        stencil,
        ink: Math.min(1, (g / (d.length / 16)) * 6),
      });
      if (!r.ok) return;
      api.R?.fx?.({ type: "winter/carve", canvas: mask });
      try {
        writeItem(
          CARVE_KEY,
          JSON.stringify({
            year: s.clock.year,
            url: mask.toDataURL("image/png"),
          }),
        );
      } catch {
        /* big */
      }
      UI.lot = Array.isArray(r.seeds)
        ? r.seeds.filter((x): x is string => typeof x === "string")
        : [];
      UI.lotShown = 0;
    },
  });
  const skip = el("button.btn.ghost", {
    text: "Skip (keep the seeds)",
    onclick: () => {
      const r = api.dispatch({ type: "winter/skipCarve", plot: p?.plot });
      if (r.ok) {
        UI.lot = Array.isArray(r.seeds)
          ? r.seeds.filter((x): x is string => typeof x === "string")
          : [];
        UI.lotShown = 0;
      }
    },
  });
  const undoB = el("button.iconbtn", {
    html: icon("back"),
    "aria-label": "Undo",
    onclick: () => {
      const u = undo.pop();
      if (u) {
        const [u0, u1] = u;
        if (u0) fg.putImageData(u0, 0, 0);
        if (u1) mg.putImageData(u1, 0, 0);
        api.sound("tick");
      }
    },
  });
  return el(
    "div.wi-carve.card",
    {},
    el(
      "div.wi-head",
      {},
      el("div.eyebrow", { text: `Halloween · ${p?.name || "your giant"}` }),
      el("h2", { text: "Carve her" }),
    ),
    el("div.wi-carve-row", {}, face, el("div.wi-carve-side", {}, tools, undoB)),
    sten,
    el("div.wi-actions", {}, done, skip),
  );
}
// a carving survives a reload (the porch giant keeps her face until winter)
export function restoreCarving(api: Api, s: State) {
  try {
    const c: { year?: number; url?: string } | null = JSON.parse(
      readItem(CARVE_KEY) || "null",
    );
    if (!c || c.year !== s.clock.year || !s.winter.carved || !c.url) return;
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = N;
      cv.getContext("2d")?.drawImage(img, 0, 0);
      api.R?.fx?.({ type: "winter/carve", canvas: cv });
    };
    img.src = c.url;
  } catch {
    /* nothing to restore */
  }
}
