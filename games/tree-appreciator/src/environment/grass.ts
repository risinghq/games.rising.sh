import * as THREE from "three";
import { SEASONS } from "../data/index.js";
import { useU } from "../geometry/uniforms.js";
import { texGrass } from "../textures/scenery.js";
import type { Tree } from "../types.js";
import type { RNG } from "../util.js";
import { TAU, UP, V3 } from "../util.js";
import { type ClearZone, inClearZone } from "./clearZones.js";

/** Two crossed upright quads, one blade tuft. */
function tuftGeometry(): THREE.BufferGeometry {
  const P: number[] = [],
    U: number[] = [],
    N: number[] = [],
    I: number[] = [];
  for (let q = 0; q < 2; q++) {
    const a = (q * Math.PI) / 2,
      cx = Math.cos(a) * 0.5,
      cz = Math.sin(a) * 0.5,
      b = q * 4;
    P.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz);
    U.push(0, 0, 1, 0, 1, 1, 0, 1);
    N.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}

/** Tufts sway in the shared wind and are lit as if they faced straight up. */
function tuftMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: texGrass(),
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  (mat as THREE.Material & { alphaToCoverage: boolean }).alphaToCoverage = true;
  mat.onBeforeCompile = (shader) => {
    useU(shader, ["uTime", "uWind"]);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nuniform float uWind;",
      )
      .replace(
        "#include <defaultnormal_vertex>",
        "vec3 transformedNormal = normalMatrix * vec3(0.0, 1.0, 0.0);",
      )
      .replace(
        "#include <project_vertex>",
        `
          vec4 mvPosition = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
          #endif
          float sw = sin(uTime * 1.7 + mvPosition.x * 0.6 + mvPosition.z * 0.4) * (0.06 + uWind * 0.4) * uv.y;
          mvPosition.x += sw; mvPosition.z += sw * 0.5;
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;",
    );
  };
  mat.customProgramCacheKey = () => "ta-grass-v2";
  return mat;
}

const DENSE = 1150;
const SPARSE = 240;
/** Tufts grow from this far past the trunk out to `REACH` beyond that. */
const REACH = 12.5;

interface GrassPlan {
  tree: Tree;
  rng: RNG;
  /** Tuft colours, already blended with the fog. */
  palette: THREE.Color[];
  /** Nearest distance from the trunk where scenery may stand. */
  innerRadius: number;
  zones: readonly ClearZone[];
}

/** The tufts of the meadow around the tree, replanted for each level. */
export class Grass {
  private readonly geometry = tuftGeometry();
  private readonly material = tuftMaterial();
  private tufts: THREE.InstancedMesh | null = null;

  constructor(private readonly scene: THREE.Scene) {}

  plant(plan: GrassPlan): void {
    const { tree, rng: r, palette, innerRadius, zones } = plan;
    if (this.tufts) {
      this.scene.remove(this.tufts);
      this.tufts.dispose();
    }
    const sparse = !!SEASONS[tree.season].sparseGrass;
    const n = sparse ? SPARSE : DENSE;
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, n);
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      s = new V3(),
      p = new V3(),
      c = new THREE.Color();
    let planted = 0;
    for (let i = 0; i < n * 3 && planted < n; i++) {
      const a = r.range(0, TAU),
        d = innerRadius + REACH * Math.pow(r.next(), 1.2);
      p.set(Math.sin(a) * d, 0, Math.cos(a) * d);
      if (inClearZone(p, zones, 0)) continue;
      q.setFromAxisAngle(UP, r.range(0, TAU));
      const h = r.range(0.22, 0.5) * (sparse ? 0.8 : 1);
      s.set(h * r.range(0.8, 1.2), h, h * r.range(0.8, 1.2));
      mesh.setMatrixAt(planted, m.compose(p, q, s));
      mesh.setColorAt(
        planted,
        c
          .copy(palette[r.int(0, palette.length - 1)]!)
          .multiplyScalar(r.range(0.85, 1.12)),
      );
      planted++;
    }
    mesh.count = planted;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.tufts = mesh;
    this.scene.add(mesh);
  }
}
