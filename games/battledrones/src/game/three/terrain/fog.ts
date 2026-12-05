import * as THREE from "three";
import { Vis } from "../../../sim/fog";
import type { Faction, World } from "../../../sim/types";
import { fowUniforms } from "../materials";
import { FOG_TARGET } from "./look";

/** Longest the fog texture goes unrefreshed: ~25 Hz is plenty for a soft fade. */
const REFRESH_MS = 40;
/** How long the fade takes to settle onto a changed tile. */
const FADE_MS = 250;

/**
 * The fog of war as a texture the shaders read (see materials.ts): one texel per tile plus a border,
 * linearly filtered into soft edges, fading towards each tile's visibility for one faction.
 */
export class Shroud {
  private readonly cols: number;
  private readonly rows: number;
  private readonly texture: THREE.DataTexture;
  private readonly current: Float32Array;
  private readonly blurred: Float32Array;
  private readonly bytes: Uint8Array;
  private sinceRefresh = 0;

  /** `unexplored` is the target for ground never seen, and for the border past the map's edge. */
  constructor(
    private world: World,
    private side: Faction,
    private unexplored: number,
  ) {
    this.cols = world.width + 2;
    this.rows = world.height + 2;
    this.bytes = new Uint8Array(this.cols * this.rows).fill(255);
    this.current = new Float32Array(this.cols * this.rows).fill(1);
    this.blurred = new Float32Array(this.cols * this.rows);
    this.texture = new THREE.DataTexture(
      this.bytes,
      this.cols,
      this.rows,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    );
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    fowUniforms.uFowMap.value = this.texture;
    fowUniforms.uFowSize.value.set(this.cols, this.rows);
  }

  /** Whose fog of war to draw. */
  setSide(side: Faction): void {
    this.side = side;
  }

  update(dtMs: number): void {
    this.sinceRefresh += dtMs;
    if (this.sinceRefresh < REFRESH_MS) return;
    const step = Math.min(1, this.sinceRefresh / FADE_MS);
    this.sinceRefresh = 0;
    this.fadeTowardsTargets(step);
    this.blur();
    for (let i = 0; i < this.blurred.length; i++)
      this.bytes[i] = Math.round(this.blurred[i]! * 255);
    this.texture.needsUpdate = true;
  }

  private targetAt(tx: number, ty: number): number {
    const { width, height } = this.world;
    const inside = tx >= 0 && ty >= 0 && tx < width && ty < height;
    const v = inside
      ? this.world.fog[this.side].vis[ty * width + tx]
      : Vis.Unexplored;
    return v === Vis.Visible
      ? FOG_TARGET.visible
      : v === Vis.Explored
        ? FOG_TARGET.explored
        : this.unexplored;
  }

  private fadeTowardsTargets(step: number): void {
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x;
        const cur = this.current[i]!;
        this.current[i] = cur + (this.targetAt(x - 1, y - 1) - cur) * step;
      }
  }

  /** A soft 3×3 blur on the CPU (a few thousand texels) keeps the shader to one fog lookup. */
  private blur(): void {
    const { cols, rows, current: c, blurred: b } = this;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        let sum = 0;
        let wsum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= rows) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= cols) continue;
            const wgt = (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1);
            sum += c[yy * cols + xx]! * wgt;
            wsum += wgt;
          }
        }
        b[y * cols + x] = sum / wsum;
      }
  }

  dispose(): void {
    this.texture.dispose();
    fowUniforms.uFowMap.value = null;
  }
}
