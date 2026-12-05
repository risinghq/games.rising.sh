import type { Biome } from "../../sim/types";

export type RGB = readonly [number, number, number];
const hex = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

export interface Palette {
  ground: RGB;
  ground2: RGB;
  cover: number;
  rough: RGB;
  rough2: RGB;
  rockLit: RGB;
  rock: RGB;
  rockDark: RGB;
  scrap: RGB;
  rust: RGB;
  metal: RGB;
  bank: RGB;
  water: RGB;
  abyss: RGB;
  foam: RGB;
  road: RGB;
  curb: RGB;
  forest: RGB;
  moss: RGB;
  needles: RGB;
  crystalBed: RGB;
  crystal: RGB;
  glint: RGB;
  deck: RGB;
  rail: RGB;
  shallows: RGB;
  stones: RGB;
  /** How much the banks darken the ground (wet soil). */
  wet: number;
  /** Per-pixel grain and low-frequency brightness amplitudes. */
  grain: number;
  low: number;
}

// colours from the built-in maps' painted art (per-terrain medians, see art/terrain.py for the looks)
export const PAL: Record<Biome, Palette> = {
  temperate: {
    ground: hex(0x5e7826),
    ground2: hex(0x6e7430),
    cover: 0.35,
    rough: hex(0x6a5236),
    rough2: hex(0x4e3f2a),
    rockLit: hex(0x86827a),
    rock: hex(0x605d57),
    rockDark: hex(0x34322f),
    scrap: hex(0x4d4528),
    rust: hex(0x8c4a22),
    metal: hex(0x8a8c88),
    bank: hex(0x2f7476),
    water: hex(0x0f4a5e),
    abyss: hex(0x0b3550),
    foam: hex(0xc8dcd4),
    road: hex(0x77705f),
    curb: hex(0x4f4a3e),
    forest: hex(0x34431b),
    moss: hex(0x4e5f22),
    needles: hex(0x6c6a2c),
    crystalBed: hex(0x4a4a2a),
    crystal: hex(0x5fd8c8),
    glint: hex(0xe8fff8),
    deck: hex(0x8a7a64),
    rail: hex(0x4a3c2e),
    shallows: hex(0x5f8a7c),
    stones: hex(0x8a8a78),
    wet: 0.28,
    grain: 0.07,
    low: 0.08,
  },
  desert: {
    ground: hex(0xc48f54),
    ground2: hex(0xdcae6e),
    cover: 0.4,
    rough: hex(0x8c6d4f),
    rough2: hex(0x6e5238),
    rockLit: hex(0xc8774a),
    rock: hex(0x9c5734),
    rockDark: hex(0x5a2c1a),
    scrap: hex(0x73573e),
    rust: hex(0x9a4a22),
    metal: hex(0x9a948a),
    bank: hex(0x3a9a90),
    water: hex(0x146c7a),
    abyss: hex(0x0e5468),
    foam: hex(0xeee8d0),
    road: hex(0x957552),
    curb: hex(0x6a5038),
    forest: hex(0x4e5018),
    moss: hex(0x6a6a24),
    needles: hex(0x8a7a3a),
    crystalBed: hex(0x7a6240),
    crystal: hex(0x6ee0d0),
    glint: hex(0xfff8e8),
    deck: hex(0x9e7852),
    rail: hex(0x5a4028),
    shallows: hex(0x6fb0a0),
    stones: hex(0xb08a60),
    wet: 0.3,
    grain: 0.06,
    low: 0.07,
  },
  arctic: {
    ground: hex(0xc8d6ee),
    ground2: hex(0xe6eef9),
    cover: 0.3,
    rough: hex(0x7c7c86),
    rough2: hex(0xa8b0c0),
    rockLit: hex(0x8a92a0),
    rock: hex(0x4a505c),
    rockDark: hex(0x262a34),
    scrap: hex(0x6e707a),
    rust: hex(0x7a4a34),
    metal: hex(0x9aa0aa),
    bank: hex(0x46688a),
    water: hex(0x1e3a5a),
    abyss: hex(0x132a46),
    foam: hex(0xe8f2ff),
    road: hex(0x8a8e98),
    curb: hex(0x5e626c),
    forest: hex(0x46525e),
    moss: hex(0x5e6c78),
    needles: hex(0x2e3a3a),
    crystalBed: hex(0x66727a),
    crystal: hex(0x7ae8e0),
    glint: hex(0xffffff),
    deck: hex(0x735f50),
    rail: hex(0x3a3430),
    shallows: hex(0x86a8cc),
    stones: hex(0xb8c4d4),
    wet: 0.12,
    grain: 0.045,
    low: 0.05,
  },
  volcanic: {
    ground: hex(0x504b47),
    ground2: hex(0x413c39),
    cover: 0.45,
    rough: hex(0x6c4232),
    rough2: hex(0x523228),
    rockLit: hex(0x4a4240),
    rock: hex(0x2a2423),
    rockDark: hex(0x141010),
    scrap: hex(0x3f2d24),
    rust: hex(0x8a3e1c),
    metal: hex(0x6e6a66),
    // lava: crust at the banks, molten toward the middle (glow below)
    bank: hex(0x3a2a22),
    water: hex(0x6a2c14),
    abyss: hex(0x7a3014),
    foam: hex(0xffc050),
    road: hex(0x3c3735),
    curb: hex(0x221e1c),
    forest: hex(0x3e3532),
    moss: hex(0x524842),
    needles: hex(0x1e1816),
    crystalBed: hex(0x3e3328),
    crystal: hex(0xe070ff),
    glint: hex(0xfff0ff),
    deck: hex(0x6c6660),
    rail: hex(0x34302c),
    shallows: hex(0x4a3226),
    stones: hex(0x2a2220),
    wet: 0,
    grain: 0.07,
    low: 0.06,
  },
  tropical: {
    ground: hex(0x86a056),
    ground2: hex(0xe2d8b2),
    cover: 0.12,
    rough: hex(0x6a6650),
    rough2: hex(0x52503e),
    rockLit: hex(0xc2bcaa),
    rock: hex(0x8c8778),
    rockDark: hex(0x4e5048),
    scrap: hex(0x62644d),
    rust: hex(0x8a5230),
    metal: hex(0x9a9c94),
    bank: hex(0x4fcabb),
    water: hex(0x017a96),
    abyss: hex(0x02385a),
    foam: hex(0xf2faf8),
    road: hex(0x8a7a5c),
    curb: hex(0x625640),
    forest: hex(0x2e5420),
    moss: hex(0x3e6e28),
    needles: hex(0x5a7a30),
    crystalBed: hex(0x5a613e),
    crystal: hex(0x60f0d8),
    glint: hex(0xffffff),
    deck: hex(0x8a735a),
    rail: hex(0x4a3c2e),
    shallows: hex(0x5cd6c4),
    stones: hex(0xd8d0b0),
    wet: 0.22,
    grain: 0.06,
    low: 0.06,
  },
};

/** Lava's glowing veins, its hot core, and the scorched ground round it. */
export const MOLTEN = hex(0xff5a12);
export const MAGMA = hex(0xb04010);
export const SCORCH = hex(0x7a3a22);
