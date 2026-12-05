import type * as THREE from "three";
import { fowUniforms } from "../../three/materials";

/** Is tile point (x, y) out of the player's sight? Read from the fog texture the terrain keeps (a texel per tile, plus a border). */
export function inFog(x: number, y: number): boolean {
  const tex = fowUniforms.uFowMap.value as THREE.DataTexture | null;
  if (!tex || fowUniforms.uFowOn.value === 0) return false;
  const { data, width, height } = tex.image as {
    data: Uint8Array;
    width: number;
    height: number;
  };
  const tx = Math.min(width - 1, Math.max(0, Math.floor(x) + 1));
  const ty = Math.min(height - 1, Math.max(0, Math.floor(y) + 1));
  return data[ty * width + tx]! > 64;
}
