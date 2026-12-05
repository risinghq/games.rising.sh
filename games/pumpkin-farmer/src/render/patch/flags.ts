// [B] The stake flags: a planned or young row's flag names the weekends it is for ("W2–3"). One atlas of the labels
// and a sprite a row (shown only on planned and young rows, so at most a few draw calls).
import * as THREE from "three";
import { PI, clamp, canvasTex } from "../kit.js";
import { ROWS, rowZ } from "../../sim/layout.js";
import { T } from "../../sim/tuning.js";
import { rowTargets, spanText } from "../../sim/patch.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import { N } from "./constants.js";
import type { Layout } from "./layout.js";
import type { RowLike, RowState, RowView } from "./types.js";

const LABELS = [
  "W1",
  "W2",
  "W3",
  "W4",
  "W1–2",
  "W2–3",
  "W3–4",
  "W1–3",
  "W2–4",
  "W1–4",
  "Oct",
];
const ATLAS = { cols: 4, rows: 3, w: 512, h: 192 };

const drawAtlas = () =>
  canvasTex(ATLAS.w, ATLAS.h, (g, w, h) => {
    const cw = w / ATLAS.cols,
      ch = h / ATLAS.rows;
    LABELS.forEach((text, i) => {
      const x = (i % ATLAS.cols) * cw,
        y = Math.floor(i / ATLAS.cols) * ch;
      g.fillStyle = "#fff8ea";
      g.strokeStyle = "#7a5a3c";
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(x + 4, y + 4, cw - 8, ch - 8, 12);
      g.fill();
      g.stroke();
      g.fillStyle = "#4a3624";
      g.font = '900 40px "Nunito Sans", system-ui, sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, x + cw / 2, y + ch / 2 + 2);
    });
  });

interface Flag {
  sp: THREE.Sprite;
  label: string | null;
  pop: number;
}

export function createFlags(
  K: Kit,
  root: THREE.Group,
  L: Layout,
  rows: RowState[],
) {
  const atlas = drawAtlas();
  const flagTex = (label: string) => {
    const i = Math.max(0, LABELS.indexOf(label)),
      t = atlas.clone();
    t.repeat.set(1 / ATLAS.cols, 1 / ATLAS.rows);
    t.offset.set(
      (i % ATLAS.cols) / ATLAS.cols,
      1 - (Math.floor(i / ATLAS.cols) + 1) / ATLAS.rows,
    );
    t.needsUpdate = true;
    return t;
  };
  const flags = Array.from({ length: N }, (): Flag => {
    // (no fog: Marlene would wash a little card to a white blank)
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    sp.visible = false;
    sp.renderOrder = 2;
    root.add(sp);
    return { sp, label: null, pop: 0 };
  });
  const targetCache = new Map<number, { key: string; label: string | null }>();

  return {
    /** A row's flag text (its own projection: patch.rowTargets), until its fruit sets; null when it has none. */
    label(
      s: State,
      r: number,
      row: RowLike | undefined,
      w: RowView,
    ): string | null {
      if (
        !row?.open ||
        !(row.plan || (w.planted && w.prog < T.patch.fruitSetAt))
      )
        return null;
      const key = `${s.clock.year}|${row.plan?.day}|${row.plan?.variety}|${row.plantedDay}|${Math.floor((row.progress || 0) / 10)}`;
      let c = targetCache.get(r);
      if (c?.key !== key)
        targetCache.set(
          r,
          (c = { key, label: spanText(rowTargets(s, r)) || null }),
        );
      return c.label;
    },
    pop(r: number) {
      const F = flags[r];
      if (F) F.pop = 1;
    },
    draw(dt: number, t: number) {
      for (let r = 0; r < N; r++) {
        const F = flags[r],
          w = rows[r]?.w;
        if (!F) continue;
        const label = w?.open ? w.flag : null;
        if (!label) {
          F.sp.visible = false;
          continue;
        }
        if (label !== F.label) {
          F.label = label;
          F.sp.material.map?.dispose();
          F.sp.material.map = flagTex(LABELS.includes(label) ? label : "Oct");
          F.sp.material.needsUpdate = true;
        }
        F.pop = Math.max(0, F.pop - dt * 2.2);
        // about 56 px wide on screen at any zoom (readable over the patch, not a billboard over the whole farm from home)
        const ppu = K.cam?.pxPerUnit,
          fw = clamp(
            Number.isFinite(ppu) && ppu > 0 ? 56 / ppu : 1.4,
            0.7,
            2.4,
          );
        const k = 1 + 0.7 * Math.sin(F.pop * PI) * F.pop,
          bob = 0.03 * Math.sin(t * 2 + r);
        F.sp.visible = true;
        F.sp.position.set(
          ROWS.x0 - 0.1,
          1.1 + fw * 0.25 + bob + 0.25 * F.pop,
          (L[r]?.z ?? rowZ(r)) + 0.55,
        );
        F.sp.scale.set(fw * k, fw * 0.5 * k, 1);
      }
    },
    dispose() {
      for (const F of flags) {
        F.sp.material.map?.dispose();
        F.sp.material.dispose();
      }
      atlas.dispose();
    },
  };
}
export type Flags = ReturnType<typeof createFlags>;
