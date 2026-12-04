import * as THREE from "three";
import { BIRDS } from "./data.js";
import { windOffsetJS } from "./geometry/uniforms.js";
import { texBark } from "./textures/bark.js";
import { texLichen, texSoftDot, texWeb } from "./textures/scenery.js";
import { RNG, TAU, UP, V3, clamp, easeOutBack, lin, shadeHex } from "./util.js";

/* ============================================================
   Small hand-built models: visitors, human traces, fungi.
   Local frame: +Z faces outward / toward the viewer, +Y is up.
   ============================================================ */
const DMATS = {};
function dm(hex, o = {}) {
  const k = hex + "|" + JSON.stringify(o);
  if (DMATS[k]) return DMATS[k];
  const p = Object.assign({ roughness: 0.8, metalness: 0 }, o);
  delete p.emissive;
  delete p.emissiveIntensity;
  const m = new THREE.MeshStandardMaterial(p);
  m.color = lin(hex);
  if (o.emissive) {
    m.emissive = lin(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity || 1;
  }
  return (DMATS[k] = m);
}
const G = {};
function sharedGeo(key, make) {
  if (!G[key]) {
    G[key] = make();
    G[key].userData.shared = true;
  }
  return G[key];
}
const gSphere = () =>
  sharedGeo("sphere", () => new THREE.SphereGeometry(1, 16, 12));
const gLowSphere = () =>
  sharedGeo("lsphere", () => new THREE.IcosahedronGeometry(1, 1));
const gCone = () => sharedGeo("cone", () => new THREE.ConeGeometry(1, 1, 10));
const gCyl = () =>
  sharedGeo("cyl", () => new THREE.CylinderGeometry(1, 1, 1, 10));
const gBox = () => sharedGeo("box", () => new THREE.BoxGeometry(1, 1, 1));
const gHalf = () =>
  sharedGeo(
    "half",
    () => new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2),
  );
const gDisc = () => sharedGeo("disc", () => new THREE.CircleGeometry(1, 20));

