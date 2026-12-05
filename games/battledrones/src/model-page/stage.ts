import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { fowUniforms } from "../game/three/materials";

export let renderer: THREE.WebGLRenderer | null = null;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
} catch {
  renderer = null;
}
export const scene = new THREE.Scene();
// lit as on a temperate map (stage.ts LOOKS): mostly sun, a sky/ground fill and a little studio environment
const hemi = new THREE.HemisphereLight(0xc6d8ff, 0x8a8a6a, 1.45);
export const sun = new THREE.DirectionalLight(0xfff0d8, 3.7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 3;
scene.add(hemi, sun, sun.target);
if (renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();
}
// no fog of war here
fowUniforms.uFowOn.value = 0;

/** The pad's grid (two squares to a tile) and the fade at its rim. */
function padTextures(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const g = document.createElement("canvas");
  g.width = g.height = 64;
  const x = g.getContext("2d")!;
  x.fillStyle = "#3a4458";
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = "#4d5a72";
  x.fillRect(0, 0, 64, 2);
  x.fillRect(0, 0, 2, 64);
  const grid = new THREE.CanvasTexture(g);
  grid.colorSpace = THREE.SRGBColorSpace;
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
  grid.anisotropy = 4;
  const a = document.createElement("canvas");
  a.width = a.height = 128;
  const y = a.getContext("2d")!;
  const r = y.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "#fff");
  r.addColorStop(0.6, "#fff");
  r.addColorStop(1, "#000");
  y.fillStyle = r;
  y.fillRect(0, 0, 128, 128);
  return [grid, new THREE.CanvasTexture(a)];
}
export const [GRID, FADE] = padTextures();

export const dpr = Math.min(2, window.devicePixelRatio || 1);
