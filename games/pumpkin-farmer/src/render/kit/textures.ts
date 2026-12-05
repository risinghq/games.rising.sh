// Canvas textures: the repaintable kind (signs, the scale readout) and the shared glow, dot and star sprites.
import * as THREE from "three";

function ctx2d(c: HTMLCanvasElement) {
  const g = c.getContext("2d");
  if (!g) throw new Error("kit: no 2d canvas context");
  return g;
}
export function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(ctx2d(c), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// A canvas texture that can be repainted (signs, the scale readout). redraw only when text changes.
export function liveTex<A extends unknown[]>(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number, ...args: A) => void,
) {
  const tex = canvasTex(w, h, () => {}),
    canvas: HTMLCanvasElement = tex.image,
    g = ctx2d(canvas);
  let last: string | null = null;
  const paint = (...args: A) => {
    const key = JSON.stringify(args);
    if (key === last) return false;
    last = key;
    g.clearRect(0, 0, w, h);
    draw(g, w, h, ...args);
    tex.needsUpdate = true;
    return true;
  };
  return { tex, paint, canvas };
}

// soft radial glow (lanterns, jack-o'-lanterns, string lights)
let _glowTex: THREE.CanvasTexture | null = null;
export const glowTex = () =>
  (_glowTex ||= canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,225,160,1)");
    gr.addColorStop(0.22, "rgba(255,170,80,0.55)");
    gr.addColorStop(1, "rgba(255,140,40,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }));
// plain soft dot (dust, smoke), white so instance colour tints it
let _dotTex: THREE.CanvasTexture | null = null;
export const dotTex = () =>
  (_dotTex ||= canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.5, "rgba(255,255,255,0.6)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }));
// four-point twinkle (sparkles, shinies)
let _starTex: THREE.CanvasTexture | null = null;
export const starTex = () =>
  (_starTex ||= canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 12);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.beginPath();
    g.moveTo(32, 2);
    g.quadraticCurveTo(35, 29, 62, 32);
    g.quadraticCurveTo(35, 35, 32, 62);
    g.quadraticCurveTo(29, 35, 2, 32);
    g.quadraticCurveTo(29, 29, 32, 2);
    g.fill();
  }));
