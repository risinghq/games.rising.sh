import * as THREE from "three";
import { Chunked } from "../core/geometry/batches.js";
import type { GeomCanopy, GeomCircle, GeomPath } from "../world/types.js";

export const VEG: Chunked = new Chunked(30); // trees, bushes, rocks
export const CANOPIES: GeomCanopy[] = []; // {x, y, z, c} for falling leaves
export const PATHS: GeomPath[] = []; // {w, pts:[[x,z]...]}
export const PLAZA: GeomCircle = { x: 0, z: 0, r: 9.5 };
export const NO_GRASS: GeomCircle[] = []; // {x, z, r} circles kept clear of grass / trees

// Created by createRenderer() when the game boots, so loading this module needs no browser.
export let renderer: THREE.WebGLRenderer;

export function createRenderer(): void {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

export const scene = new THREE.Scene();
export const SCENE_FOG: THREE.Fog = new THREE.Fog(0xcfd9e3, 55, 150);
scene.fog = SCENE_FOG;
export const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 600);
