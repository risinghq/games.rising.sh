import type { Biome } from "../../../sim/types";
import { TEX, type EmitCfg } from "../../three/particles";

const DUST_TINT: Record<Biome, number> = {
  temperate: 0x8a7453,
  desert: 0xd8b77a,
  arctic: 0xf2f6ff,
  volcanic: 0x5d5752,
  tropical: 0xe6dcc4,
};
/** Smoke leans gently downwind: away from the sun, to the south-east. */
const WIND: [number, number] = [0.16, 0.08];

/** Thick, sun-lit battle smoke: dark at the source, thinning to grey as it climbs. */
export const SMOKE: EmitCfg = {
  tex: TEX.puff,
  tex2: TEX.puff2,
  life: [1000, 1800],
  speed: [0.06, 0.3],
  up: [0.35, 0.75],
  size: [0.42, 0.56],
  grow: [2.2, 3],
  alpha: [0.72, 0],
  tints: [0x47433f, 0x3a3734, 0x524d47],
  end: 0x8f8a83,
  drag: 0.6,
  spin: 0.5,
  rot: 0.4,
  wind: WIND,
  fadeIn: 0.1,
  easeOut: true,
};
/** The rail rifle's ionised wake, glowing a moment along the shot's line. */
export const RAIL_WAKE: EmitCfg = {
  tex: TEX.glow,
  additive: true,
  life: [260, 420],
  speed: [0, 0.05],
  up: [0.02, 0.08],
  size: [0.1, 0.14],
  grow: [1.6, 2.2],
  alpha: [0.55, 0],
  tints: [0xffe9b8, 0xfff4d8],
  end: 0xff9a3a,
};
/** Grey smoke off a damaged building's roof. */
export const DAMAGE_SMOKE: EmitCfg = {
  ...SMOKE,
  life: [1500, 2400],
  up: [0.5, 0.85],
  size: [0.38, 0.5],
  grow: [2.6, 3.4],
  alpha: [0.62, 0],
  tints: [0x6e6962, 0x7a756d],
  end: 0xa8a39b,
  wind: [0.4, 0.2],
};
/** Black smoke billowing off a burning one. Both lean well downwind, so the plume shows against the ground, not just the dark roof. */
export const BURN_SMOKE: EmitCfg = {
  ...SMOKE,
  life: [1800, 2800],
  up: [0.6, 1.0],
  size: [0.5, 0.65],
  grow: [2.8, 3.6],
  alpha: [0.82, 0],
  tints: [0x3a3633, 0x45403b, 0x4f4a44],
  end: 0x8a857e,
  wind: [0.4, 0.2],
};
/** Pale gun smoke at a muzzle. */
export const GUNSMOKE: EmitCfg = {
  tex: TEX.puff,
  tex2: TEX.puff2,
  life: [450, 800],
  speed: [0.05, 0.2],
  up: [0.15, 0.35],
  size: [0.16, 0.22],
  grow: [2, 2.8],
  alpha: [0.5, 0],
  tints: [0xb8b2a8, 0xa39d94],
  end: 0xd6d1c8,
  drag: 0.5,
  spin: 0.4,
  rot: 0.4,
  wind: WIND,
  fadeIn: 0.15,
  easeOut: true,
};
/** Flames licking a burning building: hot yellow cooling to red as they rise and shrink. */
export const FIRE: EmitCfg = {
  tex: TEX.fire,
  additive: true,
  life: [320, 620],
  speed: [0.05, 0.3],
  up: [0.6, 1.2],
  size: [0.55, 0.75],
  grow: [0.45, 0.7],
  alpha: [0.85, 0],
  tints: [0xffc257, 0xff9a2e, 0xffd98a],
  end: 0xc23a10,
  drag: 0.5,
  spin: 2.5,
};
export const SPARKS: EmitCfg = {
  tex: TEX.spark,
  additive: true,
  life: [150, 450],
  speed: [1, 4],
  up: [0.5, 2.6],
  size: [0.18, 0.26],
  grow: [0.2, 0.3],
  alpha: [1, 0],
  tints: [0xffffff, 0xfff0c0],
  end: 0xff8a2a,
  gravity: -6,
};
/** Glowing bits tossed out of a big blast that drift down. */
export const EMBERS: EmitCfg = {
  tex: TEX.glow,
  additive: true,
  life: [600, 1100],
  speed: [0.5, 1.7],
  up: [1.4, 3],
  size: [0.1, 0.15],
  grow: [0.4, 0.6],
  alpha: [1, 0],
  tints: [0xffd27a, 0xffb347],
  end: 0xff3a0a,
  gravity: -2.6,
  drag: 0.55,
};
export const DEBRIS: EmitCfg = {
  tex: TEX.chunk,
  tex2: TEX.debris,
  life: [600, 950],
  speed: [0.8, 2.6],
  up: [2, 3.6],
  size: [0.12, 0.2],
  grow: [0.8, 1],
  alpha: [1, 0.5],
  tints: [0x5d6168, 0x4c4741, 0x6e655a, 0x3c3f44],
  gravity: -9.5,
  spin: 14,
};
export const TRAIL: EmitCfg = {
  tex: TEX.smoke,
  life: [320, 600],
  speed: [0, 0.06],
  up: [0.04, 0.14],
  size: [0.16, 0.21],
  grow: [2.4, 3.2],
  alpha: [0.5, 0],
  tints: [0xdedad3],
  end: 0xb4b0aa,
  wind: WIND,
  fadeIn: 0.08,
  easeOut: true,
};
/** The rocket motor's flame at the tail (a fresh one every frame reads as a steady burn). */
export const EXHAUST_PUFF: EmitCfg = {
  tex: TEX.fire,
  additive: true,
  life: [50, 90],
  size: [0.13, 0.17],
  grow: [0.5, 0.7],
  alpha: [0.9, 0],
  tints: [0xffd27a, 0xffb347],
  end: 0xff6a1e,
};
/** Spray thrown up where a blast or a falling hull hits the water. */
export const SPLASH: EmitCfg = {
  tex: TEX.puff,
  tex2: TEX.puff2,
  life: [450, 800],
  speed: [0.4, 1.1],
  up: [1.2, 2.4],
  size: [0.16, 0.24],
  grow: [1.8, 2.4],
  alpha: [0.75, 0],
  tints: [0xe8f4ff, 0xcfe6f5],
  end: 0xffffff,
  gravity: -4,
  drag: 0.5,
  rot: 0.5,
  easeOut: true,
};
/** Mist kicked off the water (a hover hull's wake, a small splash). */
export const SPRAY: EmitCfg = {
  tex: TEX.puff,
  tex2: TEX.puff2,
  life: [350, 650],
  speed: [0.05, 0.2],
  up: [0.1, 0.3],
  size: [0.14, 0.2],
  grow: [2, 2.6],
  alpha: [0.45, 0],
  tints: [0xeef6ff, 0xd6e8f4],
  drag: 0.6,
  rot: 0.5,
  fadeIn: 0.1,
  easeOut: true,
};
/** Molten spatter flung up where something plunges into the lava, crusting dark as it falls back (light would vanish on the glow). */
export const LAVA_GOUT: EmitCfg = {
  tex: TEX.fire,
  life: [380, 650],
  speed: [0.4, 1.1],
  up: [1.4, 2.6],
  size: [0.13, 0.19],
  grow: [0.8, 1],
  alpha: [1, 0.35],
  tints: [0xffc040, 0xff9a2e],
  end: 0x3a1a10,
  gravity: -6,
  drag: 0.7,
  spin: 3,
};
export const HEAL: EmitCfg = {
  tex: TEX.spark,
  additive: true,
  life: [300, 600],
  speed: [0.1, 0.4],
  up: [0.4, 0.9],
  size: [0.22, 0.3],
  grow: [0, 0.1],
  alpha: [1, 0],
  tints: [0x7dff9a],
};
/** Steam venting off a Goliath's hydraulics (packing up, a Gantry finishing one): white, quick, rising and thinning downwind. */
export const STEAM: EmitCfg = {
  tex: TEX.puff,
  tex2: TEX.puff2,
  life: [550, 950],
  speed: [0.15, 0.45],
  up: [0.6, 1.0],
  size: [0.16, 0.24],
  grow: [2.4, 3.2],
  alpha: [0.6, 0],
  tints: [0xe8eef2, 0xdfe6ea],
  end: 0xf6f8fa,
  drag: 0.55,
  spin: 0.4,
  rot: 0.4,
  wind: [0.3, 0.12],
  fadeIn: 0.12,
  easeOut: true,
};
/** Hearts bubbling up out of a Goliath in love: pink and red, rising, rocking and fading. */
export const HEARTS: EmitCfg = {
  tex: TEX.heart,
  life: [1600, 2500],
  speed: [0.1, 0.35],
  up: [0.5, 0.9],
  size: [0.26, 0.4],
  grow: [1.15, 1.5],
  alpha: [1, 0],
  tints: [0xff5fa2, 0xff3b6b, 0xff8cc6, 0xe0245e],
  drag: 0.5,
  spin: 0.9,
  rot: 0.35,
  fadeIn: 0.08,
  easeOut: true,
};
/** A welding arc's spatter: white-hot, cooling to amber, falling. */
export const WELD: EmitCfg = {
  tex: TEX.spark,
  additive: true,
  life: [180, 420],
  speed: [0.6, 2.2],
  up: [0.2, 1.6],
  size: [0.1, 0.16],
  grow: [0.2, 0.3],
  alpha: [1, 0],
  tints: [0xffffff, 0xfff4d0],
  end: 0xffa040,
  gravity: -7,
};

