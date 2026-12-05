// Pumpkin geometry, its far-off twins, and the varieties' look.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// Round silhouettes with soft ribs (the prototype's latest, rounder pumpkins).
export function pumpkinGeo({
  ribs = 8,
  ws = 32,
  hs = 14,
  squash = 0.8,
  groove = 0.1,
  wart = 0,
} = {}) {
  const g = new THREE.SphereGeometry(1, ws, hs),
    p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const h = Math.hypot(x, z),
      a = Math.atan2(z, x);
    const k = 1 - groove * (0.5 - 0.5 * Math.cos(a * ribs));
    x *= k;
    z *= k;
    y *= squash;
    if (y > 0) y -= 0.28 * squash * Math.pow(1 - h, 3);
    else y += 0.15 * squash * Math.pow(1 - h, 3);
    if (wart) {
      const w =
        Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) %
        1;
      if (w > 0.62 && h > 0.25) {
        const f = 1 + wart * (w - 0.62) * 2.6;
        x *= f;
        y *= f;
        z *= f;
      }
    }
    p.setXYZ(i, x, y, z);
  }
  g.translate(0, 0.85 * squash, 0);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const sm = mergeVertices(g); // weld the seam so smooth normals have no crease
  sm.computeVertexNormals();
  sm.userData.top = 1.57 * squash;
  sm.userData.shared = true;
  return sm;
}
export const PG = pumpkinGeo();
export const PG_WART = pumpkinGeo({ ws: 32, hs: 16, wart: 0.22, groove: 0.06 });
// Their far-off twins (224 / 256 triangles, not 832 / 960): a field of pumpkins seen from the Home view is ~70
// pumpkins a few pixels across, each drawn twice (the shadow pass too). The instanced fields swap to these while a
// pumpkin is under ~15 px (lodFar) and back as you zoom in; the silhouette at that size is the same.
export const PG_LO = pumpkinGeo({ ws: 16, hs: 8 });
export const PG_WART_LO = pumpkinGeo({
  ws: 16,
  hs: 9,
  wart: 0.22,
  groove: 0.06,
});
// Far or near for one view, with a little hysteresis so a pinch at the threshold doesn't flicker. ppu: screen px per
// world unit (K.cam.pxPerUnit; Infinity in Stroll and swoops, where things come close).
export function lodFar(st: { far?: boolean }, ppu: number) {
  st.far = st.far ? ppu < 28 : ppu < 22;
  return st.far;
}
export const STEM = new THREE.CylinderGeometry(0.06, 0.1, 0.32, 5).translate(
  0,
  0.12,
  0,
);
STEM.userData.shared = true;
// The six varieties prototype 1 renders (design §4). green: unripe fruit colours.
export const VARIETY = {
  classic: {
    geo: PG,
    cols: [0xd8762c, 0xe0843a, 0xcf6c28],
    s: [0.34, 0.42],
    sy: 1,
  },
  white: { geo: PG, cols: [0xebe4d2, 0xe2dccb], s: [0.3, 0.36], sy: 0.95 },
  blue: { geo: PG, cols: [0x93a7a6, 0x8a9e9f], s: [0.36, 0.42], sy: 0.78 },
  mini: {
    geo: PG,
    cols: [0xe6913f, 0xeaa04a, 0xf0e7d6],
    s: [0.13, 0.17],
    sy: 1,
  },
  cinderella: { geo: PG, cols: [0xc4532a, 0xcc5f30], s: [0.38, 0.44], sy: 0.7 },
  warty: {
    geo: PG_WART,
    cols: [0xc8a24c, 0xbfa24f, 0xd28a3a],
    s: [0.3, 0.36],
    sy: 1,
  },
} satisfies Record<
  string,
  { geo: THREE.BufferGeometry; cols: number[]; s: [number, number]; sy: number }
>;
export const GREENS = [0x6f8a4a, 0x7d9550, 0x637f43];
