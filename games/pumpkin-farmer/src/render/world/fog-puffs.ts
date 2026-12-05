// Marlene's fog puffs: billboards that drift around the tile and take the sky's colour.
import type * as THREE from "three";
import { PI, lerp, rng, billboards, canvasTex } from "../kit.js";
import type { Stage } from "./stage.js";

const COUNT = 16;

export function buildFogPuffs({ root }: Stage) {
  const tex = canvasTex(256, 128, (g) => {
    const r = rng(900);
    for (let i = 0; i < 9; i++) {
      const x = 78 + r.rand() * 100,
        y = 58 + r.rand() * 12,
        rad = 24 + r.rand() * 22;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 128);
    }
  });
  const puffs = billboards(COUNT, {
    map: tex,
    toneMapped: false,
    color: 0xd3dcdb,
  });
  const r = rng(901);
  const data = Array.from({ length: COUNT }, (_, i) => ({
    a: (i / COUNT) * PI * 2 + r.rr(-0.15, 0.15),
    r: r.rr(24, 33),
    y: r.rr(-1.5, 3.5),
    w: r.rr(11, 17),
    sp: r.rr(0.006, 0.014) * (r.rand() < 0.5 ? 1 : -1),
  }));
  root.add(puffs.mesh);

  return {
    /** fog: Marlene's thickness 0..1. Puffs thin out on a stroll so they do not hide the walker's view. */
    drift(t: number, dt: number, fog: number, strolling: boolean) {
      const share = strolling ? 0.6 : 1;
      data.forEach((u, i) => {
        u.a += u.sp * dt * 6;
        puffs.set(
          i,
          Math.cos(u.a) * u.r,
          u.y + Math.sin(t * 0.2 + u.r) * 0.5,
          Math.sin(u.a) * u.r,
          u.w,
          u.w * 0.45,
          lerp(0.2, 0.95, fog) * share,
        );
      });
      puffs.commit();
    },
    setColor(bg: THREE.Color) {
      puffs.uniforms.color.value.copy(bg);
    },
  };
}
