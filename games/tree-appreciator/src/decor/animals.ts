import * as THREE from "three";
import { RNG, TAU, V3, shadeHex } from "../util.js";
import {
  birdOf,
  colourOf,
  dm,
  gBox,
  gCone,
  gCyl,
  gDisc,
  gHalf,
  gSphere,
  mk,
  rod,
} from "./kit.js";
import type { Decor } from "../differences/types.js";

export function bird(o: Decor): THREE.Group {
  const v = birdOf(o.variant);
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
    mk(gSphere(), dm("#141414", { roughness: 0.3 }), [0.12, 0.05, 0.13], 0.034),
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
  g.userData.anim = (t: number) => {
    const k = Math.sin(t * 0.37 + ph) > 0.2 ? 1 : 0.15;
    head.rotation.y = Math.sin(t * 1.1 + ph) * 0.7 * k;
    head.rotation.x = Math.max(0, Math.sin(t * 0.53 + ph)) * 0.25;
    tail.rotation.x =
      (v.tailUp ? -0.95 : -0.32) + Math.max(0, Math.sin(t * 3.1 + ph)) * 0.12;
  };
  return g;
}

export function nest(): THREE.Group {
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
}

export function owl(o: Decor): THREE.Group {
  const g = new THREE.Group();
  const c = colourOf(o.variant, "#7a5c42");
  g.add(mk(gSphere(), dm(c), [0, 0.42, 0], [0.3, 0.43, 0.28]));
  g.add(mk(gSphere(), dm(shadeHex(c, 1.35)), [0, 0.36, 0.1], [0.22, 0.3, 0.2]));
  g.add(
    mk(gSphere(), dm(shadeHex(c, 0.8)), [0.25, 0.42, -0.03], [0.1, 0.3, 0.22]),
  );
  g.add(
    mk(gSphere(), dm(shadeHex(c, 0.8)), [-0.25, 0.42, -0.03], [0.1, 0.3, 0.22]),
  );
  const head = new THREE.Group();
  head.position.set(0, 0.8, 0);
  head.add(mk(gSphere(), dm(c), [0, 0, 0], [0.27, 0.23, 0.25]));
  head.add(mk(gDisc(), dm("#dcc7a3"), [0, -0.01, 0.235], [0.22, 0.17, 1]));
  const eyes: THREE.Mesh[] = [];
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
  g.userData.anim = (t: number) => {
    head.rotation.y =
      Math.sin(t * 0.4 + ph) > 0.6 ? 0.9 * Math.sin(t * 0.8 + ph) : 0;
    const blink = Math.sin(t * 0.9 + ph) > 0.97 ? 0.15 : 1;
    for (const e of eyes) e.scale.y = 0.04 * blink;
  };
  return g;
}

export function squirrel(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    c = colourOf(o.variant, "#a0522d"),
    c2 = shadeHex(c, 1.15);
  g.add(mk(gSphere(), dm(c), [0, 0.26, 0], [0.17, 0.23, 0.2], [-0.25, 0, 0]));
  g.add(mk(gSphere(), dm("#ead2ad"), [0, 0.24, 0.1], [0.12, 0.17, 0.1]));
  g.add(mk(gSphere(), dm(c), [0, 0.52, 0.1], 0.13));
  g.add(
    mk(gCone(), dm(c), [0.07, 0.66, 0.06], [0.035, 0.09, 0.035], [0, 0, -0.2]),
  );
  g.add(
    mk(gCone(), dm(c), [-0.07, 0.66, 0.06], [0.035, 0.09, 0.035], [0, 0, 0.2]),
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
  g.userData.anim = (t: number) => {
    tail.rotation.x =
      Math.sin(t * 2.2 + ph) * 0.12 * (Math.sin(t * 0.5 + ph) > 0 ? 1 : 0.2);
  };
  return g;
}

export function butterfly(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    c = colourOf(o.variant, "#f08a24");
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.2, 0.25, 0.55, 0.35, 0.52, 0.08);
  sh.bezierCurveTo(0.5, -0.05, 0.3, -0.05, 0.25, -0.05);
  sh.bezierCurveTo(0.38, -0.2, 0.3, -0.38, 0.12, -0.3);
  sh.bezierCurveTo(0.05, -0.25, 0.02, -0.1, 0, 0);
  const wg = new THREE.ShapeGeometry(sh);
  const wm = dm(c, { side: THREE.DoubleSide, roughness: 0.6 });
  const edge = dm(shadeHex(c, 0.35), { side: THREE.DoubleSide });
  const mkWing = (s: number) => {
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
  g.userData.anim = (t: number) => {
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
}

export function snail(): THREE.Group {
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
}
