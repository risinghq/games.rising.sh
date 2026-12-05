// What a character wears: hats, glasses, shawls and the rest, each fitted to the rig under construction.
import * as THREE from "three";
import { PI, M, C, part, ICO0, ICO1, CYL, CYL8, CONE, BOX } from "../kit.js";
import type { Look, Mat } from "./species.js";

/** The rig under construction, as an accessory sees it. */
export interface Fit {
  root: THREE.Group;
  body: THREE.Bone;
  head: THREE.Bone;
  hips: THREE.Bone[];
  shoulders: THREE.Bone[];
  sp: Look;
  top: number;
}
interface AccOpts {
  color?: number;
  band?: number;
  spots?: boolean;
  pin?: number;
  style?: string;
  back?: boolean;
  bill?: number;
}
/** An accessory: its name, or its name with options. */
export type AccSpec = string | [string, AccOpts];
type Acc = (f: Fit, o: AccOpts, c: Mat) => void;

// Each gets the rig under construction and options.
const ACC = {
  // straw sun hat: the farmer's, Grandpa's lucky hat, the Ladybug Lady's (red, spotted)
  hat(f, o, c) {
    const y = f.top - 0.04,
      straw = c(o.color ?? 0xd8bc72);
    part(CYL8, straw, [0, y, -0.02], [0.43, 0.03, 0.43], [-0.1, 0, 0], f.head);
    part(
      CYL8,
      straw,
      [0, y + 0.1, -0.03],
      [0.22, 0.17, 0.22],
      [-0.1, 0, 0],
      f.head,
    );
    part(
      CYL8,
      c(o.band ?? 0xb5543f),
      [0, y + 0.045, -0.025],
      [0.228, 0.05, 0.228],
      [-0.1, 0, 0],
      f.head,
    );
    if (o.spots)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2 + 0.3;
        part(
          ICO0,
          c(0x2d2a28),
          [
            Math.cos(a) * 0.33,
            y + 0.02 + Math.sin(a) * 0.035,
            -0.02 + Math.sin(a) * 0.33,
          ],
          [0.045, 0.012, 0.045],
          [-0.1, 0, 0],
          f.head,
        );
      }
  },
  // the player farmer's denim overalls
  overalls(f, o, c) {
    const d = c(o.color ?? 0x5b7499),
      btn = c(0xe5c66b);
    if (f.sp.flump) {
      // a seal's overalls: a bib and straps over the chest
      part(
        ICO1,
        d,
        [0, 0.42, 0.12],
        [0.315, 0.26, 0.315],
        [-0.35, 0, 0],
        f.body,
      );
      part(BOX, d, [0, 0.62, 0.36], [0.2, 0.17, 0.04], [-0.6, 0, 0], f.body);
      for (const sx of [-1, 1])
        part(
          ICO0,
          btn,
          [sx * 0.07, 0.69, 0.33],
          [0.026, 0.026, 0.02],
          [0, 0, 0],
          f.body,
        );
      return;
    }
    part(ICO1, d, [0, 0.45, 0.012], [0.322, 0.2, 0.283], [0, 0, 0], f.body);
    part(BOX, d, [0, 0.64, 0.262], [0.22, 0.19, 0.04], [-0.27, 0, 0], f.body);
    for (const sx of [-1, 1]) {
      part(
        new THREE.TorusGeometry(1, 0.11, 4, 10, PI).rotateY(PI / 2),
        d,
        [sx * 0.105, 0.69, 0.0],
        [0.2, 0.2, 0.25],
        [0, 0, 0],
        f.body,
      );
      part(
        ICO0,
        btn,
        [sx * 0.08, 0.715, 0.262],
        [0.028, 0.028, 0.02],
        [0, 0, 0],
        f.body,
      );
    }
    for (const hip of f.hips)
      part(CYL, d, [0, -0.09, 0], [0.105, 0.2, 0.105], [0, 0, 0], hip);
  },
  // Gran's reading glasses (and Edna's gold pair)
  glasses(f, o, c) {
    const m = c(o.color ?? 0x3a3330),
      ez = (f.sp.eyeZ ?? 0.29) + 0.035,
      ey = f.sp.eyeY ?? 0.05,
      ex = f.sp.eyeX ?? 0.12;
    const ring = new THREE.TorusGeometry(0.068, 0.013, 4, 12);
    for (const sx of [-1, 1]) {
      part(ring, m, [sx * ex, ey, ez], [1, 1, 1], [0, sx * 0.18, 0], f.head);
      part(
        BOX,
        m,
        [sx * (ex + 0.07), ey + 0.01, ez - 0.12],
        [0.012, 0.012, 0.22],
        [0, sx * -0.25, 0],
        f.head,
      );
    }
    part(
      BOX,
      m,
      [0, ey + 0.01, ez + 0.01],
      [ex * 2 - 0.13, 0.012, 0.012],
      [0, 0, 0],
      f.head,
    );
  },
  // Gran's knitted shawl (also Old Moss's mossy one)
  shawl(f, o, c) {
    const k = c(o.color ?? 0x9d86b8);
    part(
      new THREE.ConeGeometry(1, 1, 9),
      k,
      [0, 0.8, -0.01],
      [0.37, 0.27, 0.33],
      [0, 0, 0],
      f.body,
    );
    part(
      ICO0,
      c(o.pin ?? 0xe5c66b),
      [0, 0.73, 0.29],
      [0.04, 0.04, 0.03],
      [0, 0, 0],
      f.body,
    );
  },
  // a sash with a medal (the Mayor, judges)
  sash(f, o, c) {
    part(
      new THREE.TorusGeometry(1, 0.06, 4, 18).rotateX(PI / 2),
      c(o.color ?? 0xb5543f),
      [0, 0.6, 0.02],
      [0.318, 1, 0.29],
      [0, 0, 0.62],
      f.body,
    );
    part(
      ICO1,
      c(0xe5c66b),
      [0.1, 0.62, 0.27],
      [0.055, 0.055, 0.025],
      [0, 0.2, 0],
      f.body,
    );
  },
  // a torch in the right paw; the lens glows (its own small mesh so it can be emissive)
  flashlight(f, _o, c) {
    const arm = f.shoulders[1];
    if (!arm) return;
    part(
      CYL8,
      c(0x3a3f43),
      [0, -0.3, 0.07],
      [0.045, 0.2, 0.045],
      [PI / 2, 0, 0],
      arm,
    );
    const lens = part(
      CYL8,
      M(0xfff1b8, { emissive: 0xffe08a, emissiveIntensity: 1.4 }),
      [0, -0.3, 0.175],
      [0.05, 0.02, 0.05],
      [PI / 2, 0, 0],
      arm,
    );
    lens.userData.keep = true;
    lens.castShadow = false;
  },
  cap(f, o, c) {
    const col = c(o.color ?? 0x34445a),
      y = f.top,
      style = o.style ?? "baseball",
      fwd = o.back ? -1 : 1;
    if (style === "beanie") {
      part(ICO1, col, [0, y - 0.07, -0.01], [0.3, 0.2, 0.3], [0, 0, 0], f.head);
      part(
        ICO0,
        c(0xefe5c8),
        [0, y + 0.12, -0.01],
        [0.07, 0.07, 0.07],
        [0, 0, 0],
        f.head,
      );
    } else if (style === "police") {
      part(
        CYL8,
        col,
        [0, y + 0.03, -0.01],
        [0.27, 0.12, 0.27],
        [-0.08, 0, 0],
        f.head,
      );
      part(
        CYL8,
        col,
        [0, y + 0.1, 0.0],
        [0.31, 0.05, 0.31],
        [-0.12, 0, 0],
        f.head,
      );
      part(
        BOX,
        c(0x1d2420),
        [0, y - 0.02, 0.27],
        [0.24, 0.02, 0.14],
        [0.25, 0, 0],
        f.head,
      );
      part(
        ICO0,
        c(0xe5c66b),
        [0, y + 0.05, 0.27],
        [0.045, 0.05, 0.02],
        [0, 0, 0],
        f.head,
      );
    } else {
      part(ICO1, col, [0, y - 0.05, 0], [0.3, 0.17, 0.3], [0, 0, 0], f.head);
      part(
        BOX,
        style === "hard" ? col : c(o.bill ?? o.color ?? 0x34445a),
        [0, y - 0.08, fwd * 0.27],
        [style === "hard" ? 0.36 : 0.22, 0.02, style === "hard" ? 0.1 : 0.18],
        [fwd * 0.12, 0, 0],
        f.head,
      );
      if (style === "hard")
        part(
          CYL8,
          col,
          [0, y - 0.07, 0],
          [0.34, 0.02, 0.34],
          [0, 0, 0],
          f.head,
        );
    }
  },
  tophat(f, o, c) {
    const col = c(o.color ?? 0x2d2c30),
      y = f.top - 0.01;
    part(CYL8, col, [0, y, 0], [0.27, 0.025, 0.27], [-0.06, 0, 0.08], f.head);
    part(
      CYL8,
      col,
      [0.01, y + 0.17, 0],
      [0.16, 0.32, 0.16],
      [-0.06, 0, 0.08],
      f.head,
    );
    part(
      CYL8,
      c(o.band ?? 0xb5543f),
      [0.005, y + 0.05, 0],
      [0.165, 0.05, 0.165],
      [-0.06, 0, 0.08],
      f.head,
    );
  },
  // Edna's editor's visor
  // Edna's editor's visor: a band hugging the head where it's widest, and a green brim in front
  visor(f, o, c) {
    const col = c(o.color ?? 0x5f8f6a),
      [sx, sy, sz] = f.sp.skull ?? [0.34, 0.31, 0.32],
      y = sy * 0.4,
      k = Math.sqrt(1 - 0.16) + 0.02;
    part(
      new THREE.TorusGeometry(1, 0.035, 4, 20).rotateX(PI / 2),
      c(0x3a4a40),
      [0, y, 0],
      [sx * k, 0.7, sz * k],
      [0, 0, 0],
      f.head,
    );
    part(
      new THREE.CylinderGeometry(1, 1, 1, 12, 1, false, -0.85, 1.7),
      col,
      [0, y + 0.01, 0.05],
      [sx * 0.95, 0.018, sz * 1.15],
      [0.18, 0, 0],
      f.head,
    );
  },
  apron(f, o, c) {
    const col = c(o.color ?? 0x6f8b7b);
    part(BOX, col, [0, 0.5, 0.29], [0.3, 0.34, 0.03], [-0.12, 0, 0], f.body);
    part(
      new THREE.TorusGeometry(1, 0.05, 4, 16).rotateX(PI / 2),
      col,
      [0, 0.62, 0.02],
      [0.3, 1, 0.27],
      [0, 0, 0],
      f.body,
    );
  },
  headphones(f, o, c) {
    const band = c(0x2d2a28),
      cup = c(o.color ?? 0xd9782d),
      r = (f.sp.skull?.[0] ?? 0.34) + 0.03;
    part(
      new THREE.TorusGeometry(1, 0.08, 4, 14, PI),
      band,
      [0, 0.03, -0.03],
      [r, r * 0.95, r],
      [0, 0, 0],
      f.head,
    );
    for (const sx of [-1, 1])
      part(
        CYL8,
        cup,
        [sx * r, 0.0, -0.03],
        [0.1, 0.07, 0.1],
        [0, 0, PI / 2],
        f.head,
      );
  },
  // hi-vis vest (Howie)
  vest(f, o, c) {
    part(
      ICO1,
      c(o.color ?? 0xf08a3c),
      [0, 0.6, -0.01],
      [0.318, 0.3, 0.272],
      [0, 0, 0],
      f.body,
    );
    part(
      new THREE.TorusGeometry(1, 0.07, 4, 18).rotateX(PI / 2),
      c(0xf2e7a0),
      [0, 0.55, -0.01],
      [0.33, 1, 0.29],
      [0, 0, 0],
      f.body,
    );
  },
  bandana(f, o, c) {
    const col = c(o.color ?? 0xb5543f);
    part(
      new THREE.TorusGeometry(1, 0.06, 4, 16).rotateX(PI / 2),
      col,
      [0, 0.86, 0.02],
      [0.2, 1, 0.19],
      [0.15, 0, 0],
      f.body,
    );
    part(
      CONE,
      col,
      [0, 0.78, 0.2],
      [0.13, 0.16, 0.05],
      [PI - 0.35, 0, 0],
      f.body,
    );
  },
  flatcap(f, o, c) {
    const col = c(o.color ?? 0x6b6a62),
      y = f.top - 0.03;
    part(ICO1, col, [0, y, 0.03], [0.31, 0.1, 0.34], [0.12, 0, 0], f.head);
    part(BOX, col, [0, y - 0.04, 0.3], [0.26, 0.02, 0.12], [0.3, 0, 0], f.head);
  },
} satisfies Record<string, Acc>;
const ACC_BY_NAME: Record<string, Acc> = ACC;

// Put each accessory on the rig; they keep their own colours (Gran is greyer; her shawl isn't).
export function wear(f: Fit, accessories: AccSpec[] = []) {
  for (const a of accessories)
    ACC_BY_NAME[typeof a === "string" ? a : a[0]]?.(
      f,
      typeof a === "string" ? {} : a[1],
      C,
    );
}
