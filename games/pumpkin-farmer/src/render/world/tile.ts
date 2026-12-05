// The diorama tile: vertex-coloured ground. Row strips remember their triangles so the patch can repaint them
// (bramble scrub before a row is cleared, darker soil after watering).
import * as THREE from "three";
import { PI, clamp, lerp, rng, VC } from "../kit.js";
import { ROWS, rowZ } from "../../sim/layout.js";
import { LAND_E, onRoad, pathDist } from "./terrain.js";
import { mazeStream } from "./maze.js";
import type { Stage } from "./stage.js";

const GRASS = [0x95a87f, 0x8da279, 0x9cae86, 0x889b73, 0xa3b38c, 0x90a57a];
const SCRUB = [0x6d7a52, 0x75804f, 0x68704a, 0x7b7a50, 0x707c56];

const inRowBand = (x: number, z: number) => {
  if (x <= ROWS.x0 || x >= ROWS.x1) return -1;
  const r = Math.round((z + 1) / 2);
  return r >= 0 && r < ROWS.count && Math.abs(z - rowZ(r)) < 0.6 ? r : -1;
};

function groundColor(
  r: typeof mazeStream,
  x: number,
  z: number,
  c: THREE.Color,
) {
  if (onRoad(x, z)) return c.setHex(r.rand() < 0.5 ? 0xb4a383 : 0xae9d7e);
  if (pathDist(x, z) < 0.62)
    return c.setHex(r.rand() < 0.5 ? 0xcdb894 : 0xc4ae89);
  if (x > -9.6 && x < 6.6 && z > -2.6 && z < 12.6) {
    const rz = Math.round((z + 1) / 2) * 2 - 1;
    return c.setHex(
      Math.abs(z - rz) < 0.6
        ? r.rand() < 0.5
          ? 0x7a5d43
          : 0x735740
        : r.rand() < 0.3
          ? 0x8fa078
          : 0x947658,
    );
  }
  if (x > 0 && x < 8.4 && z > -19.8 && z < -7.4)
    return c.setHex(r.rand() < 0.5 ? 0xb9aa7c : 0xb1a274);
  if (Math.hypot(x + 15.5, z - 9) < 3.0)
    return c.setHex(r.rand() < 0.5 ? 0xd6c49c : 0xcdbb93);
  if (x > -19.2 && x < -9.2 && z > -19.2 && z < -9)
    return c.setHex(r.rand() < 0.5 ? 0xb3ab98 : 0xaaa28f);
  if (x > -18.4 && x < -14.2 && z > 15.2 && z < 19.0)
    return c.setHex(r.rand() < 0.5 ? 0xb3ab98 : 0xaaa28f);
  c.setHex(r.pick(GRASS));
  if (r.rand() < 0.04) c.setHex(0xb8b07c);
  return c;
}

/** A plane with a slight roll over the open lawn, so it does not read as flat. */
function tileGeometry(r: typeof mazeStream) {
  const W = 20 + LAND_E,
    g = new THREE.PlaneGeometry(W, 40, Math.round(W * 2), 80);
  g.rotateX(-PI / 2);
  g.translate(-20 + W / 2, 0, 0);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    if (
      x > -19.9 &&
      x < LAND_E - 0.1 &&
      Math.abs(z) < 19.9 &&
      pathDist(x, z) > 0.8 &&
      !onRoad(x, z)
    )
      p.setY(i, r.rr(-0.035, 0.035));
  }
  const flat = g.toNonIndexed();
  g.dispose();
  return flat;
}

export function buildTile({ root }: Stage) {
  const r = mazeStream; // continues the maze stream, as the prototype did
  const rowTris = Array.from({ length: ROWS.count }, (): number[] => []);
  const geo = tileGeometry(r);
  const pos = geo.getAttribute("position"),
    cols = new Float32Array(pos.count * 3),
    c = new THREE.Color();
  const scrub = rng(4242),
    scrubCols = new Float32Array(pos.count * 3);
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3,
      cz = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    groundColor(r, cx, cz, c);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (t + k) * 3);
    const row = inRowBand(cx, cz);
    if (row >= 0) {
      rowTris[row]?.push(t);
      c.setHex(scrub.pick(SCRUB));
      for (let k = 0; k < 3; k++) scrubCols.set([c.r, c.g, c.b], (t + k) * 3);
    }
  }
  const groundBase = cols.slice(),
    groundCols = new THREE.BufferAttribute(cols, 3);
  geo.setAttribute("color", groundCols);
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, VC);
  ground.receiveShadow = true;
  root.add(ground);

  /** Repaint a row strip: mode 'soil' (tilled, darkened by wetness 0..1) or 'scrub' (overgrown). */
  function paintRow(row: number, mode: string, wet = 0) {
    const a = groundCols.array,
      k = lerp(1, 0.66, clamp(wet, 0, 1));
    for (const t of rowTris[row] ?? []) {
      for (let i = t * 3; i < t * 3 + 9; i++)
        a[i] =
          mode === "scrub" ? (scrubCols[i] ?? 0) : (groundBase[i] ?? 0) * k;
    }
    groundCols.needsUpdate = true;
  }
  return { paintRow };
}
