import * as THREE from "three";
import type { Decor } from "../differences/types.js";
import { texSoftDot } from "../textures/scenery.js";
import { TAU, UP, V3, lin, shadeHex } from "../util.js";
import {
  colourOf,
  dm,
  gBox,
  gCone,
  gCyl,
  gDisc,
  gLowSphere,
  gSphere,
  mk,
  pairOf,
  rod,
} from "./kit.js";

export function kite(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    [ca, cb] = pairOf(o.variant, ["#e04a3a", "#f4d14a"]);
  const P = {
    top: [0, 0.55, 0],
    r: [0.38, 0.05, 0],
    bot: [0, -0.75, 0],
    l: [-0.38, 0.05, 0],
    c: [0, 0.05, 0],
  };
  const tri = (a: number[], b: number[], c: number[]) => {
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
  const bows: THREE.Group[] = [];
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
  g.userData.anim = (t: number) => {
    bows.forEach((b, i) => {
      b.position.x = Math.sin(t * 2.2 + ph + i * 0.7) * 0.05 * (i + 1);
    });
    tail.rotation.z = Math.sin(t * 0.9 + ph) * 0.15;
  };
  return g;
}

export function swing(o: Decor): THREE.Group {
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
  g.userData.anim = (t: number) => {
    sw.rotation.x = Math.sin(t * 1.15 + ph) * 0.07;
  };
  return g;
}

export function lantern(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    night = o.night || 0;
  const body = new THREE.Group();
  g.add(body);
  body.add(rod(new V3(0, 0, 0), new V3(0, -0.38, 0), 0.01, dm("#2a2220")));
  body.add(
    mk(
      gSphere(),
      dm(colourOf(o.variant, "#d9483b"), {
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
  g.userData.anim = (t: number) => {
    body.rotation.z = Math.sin(t * 1.3 + ph) * 0.06;
    body.rotation.x = Math.sin(t * 0.9 + ph) * 0.04;
  };
  return g;
}

export function birdhouse(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    c = colourOf(o.variant, "#7fa7c9");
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
}

export function ribbon(o: Decor): THREE.Group {
  const radius = o.r ?? 0;
  const g = new THREE.Group(),
    c = colourOf(o.variant, "#d7263d");
  const band = mk(
    new THREE.TorusGeometry(Math.max(0.05, radius * 1.12), 0.035, 6, 18),
    dm(c, { roughness: 0.6 }),
  );
  band.quaternion.setFromUnitVectors(new V3(0, 0, 1), o.tangent || UP);
  g.add(band);
  const tails: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const t = new THREE.Group();
    t.position.set(s * 0.03, -radius * 1.1, 0);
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
  g.userData.anim = (t: number) => {
    tails.forEach((tl, i) => {
      tl.rotation.z = Math.sin(t * 2.6 + ph + i) * 0.22 + (i ? 0.12 : -0.12);
      tl.rotation.x = Math.sin(t * 1.9 + ph + i * 2) * 0.2;
    });
  };
  return g;
}

export function chime(): THREE.Group {
  const g = new THREE.Group(),
    body = new THREE.Group();
  g.add(body);
  body.add(rod(new V3(0, 0, 0), new V3(0, -0.3, 0), 0.008, dm("#2a2220")));
  body.add(mk(gCyl(), dm("#8b5a36"), [0, -0.31, 0], [0.14, 0.03, 0.14]));
  const metal = dm("#cfd5de", { metalness: 0.85, roughness: 0.25 });
  const tubes: THREE.Group[] = [];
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
  g.userData.anim = (t: number) => {
    body.rotation.z = Math.sin(t * 1.4 + ph) * 0.07;
    tubes.forEach((tb, i) => {
      tb.rotation.x = Math.sin(t * 2.3 + i * 1.3 + ph) * 0.12;
    });
  };
  return g;
}

export function heart(): THREE.Group {
  const g = new THREE.Group();
  const heart = (s: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.45 * s);
    sh.bezierCurveTo(0.15 * s, -0.3 * s, 0.55 * s, -0.05 * s, 0.5 * s, 0.2 * s);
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
}

export function door(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    c = colourOf(o.variant, "#2f6db5");
  const arch = (w: number, h: number) => {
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
}
