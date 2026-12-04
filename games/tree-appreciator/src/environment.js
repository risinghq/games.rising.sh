import * as THREE from "three";
import { MOODS, SEASONS } from "./data.js";
import { MATS } from "./geometry/materials.js";
import { TU, useU } from "./geometry/uniforms.js";
import { makeCanvas, toTex } from "./textures/canvas.js";
import {
  texGrass,
  texGround,
  texLeafSprite,
  texPetal,
  texSoftDot,
  texSparkle,
} from "./textures/scenery.js";
import { DEG, RNG, TAU, UP, V3, easeInOut, fbm1, lerp, lin } from "./util.js";

/* ============================================================
   Environment: sky, ground, hills, grass, light, weather.
   Shared by both views, so it can never be a "difference".
   ============================================================ */
const SKY_VS = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FS = `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uBot; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uCloudCol;
uniform float uClouds; uniform float uStars; uniform float uTime; uniform float uMoon; uniform float uGlow;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col;
  if (h > 0.0) {
    col = mix(uHor, uMid, pow(clamp(h / 0.2, 0.0, 1.0), 0.8));
    col = mix(col, uTop, smoothstep(0.12, 0.65, h));
  } else {
    col = mix(uHor, uBot, clamp(-h * 5.0, 0.0, 1.0));
  }
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 5.0) * 0.32 + pow(sd, 40.0) * 0.45) * uGlow;
  if (uClouds > 0.0 && h > -0.03) {
    vec2 uv = d.xz / (h + 0.16);
    float n = fbm(vec3(uv * 1.15 + vec2(uTime * 0.006, uTime * 0.002), uTime * 0.003));
    float c = smoothstep(0.62 - uClouds * 0.28, 0.9, n) * smoothstep(-0.03, 0.2, h);
    vec3 cc = mix(uCloudCol, uSunCol * 1.15, pow(sd, 3.0) * 0.55 * uGlow);
    col = mix(col, cc, c * 0.82);
  }
  float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  float disc = 1.0 - smoothstep(mix(0.024, 0.016, uMoon), mix(0.027, 0.019, uMoon), ang);
  vec3 discCol = mix(uSunCol * 1.8 + 0.25, vec3(0.92, 0.95, 1.0) * 1.3, uMoon);
  col = mix(col, discCol, disc);
  if (uStars > 0.0 && h > 0.0) {
    vec3 sp = floor(d * 520.0);
    float s = hash(sp);
    float st = step(0.9982, s) * smoothstep(0.02, 0.35, h) * (0.55 + 0.45 * sin(uTime * 1.7 + s * 300.0));
    col += vec3(st) * uStars * 1.4;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

const PART_VS = `
attribute vec4 aSeed;
uniform float uTime; uniform float uSize; uniform float uScale; uniform float uMode; uniform float uAlpha;
uniform vec3 uBox; uniform vec3 uCenter; uniform vec2 uWindDir; uniform float uFall; uniform float uDrift;
varying float vAlpha; varying float vRot; varying float vTint; varying float vSquash;
void main() {
  vec3 p; float t = uTime;
  if (uMode < 0.5) {
    float speed = mix(0.45, 1.0, aSeed.w) * uFall;
    float y = mod(aSeed.y * uBox.y - t * speed, uBox.y);
    float sw = sin(t * (0.6 + aSeed.w) + aSeed.x * 20.0) * 0.7;
    vec3 drift = vec3(uWindDir.x, 0.0, uWindDir.y) * t * uDrift;
    p = vec3((aSeed.x - 0.5) * 2.0 * uBox.x, y, (aSeed.z - 0.5) * 2.0 * uBox.x) + drift + vec3(sw, 0.0, sw * 0.5);
    p.xz = mod(p.xz + uBox.x, 2.0 * uBox.x) - uBox.x;
    vAlpha = smoothstep(0.0, 0.8, y) * smoothstep(uBox.y, uBox.y - 1.5, y);
  } else {
    p = vec3((aSeed.x - 0.5) * 2.0 * uBox.x, aSeed.y * uBox.y, (aSeed.z - 0.5) * 2.0 * uBox.x);
    p += vec3(sin(t * 0.3 + aSeed.w * 40.0), sin(t * 0.23 + aSeed.x * 30.0) * 0.6, cos(t * 0.27 + aSeed.z * 50.0)) * 0.9;
    vAlpha = uMode > 1.5 ? smoothstep(0.15, 1.0, sin(t * (0.7 + aSeed.w) + aSeed.y * 30.0)) : 0.55 + 0.45 * sin(t * 0.8 + aSeed.w * 20.0);
  }
  p += uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.6 + 0.8 * aSeed.w) * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
  vRot = aSeed.x * 6.28 + t * (aSeed.w - 0.5) * 2.4;
  vSquash = 0.55 + 0.45 * abs(sin(t * (0.8 + aSeed.w * 1.4) + aSeed.z * 9.0));
  vTint = aSeed.z;
  vAlpha *= uAlpha;
}`;
const PART_FS = `
uniform sampler2D uTex; uniform vec3 uColA; uniform vec3 uColB; uniform float uTumble;
varying float vAlpha; varying float vRot; varying float vTint; varying float vSquash;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float cs = cos(vRot), sn = sin(vRot);
  c = mat2(cs, -sn, sn, cs) * c;
  c.x /= mix(1.0, vSquash, uTumble);
  vec4 tx = texture2D(uTex, c + 0.5);
  if (abs(c.x) > 0.5 || abs(c.y) > 0.5) tx.a = 0.0;
  vec3 col = mix(uColA, uColB, vTint) * tx.rgb;
  gl_FragColor = vec4(col, tx.a * vAlpha);
  if (gl_FragColor.a < 0.02) discard;
  #include <encodings_fragment>
}`;

const BURST_VS = `
attribute float aSize; attribute float aAlpha; attribute float aRot; attribute vec3 aCol;
uniform float uScale;
varying float vAlpha; varying float vRot; varying vec3 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
  vAlpha = aAlpha; vRot = aRot; vCol = aCol;
}`;
const BURST_FS = `
uniform sampler2D uTex;
varying float vAlpha; varying float vRot; varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float cs = cos(vRot), sn = sin(vRot);
  c = mat2(cs, -sn, sn, cs) * c;
  vec4 tx = texture2D(uTex, c + 0.5);
  if (abs(c.x) > 0.5 || abs(c.y) > 0.5) tx.a = 0.0;
  gl_FragColor = vec4(vCol * tx.rgb, tx.a * vAlpha);
  if (gl_FragColor.a < 0.02) discard;
  #include <encodings_fragment>
}`;

export const PARTICLE_MODES = {
  petals: {
    mode: 0,
    tex: () => texPetal(),
    a: "#fbd3df",
    b: "#fff3f6",
    size: 0.24,
    fall: 0.5,
    drift: 0.35,
    tumble: 1,
    blend: "normal",
    count: 0.7,
  },
  leaves: {
    mode: 0,
    tex: () => texLeafSprite(),
    a: "#c9772e",
    b: "#e2b043",
    size: 0.3,
    fall: 0.6,
    drift: 0.4,
    tumble: 1,
    blend: "normal",
    count: 0.5,
  },
  snow: {
    mode: 0,
    tex: () => texSoftDot(),
    a: "#ffffff",
    b: "#eef4ff",
    size: 0.16,
    fall: 0.7,
    drift: 0.25,
    tumble: 0,
    blend: "normal",
    count: 1.6,
  },
  fireflies: {
    mode: 2,
    tex: () => texSoftDot(),
    a: "#fff2a0",
    b: "#d6ff8a",
    size: 0.32,
    fall: 0,
    drift: 0,
    tumble: 0,
    blend: "add",
    count: 0.7,
  },
  motes: {
    mode: 1,
    tex: () => texSoftDot(),
    a: "#8a6a3a",
    b: "#6a5530",
    size: 0.07,
    fall: 0,
    drift: 0,
    tumble: 0,
    blend: "add",
    count: 0.45,
  },
  pollen: {
    mode: 1,
    tex: () => texSoftDot(),
    a: "#6e6a50",
    b: "#5a5844",
    size: 0.06,
    fall: 0,
    drift: 0,
    tumble: 0,
    blend: "add",
    count: 0.4,
  },
};

export const Env = {
  init(scene) {
    this.scene = scene;
    // sky
    this.skyU = {
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uBot: { value: new THREE.Color() },
      uSunDir: { value: new V3(0, 1, 0) },
      uSunCol: { value: new THREE.Color() },
      uCloudCol: { value: new THREE.Color() },
      uClouds: { value: 0.3 },
      uStars: { value: 0 },
      uTime: { value: 0 },
      uMoon: { value: 0 },
      uGlow: { value: 1 },
    };
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(450, 40, 24),
      new THREE.ShaderMaterial({
        uniforms: this.skyU,
        vertexShader: SKY_VS,
        fragmentShader: SKY_FS,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky);
    scene.fog = new THREE.Fog(0xffffff, 50, 300);
    // ground
    const gt = texGround();
    gt.repeat.set(110, 110);
    this.groundMat = new THREE.MeshStandardMaterial({
      map: gt,
      roughness: 1,
      metalness: 0,
    });
    this.ground = new THREE.Mesh(
      new THREE.CircleGeometry(620, 72),
      this.groundMat,
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    scene.add(this.ground);
    // contact shadow under the tree
    const { canvas: ao, g } = makeCanvas(128, 128);
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,.75)");
    grd.addColorStop(0.45, "rgba(0,0,0,.32)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    this.aoBlob = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: toTex(ao),
        transparent: true,
        depthWrite: false,
        color: 0x000000,
        opacity: 0.5,
      }),
    );
    this.aoBlob.rotation.x = -Math.PI / 2;
    this.aoBlob.position.y = 0.012;
    this.aoBlob.renderOrder = 1;
    scene.add(this.aoBlob);
    // hills + far trees
    this.hills = [];
    const hillDefs = [
      [105, 7, 0.9],
      [165, 13, 0.7],
      [255, 24, 0.55],
    ];
    hillDefs.forEach(([R, amp, k], i) => {
      const n = 180,
        pos = [],
        idx = [];
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * TAU;
        const h =
          1.5 +
          amp *
            Math.pow(fbm1(a * (3 + i * 1.7) + i * 11.3, 31 + i * 5), 1.6) *
            1.6;
        pos.push(
          Math.sin(a) * R,
          -3,
          Math.cos(a) * R,
          Math.sin(a) * R,
          h,
          Math.cos(a) * R,
        );
        if (j < n) {
          const b = j * 2;
          idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: 0x556644,
          side: THREE.DoubleSide,
        }),
      );
      m.userData.k = k;
      this.hills.push(m);
      scene.add(m);
    });
    {
      const r = new RNG(808),
        n = 260;
      const cone = new THREE.ConeGeometry(1, 1, 6);
      cone.translate(0, 0.5, 0);
      const ball = new THREE.IcosahedronGeometry(1, 0);
      ball.translate(0, 0.9, 0);
      this.farConifers = new THREE.InstancedMesh(
        cone,
        new THREE.MeshBasicMaterial({ color: 0x334433 }),
        n,
      );
      this.farBroad = new THREE.InstancedMesh(
        ball,
        new THREE.MeshBasicMaterial({ color: 0x334433 }),
        n,
      );
      const m = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        s = new V3(),
        p = new V3();
      let ic = 0,
        ib = 0;
      // forest bands: clumps of small trees along a few arcs
      for (let band = 0; band < 7; band++) {
        const a0 = r.range(0, TAU),
          span = r.range(0.25, 0.7),
          d0 = r.range(70, 112),
          coni = r.chance(0.5);
        for (let i = 0; i < 40; i++) {
          const a = a0 + r.range(0, span),
            d = d0 + r.range(-5, 5),
            h = r.range(2.6, 5.2);
          p.set(Math.sin(a) * d, 0, Math.cos(a) * d);
          q.setFromAxisAngle(UP, r.range(0, 6));
          if (coni && ic < n) {
            s.set(h * 0.3, h, h * 0.3);
            m.compose(p, q, s);
            this.farConifers.setMatrixAt(ic++, m);
          } else if (ib < n) {
            s.set(h * 0.42, h * 0.5, h * 0.42);
            m.compose(p, q, s);
            this.farBroad.setMatrixAt(ib++, m);
          }
        }
      }
      this.farConifers.count = ic;
      this.farBroad.count = ib;
      scene.add(this.farConifers, this.farBroad);
    }
    // grass
    this.grassGeo = (() => {
      const g = new THREE.BufferGeometry();
      const P = [],
        U = [],
        N = [],
        I = [];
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
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
      g.setIndex(I);
      return g;
    })();
    this.grassMat = new THREE.MeshStandardMaterial({
      map: texGrass(),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 1,
    });
    this.grassMat.alphaToCoverage = true;
    this.grassMat.onBeforeCompile = (sh) => {
      useU(sh, ["uTime", "uWind"]);
      sh.vertexShader = sh.vertexShader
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
    };
    const grassFrag = this.grassMat.onBeforeCompile;
    this.grassMat.onBeforeCompile = (sh) => {
      grassFrag(sh);
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 geometryNormal = normal;",
      );
    };
    this.grassMat.customProgramCacheKey = () => "ta-grass-v2";
    this.grass = null;
    this.rocks = new THREE.Group();
    scene.add(this.rocks);
    // lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    this.sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    scene.add(this.sun, this.sun.target);
    // ambient particles
    this.partU = {
      uTime: TU.uTime,
      uSize: { value: 0.3 },
      uScale: { value: 600 },
      uMode: { value: 0 },
      uAlpha: { value: 0 },
      uBox: { value: new V3(8, 12, 8) },
      uCenter: { value: new V3() },
      uWindDir: TU.uWindDir,
      uFall: { value: 0.6 },
      uDrift: { value: 0.3 },
      uTex: { value: texSoftDot() },
      uColA: { value: new THREE.Color(1, 1, 1) },
      uColB: { value: new THREE.Color(1, 1, 1) },
      uTumble: { value: 0 },
    };
    const NP = 420,
      seeds = new Float32Array(NP * 4),
      pr = new RNG(4242);
    for (let i = 0; i < seeds.length; i++) seeds[i] = pr.next();
    const pg = new THREE.BufferGeometry();
    pg.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(NP * 3), 3),
    );
    pg.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
    this.partMat = new THREE.ShaderMaterial({
      uniforms: this.partU,
      vertexShader: PART_VS,
      fragmentShader: PART_FS,
      transparent: true,
      depthWrite: false,
    });
    this.particles = new THREE.Points(pg, this.partMat);
    this.particles.frustumCulled = false;
    this.particles.renderOrder = 5;
    scene.add(this.particles);
    this.partTarget = null;
    this.partNext = null;
    this.partMax = NP;
    // bursts (found / gust)
    this.bursts = [
      this.makeBurst(texSparkle(), true),
      this.makeBurst(texLeafSprite(), false),
      this.makeBurst(texPetal(), false),
    ];
    this.mood = null;
    this.moodK = 1;
    this.cur = null;
  },
  makeBurst(tex, additive) {
    const N = 320,
      g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3),
      size = new Float32Array(N),
      alpha = new Float32Array(N),
      rot = new Float32Array(N),
      col = new Float32Array(N * 3);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    g.setAttribute("aRot", new THREE.BufferAttribute(rot, 1));
    g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    const u = { uScale: { value: 600 }, uTex: { value: tex } };
    const m = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: BURST_VS,
      fragmentShader: BURST_FS,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = 6;
    this.scene.add(pts);
    return { pts, u, N, live: [], pos, size, alpha, rot, col, additive };
  },
  emit(which, p, opts) {
    const B = this.bursts[which];
    if (B.live.length >= B.N) B.live.splice(0, opts.count || 10);
    const r = Math.random;
    for (let i = 0; i < (opts.count || 10); i++) {
      const v = new V3(r() - 0.5, r() * 0.8 + (opts.up || 0.3), r() - 0.5)
        .normalize()
        .multiplyScalar((opts.speed || 2) * (0.5 + r() * 0.7));
      if (opts.vel) v.add(opts.vel);
      const c = opts.colors
        ? opts.colors[Math.floor(r() * opts.colors.length)]
        : opts.color || new THREE.Color(1, 1, 1);
      B.live.push({
        p: opts.spread
          ? p
              .clone()
              .add(
                new V3(
                  (r() - 0.5) * opts.spread,
                  (r() - 0.5) * opts.spread,
                  (r() - 0.5) * opts.spread,
                ),
              )
          : p.clone(),
        v,
        life: 0,
        max: (opts.life || 1.4) * (0.7 + r() * 0.6),
        size: (opts.size || 0.3) * (0.6 + r() * 0.8),
        rot: r() * TAU,
        vr: (r() - 0.5) * 6,
        c,
        grav: opts.grav != null ? opts.grav : -1.2,
        drag: opts.drag || 1.6,
        flutter: opts.flutter || 0,
      });
    }
  },
  updateBursts(dt) {
    for (const B of this.bursts) {
      let n = 0;
      for (let i = B.live.length - 1; i >= 0; i--) {
        if (B.live[i].life >= B.live[i].max) B.live.splice(i, 1);
      }
      for (const q of B.live) {
        q.life += dt;
        q.v.y += q.grav * dt;
        q.v.multiplyScalar(Math.exp(-q.drag * dt));
        if (q.flutter) {
          q.v.x += Math.sin(q.life * 5 + q.rot) * q.flutter * dt;
          q.v.z += Math.cos(q.life * 4 + q.rot) * q.flutter * dt;
        }
        q.p.addScaledVector(q.v, dt);
        q.rot += q.vr * dt;
        const k = q.life / q.max;
        B.pos[n * 3] = q.p.x;
        B.pos[n * 3 + 1] = q.p.y;
        B.pos[n * 3 + 2] = q.p.z;
        B.size[n] = q.size * (B.additive ? 1 - k * 0.6 : 1);
        B.alpha[n] = Math.min(1, (1 - k) * 2.2) * Math.min(1, q.life * 10);
        B.rot[n] = q.rot;
        B.col[n * 3] = q.c.r;
        B.col[n * 3 + 1] = q.c.g;
        B.col[n * 3 + 2] = q.c.b;
        n++;
      }
      const g = B.pts.geometry;
      g.setDrawRange(0, n);
      for (const k of ["position", "aSize", "aAlpha", "aRot", "aCol"])
        g.attributes[k].needsUpdate = true;
    }
  },
  /* mood interpolation */
  moodValues(key, season) {
    const M = MOODS[key],
      S = SEASONS[season];
    const sunDir = new V3(
      Math.sin(M.sun.az * DEG) * Math.cos(M.sun.elev * DEG),
      Math.sin(M.sun.elev * DEG),
      Math.cos(M.sun.az * DEG) * Math.cos(M.sun.elev * DEG),
    ).normalize();
    return {
      top: lin(M.sky.top),
      mid: lin(M.sky.mid),
      hor: lin(M.sky.hor),
      bot: lin(M.sky.bot),
      cloud: lin(M.cloud),
      clouds: M.clouds,
      sunCol: lin(M.sun.color),
      sunInt: M.sun.int,
      sunDir,
      hemiSky: lin(M.hemi.sky),
      hemiGround: lin(M.hemi.ground),
      hemiInt: M.hemi.int,
      fog: lin(M.fog.color),
      fogNear: M.fog.near,
      fogFar: M.fog.far,
      ground: lin(S.ground).lerp(
        lin(M.fog.color),
        M.groundFog != null ? M.groundFog : 0.06,
      ),
      exposure: M.exposure,
      transl: M.translucency,
      stars: M.stars || 0,
      moon: M.moon ? 1 : 0,
      glow: M.moon ? 0.25 : 1,
      hill: lin(S.ground).multiplyScalar(0.55).lerp(lin(M.sky.hor), 0.2),
    };
  },
  setMood(key, season, instant) {
    const tgt = this.moodValues(key, season);
    if (!this.cur || instant) {
      this.cur = tgt;
      this.from = null;
      this.moodK = 1;
    } else {
      this.from = this.snapshot();
      this.tgt = tgt;
      this.moodK = 0;
    }
    this.tgtVals = tgt;
    this.mood = key;
    this.season = season;
    // particle choice
    const M = MOODS[key],
      S = SEASONS[season];
    let pm = S.particles;
    if (season === "winter") pm = "snow";
    else if (key === "night") pm = "fireflies";
    else if (season === "autumn") pm = "leaves";
    else if (M.particles === "motes") pm = "motes";
    else if (key === "noon" && season !== "spring") pm = null;
    this.partNext = pm;
  },
  setPetals(on) {
    if (on && this.season === "spring") this.partNext = "petals";
  },
  snapshot() {
    const c = this.cur,
      o = {};
    for (const k in c) o[k] = c[k] && c[k].clone ? c[k].clone() : c[k];
    return o;
  },
  applyParticles(name) {
    const P = PARTICLE_MODES[name];
    this.partName = name;
    if (!P) {
      this.partU.uAlpha.value = 0;
      return;
    }
    const u = this.partU;
    u.uMode.value = P.mode;
    u.uTex.value = P.tex();
    u.uColA.value.copy(lin(P.a));
    u.uColB.value.copy(lin(P.b));
    u.uSize.value = P.size;
    u.uFall.value = P.fall;
    u.uDrift.value = P.drift;
    u.uTumble.value = P.tumble;
    this.partMat.blending =
      P.blend === "add" ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.particles.geometry.setDrawRange(
      0,
      Math.floor(this.partMax * 0.55 * P.count),
    );
  },
  setLeafParticleColors(hexes) {
    if (!hexes || !hexes.length) return;
    PARTICLE_MODES.leaves.a = hexes[0];
    PARTICLE_MODES.leaves.b = hexes[Math.min(1, hexes.length - 1)];
    if (this.partName === "leaves") this.applyParticles("leaves");
  },
  update(dt, t) {
    this.skyU.uTime.value = t;
    if (this.moodK < 1 && this.from) {
      this.moodK = Math.min(1, this.moodK + dt / 2.2);
      const k = easeInOut(this.moodK),
        a = this.from,
        b = this.tgt,
        c = {};
      for (const key in b) {
        if (b[key] && b[key].isColor) c[key] = a[key].clone().lerp(b[key], k);
        else if (b[key] && b[key].isVector3)
          c[key] = a[key].clone().lerp(b[key], k).normalize();
        else c[key] = lerp(a[key], b[key], k);
      }
      this.cur = c;
    }
    const c = this.cur,
      u = this.skyU;
    u.uTop.value.copy(c.top);
    u.uMid.value.copy(c.mid);
    u.uHor.value.copy(c.hor);
    u.uBot.value.copy(c.bot);
    u.uCloudCol.value.copy(c.cloud);
    u.uClouds.value = c.clouds;
    u.uSunCol.value.copy(c.sunCol);
    u.uSunDir.value.copy(c.sunDir);
    u.uStars.value = c.stars;
    u.uMoon.value = c.moon;
    u.uGlow.value = c.glow;
    this.scene.fog.color.copy(c.fog);
    this.scene.fog.near = c.fogNear;
    this.scene.fog.far = c.fogFar;
    this.hemi.color.copy(c.hemiSky);
    this.hemi.groundColor.copy(c.hemiGround);
    this.hemi.intensity = c.hemiInt;
    this.sun.color.copy(c.sunCol);
    this.sun.intensity = c.sunInt;
    this.groundMat.color.copy(c.ground);
    this.hills.forEach((h, i) => {
      h.material.color.copy(c.hill).lerp(c.fog, 0.15 + i * 0.22);
    });
    const farC = c.hill.clone().multiplyScalar(0.62).lerp(c.fog, 0.18);
    this.farConifers.material.color.copy(farC);
    this.farBroad.material.color.copy(farC);
    TU.uSunCol.value.copy(c.sunCol).multiplyScalar(0.9);
    TU.uTransl.value = c.transl;
    if (this.renderer) this.renderer.toneMappingExposure = c.exposure;
    if (this.grass) this.grass.material.color.setRGB(1, 1, 1);
    // particles cross-fade
    const pu = this.partU.uAlpha;
    if (this.partNext !== undefined && this.partNext !== this.partName) {
      pu.value = Math.max(0, pu.value - dt / 0.8);
      if (pu.value <= 0) this.applyParticles(this.partNext);
    } else if (this.partName && PARTICLE_MODES[this.partName])
      pu.value = Math.min(1, pu.value + dt / 1.5);
    this.updateBursts(dt);
  },
  /* per-tree layout: shadows, ao blob, grass, rocks, particle box */
  fitToTree(T, seed, clearZones, moodKey) {
    const cx = 0,
      cz = 0,
      R = Math.max(T.crownR + 1.2, T.H * 0.55) + 2.2;
    this.sun.target.position.set(cx, T.H * 0.45, cz);
    const sc = this.sun.shadow.camera;
    sc.left = -R;
    sc.right = R;
    sc.top = R;
    sc.bottom = -R;
    sc.near = 1;
    sc.far = 160;
    sc.updateProjectionMatrix();
    this.aoBlob.scale.set(T.crownR * 2.9 + 1.5, T.crownR * 2.9 + 1.5, 1);
    this.partU.uBox.value.set(Math.max(T.crownR + 3, 6), T.H + 2.5, 0);
    this.partU.uCenter.value.set(0, 0, 0);
    // grass
    if (this.grass) {
      this.scene.remove(this.grass);
      this.grass.dispose && this.grass.dispose();
    }
    const S = SEASONS[T.season],
      r = new RNG(seed ^ 0x77);
    const n = S.sparseGrass ? 240 : 1150;
    const mesh = new THREE.InstancedMesh(this.grassGeo, this.grassMat, n);
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      s = new V3(),
      p = new V3(),
      c = new THREE.Color();
    const M = MOODS[moodKey || this.mood] || {};
    const fogC = lin((M.fog && M.fog.color) || "#ffffff"),
      gf = (M.groundFog != null ? M.groundFog : 0.06) * 0.9;
    const pal = S.grass.map((h) => lin(h).lerp(fogC, gf));
    const rMin = T.trunkRad * 1.6 + 0.55;
    let k = 0;
    for (let i = 0; i < n * 3 && k < n; i++) {
      const a = r.range(0, TAU),
        d = rMin + 12.5 * Math.pow(r.next(), 1.2);
      p.set(Math.sin(a) * d, 0, Math.cos(a) * d);
      if (
        clearZones &&
        clearZones.some((z) => Math.hypot(p.x - z.x, p.z - z.z) < z.r)
      )
        continue;
      q.setFromAxisAngle(UP, r.range(0, TAU));
      const h = r.range(0.22, 0.5) * (S.sparseGrass ? 0.8 : 1);
      s.set(h * r.range(0.8, 1.2), h, h * r.range(0.8, 1.2));
      m.compose(p, q, s);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(
        k,
        c
          .copy(pal[r.int(0, pal.length - 1)])
          .multiplyScalar(r.range(0.85, 1.12)),
      );
      k++;
    }
    mesh.count = k;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.grass = mesh;
    this.scene.add(mesh);
    // rocks
    while (this.rocks.children.length) {
      const o = this.rocks.children.pop();
      o.geometry.dispose();
    }
    const rockMat =
      MATS.rock ||
      (MATS.rock = new THREE.MeshStandardMaterial({
        color: lin("#8d8a82"),
        roughness: 0.95,
        flatShading: true,
      }));
    rockMat.color.copy(
      lin(
        T.season === "winter"
          ? "#9aa0a8"
          : T.season === "dry"
            ? "#a08a6e"
            : "#8d8a82",
      ),
    );
    for (let i = 0; i < 7; i++) {
      const a = r.range(0, TAU),
        d = rMin + r.range(2.5, 11);
      p.set(Math.sin(a) * d, 0, Math.cos(a) * d);
      if (
        clearZones &&
        clearZones.some((z) => Math.hypot(p.x - z.x, p.z - z.z) < z.r + 0.6)
      )
        continue;
      const geo = new THREE.DodecahedronGeometry(1, 0),
        pa = geo.attributes.position;
      for (let j = 0; j < pa.count; j++)
        pa.setXYZ(
          j,
          pa.getX(j) * r.range(0.8, 1.2),
          pa.getY(j) * r.range(0.5, 0.8),
          pa.getZ(j) * r.range(0.8, 1.2),
        );
      geo.computeVertexNormals();
      const rk = new THREE.Mesh(geo, rockMat);
      const sz = r.range(0.18, 0.5);
      rk.scale.setScalar(sz);
      rk.position.set(p.x, sz * 0.2, p.z);
      rk.rotation.set(r.range(0, 1), r.range(0, 6), 0);
      rk.castShadow = true;
      rk.receiveShadow = true;
      this.rocks.add(rk);
    }
  },
  placeSun(T) {
    const d = this.cur.sunDir;
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 70);
  },
};