function mk(geo, mat, pos, scl, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (scl)
    Array.isArray(scl)
      ? m.scale.set(scl[0], scl[1], scl[2])
      : m.scale.setScalar(scl);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
/* cylinder between two points */
function rod(a, b, r, mat) {
  const d = new V3().subVectors(b, a),
    len = d.length();
  const m = mk(gCyl(), mat, null, [r, len, r]);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}

const DECOR = {
  bird(o) {
    const v = o.variant || BIRDS[0];
    const g = new THREE.Group();
    g.add(mk(gSphere(), dm(v.body), [0, 0.42, 0], [0.34, 0.3, 0.46]));
    g.add(mk(gSphere(), dm(v.breast), [0, 0.36, 0.15], [0.27, 0.25, 0.3]));
    const head = new THREE.Group();
    head.position.set(0, 0.7, 0.28);
    head.add(mk(gSphere(), dm(v.head), [0, 0, 0], 0.21));
    head.add(
      mk(
        gCone(),
        dm("#e2a63a"),
        [0, -0.02, 0.24],
        [0.055, 0.16, 0.055],
        [Math.PI / 2, 0, 0],
      ),
    );
    head.add(
      mk(
        gSphere(),
        dm("#141414", { roughness: 0.3 }),
        [0.12, 0.05, 0.13],
        0.034,
      ),
    );
    head.add(
      mk(
        gSphere(),
        dm("#141414", { roughness: 0.3 }),
        [-0.12, 0.05, 0.13],
        0.034,
      ),
    );
    if (v.crest)
      head.add(
        mk(
          gCone(),
          dm(v.head),
          [0, 0.22, -0.04],
          [0.08, 0.22, 0.08],
          [-0.5, 0, 0],
        ),
      );
    g.add(head);
    g.add(
      mk(
        gSphere(),
        dm(v.wing),
        [0.27, 0.46, -0.04],
        [0.09, 0.21, 0.36],
        [0.15, 0.1, 0],
      ),
    );
    g.add(
      mk(
        gSphere(),
        dm(v.wing),
        [-0.27, 0.46, -0.04],
        [0.09, 0.21, 0.36],
        [0.15, -0.1, 0],
      ),
    );
    const tail = mk(
      gBox(),
      dm(v.wing),
      [0, 0.52, -0.5],
      [0.2, 0.04, 0.44],
      [v.tailUp ? -0.95 : -0.32, 0, 0],
    );
    g.add(tail);
    g.add(mk(gCyl(), dm("#4f4136"), [0.08, 0.08, 0.04], [0.018, 0.2, 0.018]));
    g.add(mk(gCyl(), dm("#4f4136"), [-0.08, 0.08, 0.04], [0.018, 0.2, 0.018]));
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      const k = Math.sin(t * 0.37 + ph) > 0.2 ? 1 : 0.15;
      head.rotation.y = Math.sin(t * 1.1 + ph) * 0.7 * k;
      head.rotation.x = Math.max(0, Math.sin(t * 0.53 + ph)) * 0.25;
      tail.rotation.x =
        (v.tailUp ? -0.95 : -0.32) + Math.max(0, Math.sin(t * 3.1 + ph)) * 0.12;
    };
    return g;
  },
  nest(o) {
    const g = new THREE.Group();
    const torus = new THREE.TorusGeometry(0.42, 0.17, 8, 20);
    g.add(
      mk(
        torus,
        dm("#7a5a36", { roughness: 1, flatShading: true }),
        [0, 0.12, 0],
        1,
        [Math.PI / 2, 0, 0],
      ),
    );
    g.add(
      mk(gDisc(), dm("#4a3a26", { roughness: 1 }), [0, 0.08, 0], 0.42, [
        -Math.PI / 2,
        0,
        0,
      ]),
    );
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.3;
      g.add(
        mk(
          gSphere(),
          dm("#a9d4e6", { roughness: 0.5 }),
          [Math.cos(a) * 0.14, 0.17, Math.sin(a) * 0.14],
          [0.1, 0.13, 0.1],
          [0.4, a, 0],
        ),
      );
    }
    const r = new RNG(5);
    for (let i = 0; i < 12; i++) {
      const a = r.range(0, TAU);
      g.add(
        mk(
          gBox(),
          dm("#9c7c4c", { roughness: 1 }),
          [Math.cos(a) * 0.5, 0.14 + r.range(-0.05, 0.08), Math.sin(a) * 0.5],
          [0.025, 0.025, r.range(0.2, 0.36)],
          [r.range(-0.4, 0.4), -a + r.range(-0.6, 0.6), 0],
        ),
      );
    }
    return g;
  },
  owl(o) {
    const g = new THREE.Group();
    const c = o.variant || "#7a5c42";
    g.add(mk(gSphere(), dm(c), [0, 0.42, 0], [0.3, 0.43, 0.28]));
    g.add(
      mk(gSphere(), dm(shadeHex(c, 1.35)), [0, 0.36, 0.1], [0.22, 0.3, 0.2]),
    );
    g.add(
      mk(
        gSphere(),
        dm(shadeHex(c, 0.8)),
        [0.25, 0.42, -0.03],
        [0.1, 0.3, 0.22],
      ),
    );
    g.add(
      mk(
        gSphere(),
        dm(shadeHex(c, 0.8)),
        [-0.25, 0.42, -0.03],
        [0.1, 0.3, 0.22],
      ),
    );
    const head = new THREE.Group();
    head.position.set(0, 0.8, 0);
    head.add(mk(gSphere(), dm(c), [0, 0, 0], [0.27, 0.23, 0.25]));
    head.add(mk(gDisc(), dm("#dcc7a3"), [0, -0.01, 0.235], [0.22, 0.17, 1]));
    const eyes = [];
    for (const s of [-1, 1]) {
      head.add(
        mk(
          gDisc(),
          dm("#f2c84b", {
            roughness: 0.3,
            emissive: "#f2c84b",
            emissiveIntensity: 0.35,
          }),
          [s * 0.09, 0.02, 0.243],
          0.072,
        ),
      );
      const p = mk(
        gDisc(),
        dm("#0e0e0e", { roughness: 0.2 }),
        [s * 0.09, 0.02, 0.246],
        0.04,
      );
      head.add(p);
      eyes.push(p);
      head.add(
        mk(
          gCone(),
          dm(shadeHex(c, 0.85)),
          [s * 0.16, 0.2, 0.0],
          [0.05, 0.16, 0.05],
          [0, 0, -s * 0.35],
        ),
      );
    }
    head.add(
      mk(
        gCone(),
        dm("#3a2e22"),
        [0, -0.06, 0.26],
        [0.03, 0.08, 0.03],
        [Math.PI, 0, 0],
      ),
    );
    g.add(head);
    g.add(mk(gBox(), dm("#c9a24a"), [0.08, 0.02, 0.1], [0.08, 0.04, 0.12]));
    g.add(mk(gBox(), dm("#c9a24a"), [-0.08, 0.02, 0.1], [0.08, 0.04, 0.12]));
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      head.rotation.y =
        Math.sin(t * 0.4 + ph) > 0.6 ? 0.9 * Math.sin(t * 0.8 + ph) : 0;
      const blink = Math.sin(t * 0.9 + ph) > 0.97 ? 0.15 : 1;
      for (const e of eyes) e.scale.y = 0.04 * blink;
    };
    return g;
  },
  squirrel(o) {
    const g = new THREE.Group(),
      c = o.variant || "#a0522d",
      c2 = shadeHex(c, 1.15);
    g.add(mk(gSphere(), dm(c), [0, 0.26, 0], [0.17, 0.23, 0.2], [-0.25, 0, 0]));
    g.add(mk(gSphere(), dm("#ead2ad"), [0, 0.24, 0.1], [0.12, 0.17, 0.1]));
    g.add(mk(gSphere(), dm(c), [0, 0.52, 0.1], 0.13));
    g.add(
      mk(
        gCone(),
        dm(c),
        [0.07, 0.66, 0.06],
        [0.035, 0.09, 0.035],
        [0, 0, -0.2],
      ),
    );
    g.add(
      mk(
        gCone(),
        dm(c),
        [-0.07, 0.66, 0.06],
        [0.035, 0.09, 0.035],
        [0, 0, 0.2],
      ),
    );
    g.add(
      mk(gSphere(), dm("#111", { roughness: 0.3 }), [0.065, 0.55, 0.2], 0.022),
    );
    g.add(
      mk(gSphere(), dm("#111", { roughness: 0.3 }), [-0.065, 0.55, 0.2], 0.022),
    );
    g.add(mk(gSphere(), dm("#2a1d16"), [0, 0.5, 0.23], 0.02));
    // acorn in paws
    g.add(mk(gSphere(), dm("#b98a3c"), [0, 0.36, 0.2], [0.05, 0.065, 0.05]));
    g.add(
      mk(
        gHalf(),
        dm("#6b4b2a", { roughness: 1 }),
        [0, 0.39, 0.2],
        [0.055, 0.04, 0.055],
      ),
    );
    const tail = new THREE.Group();
    tail.position.set(0, 0.12, -0.18);
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      tail.add(
        mk(
          gSphere(),
          dm(i % 2 ? c : c2),
          [0, u * 0.62, -Math.sin(u * 2.6) * 0.2 + u * 0.05],
          0.08 + 0.06 * Math.sin(u * Math.PI),
        ),
      );
    }
    g.add(tail);
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      tail.rotation.x =
        Math.sin(t * 2.2 + ph) * 0.12 * (Math.sin(t * 0.5 + ph) > 0 ? 1 : 0.2);
    };
    return g;
  },
  butterfly(o) {
    const g = new THREE.Group(),
      c = o.variant || "#f08a24";
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(0.2, 0.25, 0.55, 0.35, 0.52, 0.08);
    sh.bezierCurveTo(0.5, -0.05, 0.3, -0.05, 0.25, -0.05);
    sh.bezierCurveTo(0.38, -0.2, 0.3, -0.38, 0.12, -0.3);
    sh.bezierCurveTo(0.05, -0.25, 0.02, -0.1, 0, 0);
    const wg = new THREE.ShapeGeometry(sh);
    const wm = dm(c, { side: THREE.DoubleSide, roughness: 0.6 });
    const edge = dm(shadeHex(c, 0.35), { side: THREE.DoubleSide });
    const mkWing = (s) => {
      const w = new THREE.Group();
      const m = mk(wg, wm, [0, 0, 0], [s, 1, 1]);
      const e = mk(wg, edge, [0, 0, -0.002], [s * 1.08, 1.08, 1]);
      w.add(e, m);
      return w;
    };
    const L = mkWing(-1),
      R = mkWing(1);
    const body = new THREE.Group();
    body.add(L, R);
    body.add(mk(gCyl(), dm("#1d1a18"), [0, -0.05, 0], [0.025, 0.36, 0.025]));
    body.rotation.x = -Math.PI / 2.4;
    g.add(body);
    const ph = Math.random() * 10;
    g.userData.anim = (t, root) => {
      const f = Math.sin(t * 13 + ph);
      L.rotation.y = -0.2 - f * 0.9;
      R.rotation.y = 0.2 + f * 0.9;
      g.position.set(
        Math.sin(t * 0.7 + ph) * 0.5,
        Math.sin(t * 1.9 + ph) * 0.25,
        Math.cos(t * 0.7 + ph) * 0.35,
      );
      g.rotation.y = t * 0.7 + ph + Math.PI / 2;
    };
    return g;
  },
  snail(o) {
    const g = new THREE.Group();
    g.add(
      mk(
        gSphere(),
        dm("#cdb89c", { roughness: 0.4 }),
        [0, 0, 0.05],
        [0.085, 0.3, 0.06],
      ),
    );
    g.add(
      mk(gSphere(), dm("#cdb89c", { roughness: 0.4 }), [0, 0.28, 0.08], 0.065),
    );
    for (const s of [-1, 1]) {
      g.add(
        rod(
          new V3(s * 0.02, 0.3, 0.1),
          new V3(s * 0.07, 0.44, 0.16),
          0.011,
          dm("#bba78a"),
        ),
      );
      g.add(mk(gSphere(), dm("#2a221c"), [s * 0.07, 0.44, 0.16], 0.022));
    }
    g.add(
      mk(
        gSphere(),
        dm("#9a6a3c", { roughness: 0.5 }),
        [0, -0.04, 0.17],
        [0.13, 0.17, 0.17],
      ),
    );
    g.add(
      mk(
        new THREE.TorusGeometry(0.1, 0.028, 8, 20),
        dm("#6e4a28"),
        [0.12, -0.04, 0.17],
        1,
        [0, Math.PI / 2, 0],
      ),
    );
    g.add(
      mk(
        new THREE.TorusGeometry(0.1, 0.028, 8, 20),
        dm("#6e4a28"),
        [-0.12, -0.04, 0.17],
        1,
        [0, Math.PI / 2, 0],
      ),
    );
    g.add(mk(gSphere(), dm("#7a512e"), [0, -0.04, 0.17], [0.135, 0.06, 0.06]));
    return g;
  },
  web(o) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({
      map: texWeb(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: lin("#ffffff"),
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    p.renderOrder = 3;
    g.add(p);
    g.add(mk(gSphere(), dm("#2a2420"), [0.05, 0.02, 0.01], 0.035));
    g.add(mk(gSphere(), dm("#2a2420"), [0.05, -0.03, 0.01], 0.028));
    return g;
  },
  kite(o) {
    const g = new THREE.Group(),
      [ca, cb] = o.variant || ["#e04a3a", "#f4d14a"];
    const P = {
      top: [0, 0.55, 0],
      r: [0.38, 0.05, 0],
      bot: [0, -0.75, 0],
      l: [-0.38, 0.05, 0],
      c: [0, 0.05, 0],
    };
    const tri = (a, b, c) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute([...a, ...b, ...c], 3),
      );
      geo.computeVertexNormals();
      return geo;
    };
    const ma = dm(ca, { side: THREE.DoubleSide, roughness: 0.7 }),
      mb = dm(cb, { side: THREE.DoubleSide, roughness: 0.7 });
    g.add(
      mk(tri(P.top, P.l, P.c), ma),
      mk(tri(P.top, P.c, P.r), mb),
      mk(tri(P.c, P.l, P.bot), mb),
      mk(tri(P.c, P.bot, P.r), ma),
    );
    const wood = dm("#6b4a2c");
    g.add(
      rod(new V3(...P.top), new V3(...P.bot), 0.012, wood),
      rod(new V3(...P.l), new V3(...P.r), 0.012, wood),
    );
    const tail = new THREE.Group();
    tail.position.set(0, -0.75, 0);
    const bows = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Group();
      b.position.set(0, -0.22 * (i + 1), 0);
      b.add(
        mk(
          gCone(),
          i % 2 ? ma : mb,
          [0.05, 0, 0],
          [0.04, 0.1, 0.012],
          [0, 0, -Math.PI / 2],
        ),
      );
      b.add(
        mk(
          gCone(),
          i % 2 ? ma : mb,
          [-0.05, 0, 0],
          [0.04, 0.1, 0.012],
          [0, 0, Math.PI / 2],
        ),
      );
      tail.add(b);
      bows.push(b);
    }
    const strPts = [];
    g.add(tail);
    const string = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new V3(0, 0, 0),
        new V3(0, -1.4, 0),
      ]),
      new THREE.LineBasicMaterial({ color: lin("#e9e2d0") }),
    );
    tail.add(string);
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      bows.forEach((b, i) => {
        b.position.x = Math.sin(t * 2.2 + ph + i * 0.7) * 0.05 * (i + 1);
      });
      tail.rotation.z = Math.sin(t * 0.9 + ph) * 0.15;
    };
    return g;
  },
  swing(o) {
    const g = new THREE.Group(),
      L = o.len || 2;
    const rope = dm("#cbb78f", { roughness: 1 });
    const sw = new THREE.Group();
    sw.add(
      rod(new V3(0.36, 0, 0), new V3(0.36, -L, 0), 0.032, rope),
      rod(new V3(-0.36, 0, 0), new V3(-0.36, -L, 0), 0.032, rope),
    );
    sw.add(
      mk(
        gBox(),
        dm("#8b5a36", { roughness: 0.9 }),
        [0, -L, 0],
        [0.86, 0.08, 0.32],
      ),
    );
    g.add(sw);
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      sw.rotation.x = Math.sin(t * 1.15 + ph) * 0.07;
    };
    return g;
  },
  lantern(o) {
    const g = new THREE.Group(),
      night = o.night || 0;
    const body = new THREE.Group();
    g.add(body);
    body.add(rod(new V3(0, 0, 0), new V3(0, -0.38, 0), 0.01, dm("#2a2220")));
    body.add(
      mk(
        gSphere(),
        dm(o.variant || "#d9483b", {
          roughness: 0.9,
          emissive: "#ff8a3c",
          emissiveIntensity: 0.55 + night * 1.6,
        }),
        [0, -0.62, 0],
        [0.21, 0.26, 0.21],
      ),
    );
    for (let i = 0; i < 4; i++)
      body.add(
        mk(
          new THREE.TorusGeometry(0.205, 0.006, 4, 24),
          dm("#7a2a20"),
          [0, -0.62 + (i - 1.5) * 0.1, 0],
          [1, 1, 1],
          [Math.PI / 2, 0, 0],
        ),
      );
    body.add(mk(gCyl(), dm("#2a2220"), [0, -0.37, 0], [0.08, 0.04, 0.08]));
    body.add(mk(gCyl(), dm("#2a2220"), [0, -0.87, 0], [0.08, 0.04, 0.08]));
    body.add(mk(gCyl(), dm("#e2b53a"), [0, -0.98, 0], [0.012, 0.18, 0.012]));
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texSoftDot(),
        color: lin("#ffb36b"),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.25 + night * 0.6,
      }),
    );
    glow.position.set(0, -0.62, 0);
    glow.scale.setScalar(1.3 + night * 0.6);
    body.add(glow);
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      body.rotation.z = Math.sin(t * 1.3 + ph) * 0.06;
      body.rotation.x = Math.sin(t * 0.9 + ph) * 0.04;
    };
    return g;
  },
  birdhouse(o) {
    const g = new THREE.Group(),
      c = o.variant || "#7fa7c9";
    g.add(mk(gBox(), dm("#6b4a2c"), [0, -0.05, 0.02], [0.09, 0.8, 0.04]));
    g.add(
      mk(gBox(), dm(c, { roughness: 0.75 }), [0, 0, 0.21], [0.36, 0.42, 0.34]),
    );
    g.add(
      mk(
        gBox(),
        dm("#5a3e2e"),
        [0.11, 0.29, 0.21],
        [0.27, 0.035, 0.44],
        [0, 0, -0.72],
      ),
    );
    g.add(
      mk(
        gBox(),
        dm("#5a3e2e"),
        [-0.11, 0.29, 0.21],
        [0.27, 0.035, 0.44],
        [0, 0, 0.72],
      ),
    );
    g.add(mk(gDisc(), dm("#120d0a"), [0, 0.05, 0.381], 0.07));
    g.add(
      mk(
        gCyl(),
        dm("#6b4a2c"),
        [0, -0.07, 0.43],
        [0.012, 0.1, 0.012],
        [Math.PI / 2, 0, 0],
      ),
    );
    return g;
  },
  ribbon(o) {
    const g = new THREE.Group(),
      c = o.variant || "#d7263d";
    const band = mk(
      new THREE.TorusGeometry(Math.max(0.05, o.r * 1.12), 0.035, 6, 18),
      dm(c, { roughness: 0.6 }),
    );
    band.quaternion.setFromUnitVectors(new V3(0, 0, 1), o.tangent || UP);
    g.add(band);
    const tails = [];
    for (const s of [-1, 1]) {
      const t = new THREE.Group();
      t.position.set(s * 0.03, -o.r * 1.1, 0);
      t.add(
        mk(
          gBox(),
          dm(c, { roughness: 0.6, side: THREE.DoubleSide }),
          [0, -0.24, 0],
          [0.07, 0.48, 0.008],
        ),
      );
      g.add(t);
      tails.push(t);
    }
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      tails.forEach((tl, i) => {
        tl.rotation.z = Math.sin(t * 2.6 + ph + i) * 0.22 + (i ? 0.12 : -0.12);
        tl.rotation.x = Math.sin(t * 1.9 + ph + i * 2) * 0.2;
      });
    };
    return g;
  },
  chime(o) {
    const g = new THREE.Group(),
      body = new THREE.Group();
    g.add(body);
    body.add(rod(new V3(0, 0, 0), new V3(0, -0.3, 0), 0.008, dm("#2a2220")));
    body.add(mk(gCyl(), dm("#8b5a36"), [0, -0.31, 0], [0.14, 0.03, 0.14]));
    const metal = dm("#cfd5de", { metalness: 0.85, roughness: 0.25 });
    const tubes = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU,
        len = 0.3 + i * 0.05;
      const t = new THREE.Group();
      t.position.set(Math.cos(a) * 0.1, -0.33, Math.sin(a) * 0.1);
      t.add(rod(new V3(0, 0, 0), new V3(0, -0.06, 0), 0.004, dm("#2a2220")));
      t.add(mk(gCyl(), metal, [0, -0.06 - len / 2, 0], [0.018, len, 0.018]));
      body.add(t);
      tubes.push(t);
    }
    body.add(mk(gSphere(), dm("#8b5a36"), [0, -0.5, 0], 0.035));
    const ph = Math.random() * 10;
    g.userData.anim = (t) => {
      body.rotation.z = Math.sin(t * 1.4 + ph) * 0.07;
      tubes.forEach((tb, i) => {
        tb.rotation.x = Math.sin(t * 2.3 + i * 1.3 + ph) * 0.12;
      });
    };
    return g;
  },
  heart(o) {
    const g = new THREE.Group();
    const heart = (s) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.45 * s);
      sh.bezierCurveTo(
        0.15 * s,
        -0.3 * s,
        0.55 * s,
        -0.05 * s,
        0.5 * s,
        0.2 * s,
      );
      sh.bezierCurveTo(0.45 * s, 0.45 * s, 0.12 * s, 0.48 * s, 0, 0.28 * s);
      sh.bezierCurveTo(
        -0.12 * s,
        0.48 * s,
        -0.45 * s,
        0.45 * s,
        -0.5 * s,
        0.2 * s,
      );
      sh.bezierCurveTo(-0.55 * s, -0.05 * s, -0.15 * s, -0.3 * s, 0, -0.45 * s);
      return sh;
    };
    const outer = heart(1);
    outer.holes.push(heart(0.72));
    g.add(
      mk(
        new THREE.ShapeGeometry(outer, 16),
        dm("#ead6b0", { roughness: 1 }),
        [0, 0, 0.012],
      ),
    );
    // initials: two little strokes under the heart
    g.add(
      mk(
        gBox(),
        dm("#ead6b0", { roughness: 1 }),
        [-0.1, -0.02, 0.012],
        [0.035, 0.22, 0.004],
      ),
    );
    g.add(
      mk(
        gBox(),
        dm("#ead6b0", { roughness: 1 }),
        [0.1, -0.02, 0.012],
        [0.035, 0.22, 0.004],
      ),
    );
    return g;
  },
  door(o) {
    const g = new THREE.Group(),
      c = o.variant || "#2f6db5";
    const arch = (w, h) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0);
      s.lineTo(-w / 2, h - w / 2);
      s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
      s.lineTo(w / 2, 0);
      s.closePath();
      return s;
    };
    g.add(
      mk(
        new THREE.ExtrudeGeometry(arch(0.36, 0.5), {
          depth: 0.04,
          bevelEnabled: false,
        }),
        dm("#4a3426"),
        [0, 0, 0],
      ),
    );
    g.add(
      mk(
        new THREE.ExtrudeGeometry(arch(0.28, 0.44), {
          depth: 0.05,
          bevelEnabled: false,
        }),
        dm(c, { roughness: 0.6 }),
        [0, 0.0, 0.02],
      ),
    );
    for (let i = 0; i < 3; i++)
      g.add(
        mk(
          gBox(),
          dm(shadeHex(c, 0.7)),
          [-0.07 + i * 0.07, 0.2, 0.072],
          [0.008, 0.36, 0.004],
        ),
      );
    g.add(
      mk(
        gSphere(),
        dm("#e2b53a", { metalness: 0.6, roughness: 0.3 }),
        [0.09, 0.2, 0.08],
        0.022,
      ),
    );
    g.add(
      mk(
        gDisc(),
        dm("#f6d77a", { emissive: "#f6c45a", emissiveIntensity: 0.8 }),
        [0, 0.34, 0.073],
        0.045,
      ),
    );
    g.add(
      mk(
        gLowSphere(),
        dm("#9a9a92", { flatShading: true }),
        [0, 0.0, 0.14],
        [0.2, 0.04, 0.1],
      ),
    );
    return g;
  },
  mushrooms(o) {
    const g = new THREE.Group(),
      r = new RNG(o.seed || 3);
    const n = r.int(4, 6);
    for (let i = 0; i < n; i++) {
      const a = r.range(0, TAU),
        d = i === 0 ? 0 : r.range(0.12, 0.3);
      const h = r.range(0.14, 0.26) * (i === 0 ? 1.2 : 1),
        cr = r.range(0.1, 0.14) * (i === 0 ? 1.25 : 1);
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      g.add(
        mk(gCyl(), dm("#f2ece0"), [x, h / 2, z], [cr * 0.32, h, cr * 0.32]),
      );
      g.add(
        mk(
          gHalf(),
          dm("#cf3727", { roughness: 0.5 }),
          [x, h * 0.92, z],
          [cr, cr * 0.72, cr],
        ),
      );
      for (let k = 0; k < 6; k++) {
        const aa = r.range(0, TAU),
          el = r.range(0.25, 1.1);
        g.add(
          mk(
            gSphere(),
            dm("#fbf6ea"),
            [
              x + Math.cos(aa) * Math.cos(el) * cr,
              h * 0.92 + Math.sin(el) * cr * 0.72,
              z + Math.sin(aa) * Math.cos(el) * cr,
            ],
            cr * 0.13,
          ),
        );
      }
    }
    return g;
  },
  flowers(o) {
    const g = new THREE.Group(),
      r = new RNG(o.seed || 9);
    const cols = ["#f2cf3a", "#f4f1ea", "#9b6ad0", "#5b86d6", "#e0564a"];
    const col = r.pick(cols),
      col2 = r.pick(cols);
    const petal = sharedGeo("petal5", () => new THREE.CircleGeometry(1, 5));
    for (let i = 0; i < 9; i++) {
      const a = r.range(0, TAU),
        d = r.range(0, 0.38),
        h = r.range(0.18, 0.4);
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        top = new V3(x + r.range(-0.05, 0.05), h, z + r.range(-0.05, 0.05));
      g.add(rod(new V3(x, 0, z), top, 0.009, dm("#4f7a2f")));
      const fl = mk(
        petal,
        dm(i % 3 ? col : col2, { side: THREE.DoubleSide, roughness: 0.6 }),
        [top.x, top.y, top.z],
        0.07,
        [-Math.PI / 2 + r.range(-0.4, 0.4), 0, r.range(0, 1)],
      );
      g.add(fl);
      g.add(mk(gSphere(), dm("#e8b43a"), [top.x, top.y + 0.01, top.z], 0.022));
    }
    return g;
  },
  mistletoe(o) {
    const g = new THREE.Group(),
      r = new RNG(o.seed || 21);
    for (let i = 0; i < 36; i++) {
      const v = r.unit(new V3()).multiplyScalar(r.range(0.18, 0.32));
      const m = mk(
        gSphere(),
        dm(i % 3 ? "#9db84a" : "#87a33c"),
        [v.x, v.y, v.z],
        [0.05, 0.02, 0.12],
      );
      m.lookAt(v.clone().multiplyScalar(3));
      g.add(m);
    }
    for (let i = 0; i < 7; i++) {
      const v = r.unit(new V3()).multiplyScalar(0.27);
      g.add(
        mk(
          gSphere(),
          dm("#f4f1e2", { roughness: 0.3 }),
          [v.x, v.y, v.z],
          0.035,
        ),
      );
    }
    return g;
  },
  knothole(o) {
    const g = new THREE.Group(),
      bark = shadeHex(o.bark || "#6e6052", 0.85);
    g.add(
      mk(
        new THREE.TorusGeometry(0.15, 0.055, 8, 20),
        dm(bark, { roughness: 1 }),
        [0, 0, 0.02],
        [1, 1.35, 0.7],
      ),
    );
    g.add(
      mk(
        gDisc(),
        dm("#140e0a", { roughness: 1 }),
        [0, 0, 0.035],
        [0.15, 0.2, 1],
      ),
    );
    return g;
  },
  burl(o) {
    const g = new THREE.Group(),
      r = new RNG(o.seed || 4);
    const m = new THREE.MeshStandardMaterial({
      map: texBark(o.barkTex || "furrowed"),
      roughness: 0.95,
    });
    m.color = lin(shadeHex(o.bark || "#6e6052", 0.95));
    for (let i = 0; i < 7; i++)
      g.add(
        mk(
          gSphere(),
          m,
          [r.range(-0.14, 0.14), r.range(-0.18, 0.18), r.range(-0.02, 0.06)],
          [r.range(0.12, 0.22), r.range(0.12, 0.22), r.range(0.1, 0.16)],
        ),
      );
    return g;
  },
  lichen(o) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({
      map: texLichen(),
      alphaTest: 0.4,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    m.color = lin(o.variant || "#cdd68e");
    g.add(mk(new THREE.PlaneGeometry(0.55, 0.62), m, [0, 0, 0.02]));
    return g;
  },
};

