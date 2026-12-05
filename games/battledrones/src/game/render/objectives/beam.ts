import * as THREE from "three";
import { GOLD } from "./look";

/**
 * The supply-drop light pillar (unit size): one upright quad facing the
 * camera (the rig never turns), painted with a soft beam — a pale-gold core
 * in a gold glow that fades out across its width and up into the sky. It
 * uses the glow discs' textured additive program, so the first drop
 * compiles no new shader mid-battle. One mesh, one draw.
 */
export const pillarGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

let beam: THREE.DataTexture | null = null;

export function beamTexture(): THREE.DataTexture {
  if (beam) return beam;
  const W = 32;
  const H = 128;
  const px = new Uint8Array(W * H * 4);
  // (sRGB bytes, like the hex colours)
  const gold = [
    (GOLD >> 16) / 255,
    ((GOLD >> 8) & 255) / 255,
    (GOLD & 255) / 255,
  ];
  for (let j = 0; j < H; j++) {
    // row 0 is the foot: it melts into the ground over the first ~0.4 tiles, then fades up into the sky
    const t = j / (H - 1);
    const up = Math.pow(1 - t, 2) * Math.min(1, t / 0.03);
    for (let i = 0; i < W; i++) {
      const d = Math.abs((i + 0.5) / W - 0.5) * 2;
      const core = Math.exp(-((d / 0.2) ** 2));
      const glow = 0.6 * Math.exp(-((d / 0.55) ** 2)) * (1 - d);
      // pale gold at the core, deep gold in the glow
      const w = (0.6 * core) / (core + glow + 1e-6);
      const o = (j * W + i) * 4;
      for (let c = 0; c < 3; c++)
        px[o + c] = 255 * (gold[c]! + (1 - gold[c]!) * w);
      px[o + 3] = 255 * Math.min(1, core + glow) * up;
    }
  }
  beam = new THREE.DataTexture(px, W, H);
  beam.colorSpace = THREE.SRGBColorSpace;
  beam.magFilter = THREE.LinearFilter;
  beam.minFilter = THREE.LinearMipmapLinearFilter;
  beam.generateMipmaps = true;
  beam.needsUpdate = true;
  return beam;
}
