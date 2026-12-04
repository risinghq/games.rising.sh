import * as THREE from "three";
import { texBlossom } from "../textures/blossom.js";
import { texLeafCluster, texStrand } from "../textures/foliage.js";
import type { Tree } from "../types.js";
import { clamp, lerp, lin, smooth } from "../util.js";
import { buildBranchGeometry } from "./branches.js";
import { buildFruitMesh } from "./fruit.js";
import { type LeafColor, buildLeafMesh, leafPaletteFor } from "./leaves.js";
import { barkDepthMaterial, barkMaterial } from "./materials.js";

const SNOW = lin("#f2f5f9");

/** Foliage colour from the season's palette, dusted with snow on upward-facing cards in winter. */
function foliageColor(T: Tree): LeafColor {
  const palette = leafPaletteFor(T).map((h) => lin(h));
  const winter = T.season === "winter";
  return (l, out, facing) => {
    const P = l.override ? l.override.map((h) => lin(h)) : palette;
    out
      .copy(P[l.ci % P.length]!)
      .multiplyScalar(0.9 + 0.1 * l.cj)
      .multiplyScalar(l.ao);
    if (winter && !l.noSnow) {
      const k =
        smooth(0.45, 0.92, Math.abs(facing.y)) *
        (0.3 + 0.4 * smooth(-0.2, 0.9, l.fluff.y)) *
        (0.7 + 0.3 * l.cj);
      out.lerp(SNOW, clamp(k, 0, 0.72));
    }
    return out;
  };
}

const blossomColor: LeafColor = (l, out) =>
  out
    .setRGB(1, 1, 1)
    .multiplyScalar((0.94 + 0.06 * l.cj) * lerp(1, l.ao, 0.55));

function buildBark(T: Tree): THREE.Mesh {
  const bark = new THREE.Mesh(
    buildBranchGeometry(T),
    barkMaterial(T.spec.bark.tex),
  );
  bark.castShadow = true;
  bark.receiveShadow = true;
  bark.frustumCulled = false;
  bark.customDepthMaterial = barkDepthMaterial();
  return bark;
}

/** The meshes of one grown tree: bark, foliage, blossom and fruit. */
export function buildTreeObject(T: Tree): THREE.Group {
  const group = new THREE.Group();
  group.add(buildBark(T));
  const leaves = T.leaves.filter((l) => !l.gone);
  const spec = T.spec.leaves;
  const foliage = buildLeafMesh(
    leaves.filter((l) => !l.tex),
    {
      tex: spec.tex === "strand" ? texStrand() : texLeafCluster(spec.tex),
      key: spec.tex,
      color: foliageColor(T),
      aspect: spec.aspect || 1,
      scale: 1,
    },
  );
  if (foliage) group.add(foliage);
  const blossom = T.bloom || T.forceBloom;
  const petals = leaves.filter((l) => l.tex);
  if (petals.length && blossom) {
    const mesh = buildLeafMesh(petals, {
      tex: texBlossom(blossom.tex),
      key: "bloom-" + blossom.tex,
      color: blossomColor,
      aspect: 1,
      scale: blossom.size || 1,
      glow: 0.2,
    });
    if (mesh) group.add(mesh);
  }
  const fruit = buildFruitMesh(T);
  if (fruit) group.add(fruit);
  group.userData.decor = [];
  return group;
}

export function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const geometry = (o as THREE.Mesh).geometry;
    if (geometry && !geometry.userData.shared) geometry.dispose();
  });
}
