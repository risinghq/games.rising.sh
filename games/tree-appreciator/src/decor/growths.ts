import * as THREE from "three";
import type { Decor } from "../differences/types.js";
import { texBark } from "../textures/bark.js";
import { texLichen, texWeb } from "../textures/scenery.js";
import { RNG, TAU, V3, lin, shadeHex } from "../util.js";
import {
  colourOf,
  dm,
  gCyl,
  gDisc,
  gHalf,
  gSphere,
  mk,
  rod,
  sharedGeometry,
} from "./kit.js";

export function web(): THREE.Group {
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
}

export function mushrooms(o: Decor): THREE.Group {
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
    g.add(mk(gCyl(), dm("#f2ece0"), [x, h / 2, z], [cr * 0.32, h, cr * 0.32]));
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
}

export function flowers(o: Decor): THREE.Group {
  const g = new THREE.Group(),
    r = new RNG(o.seed || 9);
  const cols = ["#f2cf3a", "#f4f1ea", "#9b6ad0", "#5b86d6", "#e0564a"];
  const col = r.pick(cols),
    col2 = r.pick(cols);
  const petal = sharedGeometry("petal5", () => new THREE.CircleGeometry(1, 5));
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
}

export function mistletoe(o: Decor): THREE.Group {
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
      mk(gSphere(), dm("#f4f1e2", { roughness: 0.3 }), [v.x, v.y, v.z], 0.035),
    );
  }
  return g;
}

export function knothole(o: Decor): THREE.Group {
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
    mk(gDisc(), dm("#140e0a", { roughness: 1 }), [0, 0, 0.035], [0.15, 0.2, 1]),
  );
  return g;
}

export function burl(o: Decor): THREE.Group {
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
}

export function lichen(o: Decor): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({
    map: texLichen(),
    alphaTest: 0.4,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  m.color = lin(colourOf(o.variant, "#cdd68e"));
  g.add(mk(new THREE.PlaneGeometry(0.55, 0.62), m, [0, 0, 0.02]));
  return g;
}
