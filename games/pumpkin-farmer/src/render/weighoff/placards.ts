import * as THREE from "three";
import { M, canvasTex, prepGeo, mergeGeometries } from "../kit.js";
import type { WeighoffEntry } from "../../sim/state.js";
import type { WeighoffCtx } from "./context.js";
import { PALLET, YAW } from "./constants.js";

const ATLAS_W = 512,
  ATLAS_H = 256,
  CELL_W = 128,
  CELL_H = 85,
  PER_ROW = 4;

// "est. 1,0??" on a placard: hundreds shown, the last two digits are always ?? (the hidden-weight motif)
function estShort(est: number) {
  const h = String(Math.floor(est / 100));
  return `est. ${h.length > 1 ? h.slice(0, -1) + "," + h.slice(-1) : h}??`;
}

/** One placard per entry, all on a single texture atlas and a single merged mesh. */
export function createPlacards({ root }: WeighoffCtx) {
  const atlas = canvasTex(ATLAS_W, ATLAS_H, () => {});
  const material = M(0xffffff, { map: atlas, flatShading: false });
  let mesh: THREE.Mesh | null = null;

  function paintAtlas(entries: WeighoffEntry[]) {
    const g = atlas.image.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, ATLAS_W, ATLAS_H);
    entries.forEach((e, i) => {
      const x = (i % PER_ROW) * CELL_W,
        y = Math.floor(i / PER_ROW) * CELL_H;
      g.fillStyle = e.you ? "#d9782d" : "#f4efe4";
      g.fillRect(x + 2, y + 2, 124, 81);
      g.strokeStyle = "#3f4c43";
      g.lineWidth = 4;
      g.strokeRect(x + 4, y + 4, 120, 77);
      g.fillStyle = e.you ? "#fff" : "#2f3a35";
      g.textAlign = "center";
      g.font = "800 17px system-ui, sans-serif";
      g.fillText(
        (e.you ? e.grower : (e.grower.split(" ").pop() ?? ""))
          .toUpperCase()
          .slice(0, 12),
        x + 64,
        y + 27,
      );
      g.font = "italic 600 13px Georgia, serif";
      g.fillText(`'${e.name}'`.slice(0, 18), x + 64, y + 47);
      g.font = "800 17px ui-monospace, Menlo, monospace";
      g.fillText(
        e.gag ? "est. 1 (one)" : e.est ? estShort(e.est) : "won't say",
        x + 64,
        y + 70,
      );
    });
    atlas.needsUpdate = true;
  }

  function buildMesh(entries: WeighoffEntry[]) {
    mesh?.geometry.dispose();
    if (mesh) root.remove(mesh);
    const geos: THREE.BufferGeometry[] = [],
      m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.25, YAW, 0, "YXZ"),
      );
    entries.forEach((e, i) => {
      const p = PALLET(e.pallet),
        plane = new THREE.PlaneGeometry(1.25, 0.83),
        uv = plane.attributes.uv;
      if (!uv) {
        plane.dispose();
        return;
      }
      const u0 = (i % PER_ROW) / PER_ROW,
        v1 = 1 - (Math.floor(i / PER_ROW) * CELL_H) / ATLAS_H,
        v0 = v1 - 83 / ATLAS_H;
      for (let k = 0; k < uv.count; k++)
        uv.setXY(
          k,
          u0 + uv.getX(k) * 0.25 - 0.002 * (uv.getX(k) - 0.5),
          v0 + uv.getY(k) * (v1 - v0),
        );
      geos.push(
        prepGeo(
          plane,
          m4.compose(
            new THREE.Vector3(p.x + 1.05, 1.05, p.z + 1.0),
            q,
            new THREE.Vector3(1, 1, 1),
          ),
        ),
      );
      plane.dispose();
    });
    const merged = mergeGeometries(geos);
    if (merged) {
      mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = false;
      root.add(mesh);
    }
    geos.forEach((g) => g.dispose());
  }

  return {
    /** Redraws the atlas and the mesh for a field of entries, in pallet order. */
    build(entries: WeighoffEntry[]) {
      const byPallet = entries.slice().sort((a, b) => a.pallet - b.pallet);
      paintAtlas(byPallet);
      buildMesh(byPallet);
    },
    show(on: boolean) {
      if (mesh) mesh.visible = on;
    },
  };
}
