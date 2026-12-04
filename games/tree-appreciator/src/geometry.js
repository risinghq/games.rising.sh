import * as THREE from "three";
import { perpBasis } from "./skeleton.js";
import { texBark, texBlossom, texLeafCluster, texStrand } from "./textures.js";
import { RNG, TAU, UP, V3, clamp, lerp, lin, smooth } from "./util.js";

/* ============================================================
   Geometry + materials. Both twins share one set of uniforms,
   so wind, growth and flutter are identical in both views.
   ============================================================ */
export const TU = {
  uTime: { value: 0 },
  uGrow: { value: 0 },
  uWind: { value: 0.14 },
  uWindDir: { value: new THREE.Vector2(0.86, 0.5) },
  uTreeH: { value: 9 },
  uFlutter: { value: 0.05 },
  uSunDirV: { value: new V3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uTransl: { value: 0.6 },
};
const GLSL_WIND = `
uniform float uTime; uniform float uGrow; uniform float uWind; uniform vec2 uWindDir; uniform float uTreeH; uniform float uFlutter;
vec3 windOffset(vec3 p) {
  float h = max(p.y, 0.0) / uTreeH;
  float s = sin(uTime * 0.9 + p.x * 0.35 + p.z * 0.2) * 0.65 + sin(uTime * 1.73 + p.y * 0.5 + p.z * 0.3) * 0.35;
  float s2 = sin(uTime * 1.27 + p.x * 0.21 - p.z * 0.33);
  return vec3(uWindDir.x, 0.0, uWindDir.y) * (uWind * h * h * s) + vec3(-uWindDir.y, 0.0, uWindDir.x) * (uWind * 0.35 * h * h * s2);
}
`;
export function windOffsetJS(p, out) {
  const t = TU.uTime.value,
    W = TU.uWind.value,
    d = TU.uWindDir.value;
  const h = Math.max(p.y, 0) / TU.uTreeH.value;
  const s =
    Math.sin(t * 0.9 + p.x * 0.35 + p.z * 0.2) * 0.65 +
    Math.sin(t * 1.73 + p.y * 0.5 + p.z * 0.3) * 0.35;
  const s2 = Math.sin(t * 1.27 + p.x * 0.21 - p.z * 0.33);
  const a = W * h * h * s,
    b = W * 0.35 * h * h * s2;
  return out.set(d.x * a - d.y * b, 0, d.y * a + d.x * b);
}
export function useU(sh, names) {
  for (const n of names) sh.uniforms[n] = TU[n];
}
const WIND_U = ["uTime", "uGrow", "uWind", "uWindDir", "uTreeH", "uFlutter"];

function patchBark(mat, key) {
  mat.onBeforeCompile = (sh) => {
    useU(sh, WIND_U);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\n" +
          GLSL_WIND +
          "\nattribute vec3 aCenter;\nattribute vec3 aPrev;\nattribute vec2 aT;\n",
      )
      .replace(
        "#include <begin_vertex>",
        `
        float gg = clamp((uGrow - aT.x) / max(aT.y - aT.x, 0.0001), 0.0, 1.0);
        float thick = mix(0.3, 1.0, smoothstep(0.0, 0.92, uGrow));
        vec3 fullP = aCenter + (position - aCenter) * thick;
        vec3 transformed = mix(aPrev, fullP, gg);
        transformed += windOffset(transformed);
      `,
      );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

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
function patchLeaf(mat, key, isDepth, opts = {}) {
  mat.onBeforeCompile = (sh) => {
    useU(sh, WIND_U);
    let vs = sh.vertexShader.replace(
      "#include <common>",
      "#include <common>\n" +
        GLSL_WIND +
        "\nattribute float aLeafT;\nattribute vec3 aFluff;\n",
    );
    vs = vs
      .replace("#include <begin_vertex>", LEAF_VERT_BEGIN)
      .replace("#include <project_vertex>", LEAF_VERT_PROJECT);
    if (!isDepth) {
      if (!opts.keepNormals) {
        vs = vs.replace(
          "#include <defaultnormal_vertex>",
          `
          vec3 transformedNormal = normalMatrix * normalize(aFluff);
          #ifdef FLIP_SIDED
            transformedNormal = - transformedNormal;
          #endif
        `,
        );
      }
      vs = vs.replace(
        "#include <worldpos_vertex>",
        `
        #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP )
          vec4 worldPosition = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            worldPosition = instanceMatrix * worldPosition;
          #endif
          worldPosition.xyz += windP;
          worldPosition = modelMatrix * worldPosition;
        #endif
      `,
      );
      if (!opts.keepNormals) {
        sh.uniforms.uSunDirV = TU.uSunDirV;
        sh.uniforms.uSunCol = TU.uSunCol;
        sh.uniforms.uTransl = TU.uTransl;
        let fs = sh.fragmentShader.replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uSunDirV;\nuniform vec3 uSunCol;\nuniform float uTransl;\n",
        );
        fs = fs.replace(
          "#include <normal_fragment_begin>",
          "float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 geometryNormal = normal;",
        );
        fs = fs.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          {
            vec3 Vd = normalize( vViewPosition );
            float back = pow( max( dot( -Vd, uSunDirV ), 0.0 ), 3.0 );
            totalEmissiveRadiance += diffuseColor.rgb * uSunCol * back * uTransl;
          }`,
        );
        sh.fragmentShader = fs;
      }
    }
    sh.vertexShader = vs;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/* ---------- material caches ---------- */
export const MATS = {};
function barkMaterial(texKey) {
  const k = "bark:" + texKey;
  if (MATS[k]) return MATS[k];
  const tex = texBark(texKey);
  const m = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.9,
    vertexColors: true,
    roughness: 0.93,
    metalness: 0,
  });
  patchBark(m, "ta-bark-v1");
  return (MATS[k] = m);
}
function barkDepthMaterial() {
  if (MATS.barkDepth) return MATS.barkDepth;
  const m = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  patchBark(m, "ta-bark-depth-v1");
  return (MATS.barkDepth = m);
}
function leafMaterial(tex, key, glow) {
  const k = "leaf:" + key;
  if (MATS[k]) return MATS[k];
  const m = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0,
  });
  if (glow) {
    m.emissiveMap = tex;
    m.emissive = new THREE.Color(glow, glow, glow);
  }
  m.alphaToCoverage = true;
  patchLeaf(m, "ta-leaf-v1", false);
  return (MATS[k] = m);
}
function leafDepthMaterial(tex, key) {
  const k = "leafD:" + key;
  if (MATS[k]) return MATS[k];
  const m = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.42,
  });
  patchLeaf(m, "ta-leaf-depth-v1", true);
  return (MATS[k] = m);
}
function fruitMaterial() {
  if (MATS.fruit) return MATS.fruit;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.0 });
  patchLeaf(m, "ta-fruit-v1", false, { keepNormals: true });
  return (MATS.fruit = m);
}
function fruitDepthMaterial() {
  if (MATS.fruitD) return MATS.fruitD;
  const m = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  patchLeaf(m, "ta-leaf-depth-v1", true);
  return (MATS.fruitD = m);
}

/* ---------- branch tubes ---------- */
function radialFor(T, b) {
  if (b.level === 0)
    return b.forkDepth
      ? Math.max(8, T.spec.trunk.radial - 2)
      : T.spec.trunk.radial;
  const P = T.spec.levels[b.level - 1];
  return (P && P.radial) || 4;
}
function buildBranchGeometry(T) {
  const spec = T.spec,
    list = T.branches.filter((b) => !b.gone);
  let nv = 0,
    ni = 0;
  for (const b of list) {
    const R = b.isRoot ? 7 : radialFor(T, b),
      rings = b.pts.length;
    nv += rings * (R + 1);
    ni += (rings - 1) * R * 6;
    if (b.snapped) {
      nv += R + 1;
      ni += R * 3;
    }
  }
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    uv = new Float32Array(nv * 2),
    col = new Float32Array(nv * 3);
  const cen = new Float32Array(nv * 3),
    prv = new Float32Array(nv * 3),
    tt = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vi = 0,
    ii = 0;
  const barkC = lin(spec.bark.color),
    twigC = lin(spec.bark.twig),
    snowC = lin("#f3f6fa"),
    stubC = lin("#d9c49d"),
    darkC = lin("#3b3129");
  const winter = T.season === "winter";
  const Tg = new V3(),
    N = new V3(),
    B = new V3(),
    Np = new V3(),
    axis = new V3(),
    dir = new V3(),
    c = new THREE.Color();
  for (const b of list) {
    const R = b.isRoot ? 7 : radialFor(T, b),
      rings = b.pts.length;
    const r0 = b.rads[0];
    const around = Math.max(1, Math.round((r0 * TAU) / 1.05));
    const hv = new RNG(b.seed ^ 0xabcdef).range(0.9, 1.1);
    let tmix =
      b.level === 0
        ? 0
        : b.level === 1
          ? T.specKey === "birch"
            ? 0.15
            : 0.25
          : b.level === 2
            ? 0.7
            : 1;
    if (b.isRoot) tmix = 0.1;
    const base = c.copy(barkC).lerp(twigC, tmix).multiplyScalar(hv).clone();
    let vAcc = 0;
    const startV = vi;
    for (let i = 0; i < rings; i++) {
      const p = b.pts[i];
      if (i === 0) Tg.copy(b.pts[1]).sub(b.pts[0]).normalize();
      else if (i === rings - 1)
        Tg.copy(b.pts[i])
          .sub(b.pts[i - 1])
          .normalize();
      else
        Tg.copy(b.pts[i + 1])
          .sub(b.pts[i - 1])
          .normalize();
      if (i === 0) perpBasis(Tg, N, B);
      else {
        // parallel transport of the frame along the spine
        axis.crossVectors(Np, Tg);
        const sl = axis.length();
        if (sl > 1e-6) {
          const ang = Math.atan2(sl, Np.dot(Tg));
          N.applyAxisAngle(axis.multiplyScalar(1 / sl), ang);
        }
        N.addScaledVector(Tg, -N.dot(Tg)).normalize();
        B.crossVectors(Tg, N).normalize();
      }
      Np.copy(Tg);
      if (i > 0) vAcc += b.pts[i].distanceTo(b.pts[i - 1]);
      const r = b.rads[i];
      const time = b.ringT ? b.ringT[i] : lerp(b.t0, b.t1, i / (rings - 1));
      const ptime =
        i === 0
          ? time - 0.004
          : b.ringT
            ? b.ringT[i - 1]
            : lerp(b.t0, b.t1, (i - 1) / (rings - 1));
      const pc = i === 0 ? p : b.pts[i - 1];
      for (let j = 0; j <= R; j++) {
        const a = (j / R) * TAU,
          ca = Math.cos(a),
          sa = Math.sin(a);
        const nx = N.x * ca + B.x * sa,
          ny = N.y * ca + B.y * sa,
          nz = N.z * ca + B.z * sa;
        pos[vi * 3] = p.x + nx * r;
        pos[vi * 3 + 1] = p.y + ny * r;
        pos[vi * 3 + 2] = p.z + nz * r;
        nor[vi * 3] = nx;
        nor[vi * 3 + 1] = ny;
        nor[vi * 3 + 2] = nz;
        uv[vi * 2] = (j / R) * around;
        uv[vi * 2 + 1] = vAcc / 1.6;
        let cr = base.r,
          cg = base.g,
          cb = base.b;
        const groundK =
          b.level === 0 && !b.forkDepth
            ? 0.72 + 0.28 * smooth(0.0, 1.1, p.y)
            : 1;
        cr *= groundK;
        cg *= groundK;
        cb *= groundK;
        if (b.isRoot) {
          cr *= 0.85;
          cg *= 0.85;
          cb *= 0.85;
        }
        if (winter && !b.noSnow) {
          const sk =
            smooth(0.18, 0.62, ny) *
            (b.level >= 3 ? 0.6 : 1) *
            (p.y > 0.4 ? 1 : 0);
          cr = lerp(cr, snowC.r, sk);
          cg = lerp(cg, snowC.g, sk);
          cb = lerp(cb, snowC.b, sk);
        }
        col[vi * 3] = cr;
        col[vi * 3 + 1] = cg;
        col[vi * 3 + 2] = cb;
        cen[vi * 3] = p.x;
        cen[vi * 3 + 1] = p.y;
        cen[vi * 3 + 2] = p.z;
        prv[vi * 3] = pc.x;
        prv[vi * 3 + 1] = pc.y;
        prv[vi * 3 + 2] = pc.z;
        tt[vi * 2] = ptime;
        tt[vi * 2 + 1] = time;
        vi++;
      }
    }
    for (let i = 0; i < rings - 1; i++) {
      for (let j = 0; j < R; j++) {
        const a = startV + i * (R + 1) + j,
          bb = a + R + 1;
        idx[ii++] = a;
        idx[ii++] = a + 1;
        idx[ii++] = bb;
        idx[ii++] = a + 1;
        idx[ii++] = bb + 1;
        idx[ii++] = bb;
      }
    }
    if (b.snapped) {
      const last = rings - 1,
        p = b.pts[last],
        ringStart = startV + last * (R + 1);
      const time = b.ringT ? b.ringT[last] : b.t1,
        ptime = b.ringT ? b.ringT[last - 1] : b.t1;
      const centerV = vi;
      const put = (x, y, z, cc) => {
        pos[vi * 3] = x;
        pos[vi * 3 + 1] = y;
        pos[vi * 3 + 2] = z;
        nor[vi * 3] = Tg.x;
        nor[vi * 3 + 1] = Tg.y;
        nor[vi * 3 + 2] = Tg.z;
        uv[vi * 2] = 0.5;
        uv[vi * 2 + 1] = 0.5;
        col[vi * 3] = cc.r;
        col[vi * 3 + 1] = cc.g;
        col[vi * 3 + 2] = cc.b;
        cen[vi * 3] = p.x;
        cen[vi * 3 + 1] = p.y;
        cen[vi * 3 + 2] = p.z;
        const pc = b.pts[last - 1];
        prv[vi * 3] = pc.x;
        prv[vi * 3 + 1] = pc.y;
        prv[vi * 3 + 2] = pc.z;
        tt[vi * 2] = ptime;
        tt[vi * 2 + 1] = time;
        vi++;
      };
      put(
        p.x + Tg.x * b.rads[last] * 0.25,
        p.y + Tg.y * b.rads[last] * 0.25,
        p.z + Tg.z * b.rads[last] * 0.25,
        stubC,
      );
      for (let j = 0; j < R; j++) {
        const k = ringStart + j;
        put(
          pos[k * 3],
          pos[k * 3 + 1],
          pos[k * 3 + 2],
          j % 2 ? stubC : c.copy(stubC).lerp(darkC, 0.25),
        );
      }
      for (let j = 0; j < R; j++) {
        idx[ii++] = centerV;
        idx[ii++] = centerV + 1 + j;
        idx[ii++] = centerV + 1 + ((j + 1) % R);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aCenter", new THREE.BufferAttribute(cen, 3));
  g.setAttribute("aPrev", new THREE.BufferAttribute(prv, 3));
  g.setAttribute("aT", new THREE.BufferAttribute(tt, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/* ---------- leaf cards ---------- */
const XAX = new V3(1, 0, 0);
export function leafPaletteFor(T) {
  const P = T.spec.palette;
  return P[T.season] || P.evergreen || P.summer || P.dry || Object.values(P)[0];
}
function buildLeafMesh(T, leaves, tex, matKey, colorFn, aspect, sizeMul, glow) {
  const n = leaves.length;
  if (!n) return null;
  const geo = new THREE.PlaneGeometry(aspect, 1);
  geo.translate(0, 0.5, 0);
  const aLeafT = new Float32Array(n),
    aFluff = new Float32Array(n * 3);
  const mesh = new THREE.InstancedMesh(geo, leafMaterial(tex, matKey, glow), n);
  const m = new THREE.Matrix4(),
    X = new V3(),
    Y = new V3(),
    Z = new V3(),
    c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const l = leaves[i];
    Y.copy(l.up).normalize();
    if (l.flat) {
      X.set(-Y.z, 0, Y.x);
      if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
      X.normalize();
    } else {
      X.crossVectors(Math.abs(Y.y) < 0.95 ? UP : XAX, Y).normalize();
    }
    Z.crossVectors(X, Y).normalize();
    const sp = l.spin,
      cs = Math.cos(sp),
      sn = Math.sin(sp);
    const X2 = X.clone().multiplyScalar(cs).addScaledVector(Z, sn).normalize();
    Z.crossVectors(X2, Y).normalize();
    const s = l.s * sizeMul;
    m.makeBasis(
      X2.multiplyScalar(s),
      Y.clone().multiplyScalar(s),
      Z.multiplyScalar(s),
    );
    m.setPosition(l.p);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colorFn(l, c, Z));
    aLeafT[i] = l.lt;
    aFluff[i * 3] = l.fluff.x;
    aFluff[i * 3 + 1] = l.fluff.y;
    aFluff[i * 3 + 2] = l.fluff.z;
  }
  geo.setAttribute("aLeafT", new THREE.InstancedBufferAttribute(aLeafT, 1));
  geo.setAttribute("aFluff", new THREE.InstancedBufferAttribute(aFluff, 3));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = leafDepthMaterial(tex, matKey);
  return mesh;
}

let _appleGeo = null;
function appleGeometry() {
  if (_appleGeo) return _appleGeo;
  const g = new THREE.SphereGeometry(1, 14, 10),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const rr = x * x + z * z;
    y *= 0.9;
    if (y > 0) y -= 0.28 * Math.exp(-rr * 7);
    else y += 0.12 * Math.exp(-rr * 9);
    p.setXYZ(i, x * 1.02, y, z * 1.02);
  }
  g.computeVertexNormals();
  return (_appleGeo = g);
}
function buildFruitMesh(T) {
  const fr = T.fruits.filter((f) => !f.gone);
  if (!fr.length) return null;
  const geo = appleGeometry().clone();
  const n = fr.length,
    aLeafT = new Float32Array(n),
    aFluff = new Float32Array(n * 3);
  const mesh = new THREE.InstancedMesh(geo, fruitMaterial(), n);
  const m = new THREE.Matrix4(),
    c = new THREE.Color();
  fr.forEach((f, i) => {
    m.makeScale(f.s, f.s, f.s);
    m.setPosition(f.p);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(
      i,
      c.copy(lin(f.color || T.fruitPalette[f.ci % T.fruitPalette.length])),
    );
    aLeafT[i] = f.t;
    aFluff[i * 3 + 1] = 1;
  });
  geo.setAttribute("aLeafT", new THREE.InstancedBufferAttribute(aLeafT, 1));
  geo.setAttribute("aFluff", new THREE.InstancedBufferAttribute(aFluff, 3));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = fruitDepthMaterial();
  return mesh;
}

/* ---------- whole tree ---------- */
export function buildTreeObject(T) {
  const group = new THREE.Group();
  const bark = new THREE.Mesh(
    buildBranchGeometry(T),
    barkMaterial(T.spec.bark.tex),
  );
  bark.castShadow = true;
  bark.receiveShadow = true;
  bark.frustumCulled = false;
  bark.customDepthMaterial = barkDepthMaterial();
  group.add(bark);
  const leaves = T.leaves.filter((l) => !l.gone);
  const pal = leafPaletteFor(T).map((h) => lin(h));
  const snowC = lin("#f2f5f9");
  const winter = T.season === "winter";
  const leafColor = (l, c, Z) => {
    const ov = l.override ? l.override.map((h) => lin(h)) : null;
    const P = ov || pal;
    c.copy(P[l.ci % P.length])
      .multiplyScalar(0.9 + 0.1 * l.cj)
      .multiplyScalar(l.ao);
    if (winter && !l.noSnow) {
      const k =
        smooth(0.45, 0.92, Math.abs(Z ? Z.y : 0.5)) *
        (0.3 + 0.4 * smooth(-0.2, 0.9, l.fluff.y)) *
        (0.7 + 0.3 * l.cj);
      c.lerp(snowC, clamp(k, 0, 0.72));
    }
    return c;
  };
  const bloomColor = (l, c) =>
    c
      .setRGB(1, 1, 1)
      .multiplyScalar((0.94 + 0.06 * l.cj) * lerp(1, l.ao, 0.55));
  const LV = T.spec.leaves;
  const texLeaf = LV.tex === "strand" ? texStrand() : texLeafCluster(LV.tex);
  const plain = leaves.filter((l) => !l.tex),
    bloom = leaves.filter((l) => l.tex);
  const lm = buildLeafMesh(
    T,
    plain,
    texLeaf,
    LV.tex,
    leafColor,
    LV.aspect || 1,
    1,
  );
  if (lm) group.add(lm);
  const bl = T.bloom || T.forceBloom;
  if (bloom.length && bl) {
    const bm = buildLeafMesh(
      T,
      bloom,
      texBlossom(bl.tex),
      "bloom-" + bl.tex,
      bloomColor,
      1,
      bl.size || 1,
      0.2,
    );
    if (bm) group.add(bm);
  }
  const fm = buildFruitMesh(T);
  if (fm) group.add(fm);
  group.userData.decor = [];
  return group;
}
export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
  });
}
