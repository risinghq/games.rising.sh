import * as THREE from "three";
import { TEX } from "../../three/particles";
import type { View } from "../../three/view";
import type { P3 } from "../../three/view";

const scratch = new THREE.Color();

/** A tint as the r, g, b a particle takes. */
function rgb(tint: number): { r: number; g: number; b: number } {
  scratch.setHex(tint);
  return { r: scratch.r, g: scratch.g, b: scratch.b };
}

/** The short-lived glows and rings: blooms, muzzle flashes, blast fronts, ground rings and scorch marks. */
export class Light {
  constructor(private readonly v: View) {}

  /** A quick additive bloom. */
  flash(p: P3, scale: number, tint: number, alpha = 1): void {
    this.v.particles.spawn(
      {
        x: p.x,
        y: p.h,
        z: p.y,
        life: 110,
        tex: TEX.glow,
        size0: scale * 1.1,
        size1: scale * 1.6,
        alpha0: alpha,
        alpha1: 0,
        ...rgb(tint),
      },
      true,
    );
  }

  /** A muzzle flash: a ragged burst over a small bloom, gone in a few frames. */
  muzzle(p: P3, scale: number, tint: number): void {
    const pt = this.v.particles;
    const color = rgb(tint);
    pt.spawn(
      {
        x: p.x,
        y: p.h,
        z: p.y,
        life: 75,
        tex: TEX.flare,
        size0: scale * 1.05,
        size1: scale * 1.35,
        alpha0: 1,
        alpha1: 0.2,
        ...color,
        rot: Math.random() * Math.PI * 2,
      },
      true,
    );
    pt.spawn(
      {
        x: p.x,
        y: p.h,
        z: p.y,
        life: 110,
        tex: TEX.glow,
        size0: scale * 0.8,
        size1: scale * 1.2,
        alpha0: 0.7,
        alpha1: 0,
        ...color,
      },
      true,
    );
  }

  /** A blast's white-hot flash and the bloom that lingers a moment over it. */
  blastFlash(
    p: P3,
    size: number,
    bloomK: number,
    bloomA: number,
    dim: number,
  ): void {
    this.flash(p, size * bloomK, 0xffc870, bloomA * dim);
    this.v.particles.spawn(
      {
        x: p.x,
        y: p.h + 0.1,
        z: p.y,
        life: 130,
        tex: TEX.glow,
        size0: size * 0.75,
        size1: size * 1.2,
        alpha0: 0.9 * dim * Math.min(1, bloomA + 0.1),
        alpha1: 0,
        ...rgb(0xfff2d0),
      },
      true,
    );
  }

  /** The glow a fire casts on the smoke around it. */
  firelight(p: P3): void {
    this.v.particles.spawn(
      {
        x: p.x,
        y: p.h + 0.3,
        z: p.y,
        life: 280,
        tex: TEX.glow,
        size0: 1.2,
        size1: 1.4,
        alpha0: 0.45,
        alpha1: 0,
        ...rgb(0xff7a1e),
      },
      true,
    );
  }

  /** A blast front racing out along the ground. */
  shock(
    x: number,
    y: number,
    size: number,
    tint: number,
    alpha = 0.6,
    ms = 300,
  ): void {
    this.v.particles.spawn(
      {
        x,
        y: this.v.terrain.surfaceAt(x, y) + 0.06,
        z: y,
        life: ms,
        tex: TEX.shock,
        flat: true,
        easeOut: true,
        size0: 0.4 * size + 0.2,
        size1: 1.7 * size + 0.5,
        alpha0: alpha,
        alpha1: 0,
        ...rgb(tint),
      },
      true,
    );
  }

  /** An expanding ring on the ground. */
  pulse(x: number, y: number, tint: number, scale = 1.2, h?: number): void {
    this.v.particles.spawn(
      {
        x,
        y: (h ?? this.v.terrain.surfaceAt(x, y)) + 0.06,
        z: y,
        life: 500,
        tex: TEX.ring,
        flat: h === undefined,
        size0: 0.35 * scale,
        size1: 1.55 * scale,
        alpha0: 1,
        alpha1: 0,
        ...rgb(tint),
      },
      true,
    );
  }

  /**
   * A ring of light racing out along the ground from radius `r0` to `r1`
   * tiles over `ms` (a Goliath's build ring pulsing out as it anchors).
   */
  ring(
    x: number,
    y: number,
    tint: number,
    r0: number,
    r1: number,
    ms: number,
    alpha = 1,
  ): void {
    this.v.particles.spawn(
      {
        x,
        y: this.v.terrain.surfaceAt(x, y) + 0.08,
        z: y,
        life: ms,
        tex: TEX.ring,
        flat: true,
        easeOut: true,
        size0: r0 * 2.3,
        size1: r1 * 2.3,
        alpha0: alpha,
        alpha1: 0,
        ...rgb(tint),
      },
      true,
    );
  }

  /** A command marker where the player tapped (move / attack). */
  marker(x: number, y: number, tint: number): void {
    this.v.particles.spawn({
      x,
      y: this.v.terrain.surfaceAt(x, y) + 0.06,
      z: y,
      life: 450,
      tex: TEX.select,
      flat: true,
      size0: 1.0,
      size1: 0.25,
      alpha0: 0.95,
      alpha1: 0.1,
      ...rgb(tint),
    });
  }

  /** A scorch mark burnt into the ground. */
  scorch(x: number, y: number, size: number): void {
    const s = 0.6 + size * 0.6;
    this.v.particles.spawn({
      x,
      y: this.v.terrain.surfaceAt(x, y) + 0.03,
      z: y,
      life: 38000,
      tex: TEX.scorch,
      size0: s,
      size1: s * 1.05,
      alpha0: 0.6,
      alpha1: 0,
      ...rgb(0x14100c),
      flat: true,
      rot: Math.random() * 6.28,
    });
  }

  /** Robot Love's big moment: one huge heart swelling up, a ring of hearts flung out all round. */
  heartRing(x: number, y: number, h: number, tints: number[]): void {
    const pt = this.v.particles;
    pt.spawn(
      {
        x,
        y: h,
        z: y,
        vy: 0.35,
        life: 2600,
        tex: TEX.heart,
        size0: 0.6,
        size1: 2.6,
        alpha0: 1,
        alpha1: 0,
        ...rgb(0xff4f8f),
        easeOut: true,
      },
      false,
    );
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const sp = 1.2 + Math.random() * 1.4;
      pt.spawn(
        {
          x,
          y: h,
          z: y,
          vx: Math.cos(a) * sp,
          vz: Math.sin(a) * sp,
          vy: 0.6 + Math.random() * 1.2,
          drag: 0.6,
          life: 1600 + Math.random() * 900,
          tex: TEX.heart,
          size0: 0.26,
          size1: 0.42,
          alpha0: 1,
          alpha1: 0,
          ...rgb(tints[i % tints.length]!),
          rot: (Math.random() - 0.5) * 0.8,
          spin: (Math.random() - 0.5) * 2,
        },
        false,
      );
    }
  }
}
