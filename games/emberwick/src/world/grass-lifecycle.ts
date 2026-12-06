import * as THREE from "three";
import { R, makeRng, setR } from "../core/shared.js";
import { worldMat } from "../core/materials/world-material.js";
import { HC } from "../core/terrain/height-cache.js";
import { GRASS } from "./grass-state.js";
import { scene } from "./scene.js";
import { grassGeometry } from "./grass-geometry.js";
import { setBbx } from "./grass-rules.js";
import { flowerBlock, grassTile } from "./grass-scatter.js";
import { UG } from "../under/state.js";
import { SURF } from "../systems/underground.js";

export function buildGrass(scale = 1) {
  GRASS.scale = scale;
  GRASS.geo = grassGeometry();
  GRASS.mat = worldMat({ rough: 1 });
  const TS = 32,
    FS = 96;
  let total = 0;
  for (let tz = HC.z0; tz < HC.z1; tz += TS)
    for (let tx = HC.x0; tx < HC.x1; tx += TS) {
      const m = grassTile(tx, tz);
      if (m) {
        scene.add(m);
        GRASS.map.set(tx + "," + tz, m);
        total += m.count;
      }
    }
  // flowers: a few patches per 96 m block, in each region's own colours
  const fg = new THREE.IcosahedronGeometry(0.06, 0).toNonIndexed();
  fg.translate(0, 0.32, 0);
  const fp = new Float32Array(fg.attributes.position.count * 4);
  for (let i = 0; i < fg.attributes.position.count; i++) fp[i * 4 + 1] = 0.8;
  fg.setAttribute("pd", new THREE.BufferAttribute(fp, 4));
  fg.setAttribute(
    "color",
    new THREE.BufferAttribute(
      new Float32Array(fg.attributes.position.count * 3).fill(1),
      3,
    ),
  );
  fg.setAttribute(
    "uv",
    new THREE.BufferAttribute(
      new Float32Array(fg.attributes.position.count * 2),
      2,
    ),
  );
  GRASS.fgeo = fg;
  GRASS.fmat = worldMat();
  for (let tz = HC.z0; tz < HC.z1; tz += FS)
    for (let tx = HC.x0; tx < HC.x1; tx += FS) {
      const f = flowerBlock(tx, tz);
      if (f) {
        scene.add(f);
        GRASS.fmap.set(tx + "," + tz, f);
      }
    }
  GRASS.n = total;
  GRASS.tiles = GRASS.map.size;
}
// regrow the grass and flowers over a patch of ground (each tile from its own seed, so the rest stays put)
export function refreshGrass(x0: number, x1: number, z0: number, z1: number) {
  if (!GRASS.geo) return;
  setBbx(null);
  const redo = (
    map: Map<string, THREE.InstancedMesh>,
    S: number,
    make: (tx: number, tz: number) => THREE.InstancedMesh | null,
  ) => {
    for (let tz = HC.z0; tz < HC.z1; tz += S)
      for (let tx = HC.x0; tx < HC.x1; tx += S) {
        if (tx > x1 || tx + S < x0 || tz > z1 || tz + S < z0) continue;
        const k = tx + "," + tz,
          old = map.get(k);
        if (old) {
          scene.remove(old);
          const si = SURF.indexOf(old);
          if (si >= 0) SURF.splice(si, 1);
          old.dispose();
          map.delete(k);
        }
        const saved = R;
        setR(makeRng(((tx + 1000) * 7919 + (tz + 1000) * 104729 + S) >>> 0));
        let m = null;
        try {
          m = make(tx, tz);
        } finally {
          setR(saved);
        }
        if (m) {
          m.visible = !UG.surfHidden;
          scene.add(m);
          SURF.push(m);
          map.set(k, m);
        }
      }
  };
  redo(GRASS.map, 32, grassTile);
  redo(GRASS.fmap, 96, flowerBlock);
}
