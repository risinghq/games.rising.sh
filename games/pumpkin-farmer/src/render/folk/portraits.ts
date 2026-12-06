// folk.portrait(key) renders a head-and-shoulders portrait to a PNG data URL (transparent background)
// with a small offscreen renderer, cached per key. Keys: a species, a TOWNSFOLK key (gran, moss, hal,
// mayor, edna, sasha, vance, dez, bea, howie, mavis, ladybug, ...), 'farmer', 'weighmaster', 'biscuit',
// 'pamela'. opts.species sets the player's species for gran/farmer; opts.size the pixel size (192).
// The little renderer stays for the session: creating a WebGL context and forcing one lost each cost a visible
// hitch on phones (tens of ms), and it is only 192 px square. R.dispose() frees it (disposePortraits).
import * as THREE from "three";
import { makeFolk } from "./biped.js";
import { QUADS_BY_KIND, makeQuad } from "./quad.js";
import { FOLK_SCALE } from "./rig.js";
import { speciesOf } from "./species/index.js";
import { makeTownsfolk } from "./townsfolk.js";
import { makeWeighmaster } from "./weighmaster.js";

const cache = new Map<string, string>();
interface Portraits {
  r: THREE.WebGLRenderer;
  scene: THREE.Scene;
  cam: THREE.OrthographicCamera;
  size: number;
  dispose(): void;
}
let PR: Portraits | null = null;
export function disposePortraits() {
  PR?.dispose();
}
function portraitRenderer(size: number): Portraits {
  if (PR && PR.size === size) return PR;
  PR?.dispose();
  const r = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  r.setPixelRatio(1);
  r.setSize(size, size, false);
  r.toneMapping = THREE.NeutralToneMapping;
  r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe3ecee, 0x8c8a6c, 1.45));
  const key = new THREE.DirectionalLight(0xfff4e2, 2.2);
  key.position.set(3, 5, 6);
  scene.add(key);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  PR = {
    r,
    scene,
    cam,
    size,
    dispose() {
      r.dispose();
      r.forceContextLoss();
      PR = null;
    },
  };
  return PR;
}
/** Something a portrait can pose and frame: its root, the head to centre on, and how big the crop is. */
interface Subject {
  root: THREE.Object3D;
  head: THREE.Object3D;
  pose(): void;
  dispose(): void;
  frame: number;
  dy: number;
}
function buildFor(key: string, species: string): Subject {
  if (key === "weighmaster") {
    const w = makeWeighmaster();
    return {
      root: w.root,
      head: w.head,
      pose: () => w.update(0),
      dispose: w.dispose,
      frame: 2.6,
      dy: -0.2,
    };
  }
  if (QUADS_BY_KIND[key]) {
    const q = makeQuad(key);
    return {
      root: q.root,
      head: q.head,
      pose: () => q.animate(0, 0, { look: 0 }),
      dispose: q.dispose,
      frame: 1.05,
      dy: -0.02,
    };
  }
  const rig = speciesOf(key) ? makeFolk(key) : makeTownsfolk(key, species),
    k = rig.root.scale.x / FOLK_SCALE;
  // head a little above centre, with room for ears and hats inside the round crop the UI uses
  return {
    root: rig.root,
    head: rig.head,
    pose: () => rig.animate(0, 0, { look: 0 }),
    dispose: rig.dispose,
    frame: 1.75 * k,
    dy: -0.12 * k,
  };
}
export interface PortraitOpts {
  species?: string;
  size?: number;
}
export function portrait(key: string, opts: PortraitOpts = {}) {
  const species = opts.species || "possum",
    size = opts.size || 192;
  const ck = `${key}|${key === "gran" || key === "farmer" ? species : ""}|${size}`;
  const hit = cache.get(ck);
  if (hit) return hit;
  const P = portraitRenderer(size);
  const rig = buildFor(key, species),
    { frame, dy } = rig;
  rig.pose();
  rig.root.rotation.y = -0.42;
  P.scene.add(rig.root);
  rig.root.updateMatrixWorld(true);
  const hp = rig.head.getWorldPosition(new THREE.Vector3()),
    look = hp.clone().add(new THREE.Vector3(0, dy, 0));
  const cam = P.cam;
  cam.left = cam.bottom = -frame / 2;
  cam.right = cam.top = frame / 2;
  cam.updateProjectionMatrix();
  cam.position
    .copy(look)
    .add(new THREE.Vector3(0.1, 0.18, 1).normalize().multiplyScalar(20));
  cam.lookAt(look);
  P.r.render(P.scene, cam);
  const url = P.r.domElement.toDataURL("image/png");
  P.scene.remove(rig.root);
  rig.dispose();
  cache.set(ck, url);
  return url;
}
