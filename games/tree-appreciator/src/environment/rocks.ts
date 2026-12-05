import * as THREE from "three";
import { MATS } from "../geometry/materials.js";
import type { Season } from "../types.js";
import type { RNG } from "../util.js";
import { TAU, V3, lin } from "../util.js";
import { type ClearZone, inClearZone } from "./clearZones.js";

const ROCK_COLORS: Partial<Record<Season, string>> = {
  winter: "#9aa0a8",
  dry: "#a08a6e",
};
const DEFAULT_ROCK = "#8d8a82";

function rockMaterial(season: Season): THREE.MeshStandardMaterial {
  const mat = (MATS.rock ??= new THREE.MeshStandardMaterial({
    roughness: 0.95,
    flatShading: true,
  })) as THREE.MeshStandardMaterial;
  mat.color.copy(lin(ROCK_COLORS[season] ?? DEFAULT_ROCK));
  return mat;
}

/** A dodecahedron squashed and jittered into a boulder. */
function boulderGeometry(r: RNG): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1, 0),
    pos = geo.attributes.position!;
  for (let j = 0; j < pos.count; j++)
    pos.setXYZ(
      j,
      pos.getX(j) * r.range(0.8, 1.2),
      pos.getY(j) * r.range(0.5, 0.8),
      pos.getZ(j) * r.range(0.8, 1.2),
    );
  geo.computeVertexNormals();
  return geo;
}

/** Up to seven boulders scattered around the tree, replaced for each level. */
export class Rocks {
  private readonly group = new THREE.Group();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  scatter(
    season: Season,
    r: RNG,
    innerRadius: number,
    zones: readonly ClearZone[],
  ): void {
    for (const rock of this.group.children as THREE.Mesh[])
      rock.geometry.dispose();
    this.group.clear();
    const material = rockMaterial(season);
    const p = new V3();
    for (let i = 0; i < 7; i++) {
      const a = r.range(0, TAU),
        d = innerRadius + r.range(2.5, 11);
      p.set(Math.sin(a) * d, 0, Math.cos(a) * d);
      if (inClearZone(p, zones, 0.6)) continue;
      const rock = new THREE.Mesh(boulderGeometry(r), material);
      const size = r.range(0.18, 0.5);
      rock.scale.setScalar(size);
      rock.position.set(p.x, size * 0.2, p.z);
      rock.rotation.set(r.range(0, 1), r.range(0, 6), 0);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.group.add(rock);
    }
  }
}