/** Sparks recoloured and slowed to float (a lava splash's embers). */
export function tintedSparks(tints: number[]): EmitCfg {
  return { ...SPARKS, tints, end: tints[0], gravity: -2 };
}

/** The emitters whose look depends on the map's biome. */
export interface BiomeEmitters {
  /** A puff of dust off the ground. */
  dust: EmitCfg;
  /** Dirt thrown out along the ground by a blast. */
  kick: EmitCfg;
  /** Blast smoke: paler ash over the dark volcanic ground, where black smoke would vanish. */
  smoke: EmitCfg;
  /** The tints of a big blast's smoke pillar. */
  plumeTints: number[];
  /** The map's liquid is lava (else water or icy water). */
  lava: boolean;
}

export function biomeEmitters(biome: Biome): BiomeEmitters {
  const tint = DUST_TINT[biome];
  const ash = biome === "volcanic";
  return {
    dust: {
      tex: TEX.puff,
      tex2: TEX.puff2,
      life: [500, 900],
      speed: [0.03, 0.15],
      up: [0.05, 0.22],
      size: [0.2, 0.28],
      grow: [2.4, 3],
      alpha: [0.42, 0],
      tints: [tint],
      drag: 0.7,
      rot: 0.5,
      fadeIn: 0.1,
      easeOut: true,
    },
    kick: {
      tex: TEX.puff,
      tex2: TEX.puff2,
      life: [550, 950],
      speed: [1.3, 2.4],
      up: [0.05, 0.3],
      size: [0.2, 0.3],
      grow: [2, 2.8],
      alpha: [0.6, 0],
      tints: [tint],
      drag: 0.06,
      rot: 0.5,
      fadeIn: 0.05,
      easeOut: true,
    },
    smoke: ash
      ? { ...SMOKE, tints: [0x6a645d, 0x5d5852, 0x77716a], end: 0xaaa49c }
      : SMOKE,
    plumeTints: ash
      ? [0x57524c, 0x625c56, 0x6d6760]
      : [0x2c2a28, 0x353230, 0x403b37],
    lava: ash,
  };
}
