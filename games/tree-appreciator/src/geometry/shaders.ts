import type * as THREE from "three";
import { TU, WIND_UNIFORMS, useU } from "./uniforms.js";

const GLSL_WIND = `
uniform float uTime; uniform float uGrow; uniform float uWind; uniform vec2 uWindDir; uniform float uTreeH; uniform float uFlutter;
vec3 windOffset(vec3 p) {
  float h = max(p.y, 0.0) / uTreeH;
  float s = sin(uTime * 0.9 + p.x * 0.35 + p.z * 0.2) * 0.65 + sin(uTime * 1.73 + p.y * 0.5 + p.z * 0.3) * 0.35;
  float s2 = sin(uTime * 1.27 + p.x * 0.21 - p.z * 0.33);
  return vec3(uWindDir.x, 0.0, uWindDir.y) * (uWind * h * h * s) + vec3(-uWindDir.y, 0.0, uWindDir.x) * (uWind * 0.35 * h * h * s2);
}
`;

const BARK_VERT_BEGIN = `
  float gg = clamp((uGrow - aT.x) / max(aT.y - aT.x, 0.0001), 0.0, 1.0);
  float thick = mix(0.3, 1.0, smoothstep(0.0, 0.92, uGrow));
  vec3 fullP = aCenter + (position - aCenter) * thick;
  vec3 transformed = mix(aPrev, fullP, gg);
  transformed += windOffset(transformed);
`;

const LEAF_VERT_BEGIN = `
  float lp = clamp((uGrow - aLeafT) / 0.1, 0.0, 1.0);
  float lq = lp - 1.0;
  float pop = 1.0 + 2.70158 * lq * lq * lq + 1.70158 * lq * lq;
  vec3 transformed = position * pop;
`;

const LEAF_VERT_PROJECT = `
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
    vec3 anchorP = instanceMatrix[3].xyz;
  #else
    vec3 anchorP = vec3(0.0);
  #endif
  float ph = dot(anchorP, vec3(3.1, 1.7, 2.3));
  vec3 windP = windOffset(anchorP);
  mvPosition.xyz += windP + aFluff * (position.y * uFlutter * sin(uTime * 4.2 + ph));
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
`;

const LEAF_NORMAL = `
  vec3 transformedNormal = normalMatrix * normalize(aFluff);
  #ifdef FLIP_SIDED
    transformedNormal = - transformedNormal;
  #endif
`;

const LEAF_WORLD_POS = `
  #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP )
    vec4 worldPosition = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      worldPosition = instanceMatrix * worldPosition;
    #endif
    worldPosition.xyz += windP;
    worldPosition = modelMatrix * worldPosition;
  #endif
`;

const LEAF_TRANSLUCENCY = `#include <emissivemap_fragment>
  {
    vec3 Vd = normalize( vViewPosition );
    float back = pow( max( dot( -Vd, uSunDirV ), 0.0 ), 3.0 );
    totalEmissiveRadiance += diffuseColor.rgb * uSunCol * back * uTransl;
  }`;

const LEAF_FLAT_NORMAL =
  "float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Bark grows ring by ring from the previous ring's position and sways with the wind. */
export function patchBark<M extends THREE.Material>(mat: M, key: string): M {
  mat.onBeforeCompile = (sh) => {
    useU(sh, WIND_UNIFORMS);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\n" +
          GLSL_WIND +
          "\nattribute vec3 aCenter;\nattribute vec3 aPrev;\nattribute vec2 aT;\n",
      )
      .replace("#include <begin_vertex>", BARK_VERT_BEGIN);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

interface LeafPatch {
  /** The depth pass casts shadows only: no normals, no light. */
  depth: boolean;
  /** Keep the mesh's own normals, as a fruit needs. */
  keepNormals?: boolean;
}

/** Leaf cards pop in as the tree grows, flutter, and glow when the sun is behind them. */
export function patchLeaf<M extends THREE.Material>(
  mat: M,
  key: string,
  { depth, keepNormals }: LeafPatch,
): M {
  mat.onBeforeCompile = (sh) => {
    useU(sh, WIND_UNIFORMS);
    sh.vertexShader = leafVertexShader(sh, depth, !keepNormals);
    if (!depth && !keepNormals) sh.fragmentShader = translucentFragment(sh);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

function leafVertexShader(
  sh: Shader,
  depth: boolean,
  fluffNormals: boolean,
): string {
  let vs = sh.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\n" +
        GLSL_WIND +
        "\nattribute float aLeafT;\nattribute vec3 aFluff;\n",
    )
    .replace("#include <begin_vertex>", LEAF_VERT_BEGIN)
    .replace("#include <project_vertex>", LEAF_VERT_PROJECT);
  if (depth) return vs;
  if (fluffNormals)
    vs = vs.replace("#include <defaultnormal_vertex>", LEAF_NORMAL);
  return vs.replace("#include <worldpos_vertex>", LEAF_WORLD_POS);
}

function translucentFragment(sh: Shader): string {
  sh.uniforms.uSunDirV = TU.uSunDirV;
  sh.uniforms.uSunCol = TU.uSunCol;
  sh.uniforms.uTransl = TU.uTransl;
  return sh.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform vec3 uSunDirV;\nuniform vec3 uSunCol;\nuniform float uTransl;\n",
    )
    .replace("#include <normal_fragment_begin>", LEAF_FLAT_NORMAL)
    .replace("#include <emissivemap_fragment>", LEAF_TRANSLUCENCY);
}
