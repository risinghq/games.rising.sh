import * as THREE from "three";

export interface RendererOptions {
  /** Draw into this canvas. Without one, three makes its own. */
  canvas?: HTMLCanvasElement;
  /** A transparent canvas lets the page show through. */
  alpha?: boolean;
  /** The pixel ratio never goes above this, whatever the screen reports. */
  maxPixelRatio?: number;
  toneMapping?: THREE.ToneMapping;
  exposure?: number;
  shadows?: boolean;
}

/** The device pixel ratio, held between 1 and `max`. A missing or zero ratio counts as 1. */
export function pixelRatioFor(
  devicePixelRatio: number | undefined,
  max: number,
): number {
  return Math.min(devicePixelRatio || 1, max);
}

/**
 * The renderer every game starts from: sRGB output, filmic tone mapping and soft shadows.
 * Returns null when the browser cannot give WebGL, so the game can show its fallback.
 */
export function createRenderer(
  options: RendererOptions = {},
): THREE.WebGLRenderer | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      alpha: options.alpha,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(
    pixelRatioFor(globalThis.devicePixelRatio, options.maxPixelRatio ?? 2),
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = options.toneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.exposure ?? 1;
  renderer.shadowMap.enabled = options.shadows ?? true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}