/* Orient a decor so +Z faces `out` and +Y follows `up` (orthogonalised) */
function orientDecor(obj, out, up) {
  const Z = out.clone().normalize();
  const Y = (up || UP)
    .clone()
    .addScaledVector(Z, -Z.dot(up || UP))
    .normalize();
  if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0);
  const X = new V3().crossVectors(Y, Z).normalize();
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
export function makeDecor(spec) {
  const inner = DECOR[spec.type](spec);
  const root = new THREE.Group();
  const holder = new THREE.Group();
  holder.add(inner);
  root.add(holder);
  if (spec.out) orientDecor(holder, spec.out, spec.up || UP);
  root.userData = {
    spec,
    base: spec.pos.clone(),
    popT: spec.popT || 0.9,
    scale: spec.scale || 1,
    inner,
    anim: inner.userData.anim,
    sway: spec.sway !== false,
  };
  root.position.copy(spec.pos);
  root.scale.setScalar(0.0001);
  return root;
}
const _wo = new V3();
export function updateDecor(root, t, grow) {
  const u = root.userData;
  const k = clamp((grow - u.popT) / 0.08, 0, 1);
  root.scale.setScalar(
    Math.max(0.0001, (k < 1 ? easeOutBack(k) : 1) * u.scale),
  );
  if (u.sway) {
    windOffsetJS(u.base, _wo);
    root.position.copy(u.base).add(_wo);
  }
  if (u.anim) u.anim(t, root);
}
