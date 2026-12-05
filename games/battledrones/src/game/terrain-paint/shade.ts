import { Terrain } from "../../sim/types";
import { MAGMA, MOLTEN, SCORCH } from "./palette";
import { clamp01, smoothstep } from "../../core/ease";
import { sample, vn } from "./noise";
import type { Surface } from "./surface";

const GROUND = Terrain.Ground;
const ROCK = Terrain.Rock;
const SCRAP = Terrain.Scrap;
const WATER = Terrain.Water;
const ROAD = Terrain.Road;
const ROUGH = Terrain.Rough;
const FOREST = Terrain.Forest;
const CRYSTAL = Terrain.Crystal;
const BRIDGE = Terrain.Bridge;
const SHALLOWS = Terrain.Shallows;
const DEEP = Terrain.Deep;

/**
 * Colour `s.color` as terrain `t` at the pixel on `s`. `membership` is the
 * tile's raw spline weight (roads read it to find their sides).
 */
export function shadeTerrain(s: Surface, t: number, membership: number): void {
  switch (t) {
    case GROUND:
    case CRYSTAL:
      shadeGround(s, t);
      break;
    case ROUGH:
      shadeRough(s);
      break;
    case ROCK:
      shadeRock(s);
      break;
    case SCRAP:
      shadeScrap(s);
      break;
    case WATER:
    case DEEP:
    case SHALLOWS:
      shadeLiquid(s, t);
      break;
    case ROAD:
      shadeRoad(s, membership);
      break;
    case FOREST:
      shadeForest(s);
      break;
    case BRIDGE:
      shadeBridge(s);
      break;
    default:
      s.mix(s.palette.ground, s.palette.ground, 0);
  }
}

/** Land beside water gets wet, darker banks (lava scorches instead); rock casts a shadow down-right. */
export function shadeEdges(s: Surface, t: number, nearRock: boolean): void {
  const { palette: P, fields: f, size } = s;
  if (
    s.shore > -1.2 &&
    t !== WATER &&
    t !== DEEP &&
    t !== SHALLOWS &&
    t !== BRIDGE
  ) {
    const bank = smoothstep(-1.1, 0, s.shore);
    if (s.lava) s.toward(SCORCH, bank * 0.55);
    else s.mul(1 - P.wet * bank * bank);
  }
  if (t !== ROCK && nearRock) {
    const shade = sample(f.rh, size, s.warpedU - 0.45, s.warpedV - 0.45);
    if (shade > 0) s.mul(1 - Math.min(1, shade) * 0.3);
  }
}

function shadeGround(s: Surface, t: number): void {
  const { palette: P, u, v, speckle } = s;
  const T = s.fields.T;
  const lo =
    vn(T, u * 0.22 + 5.5, v * 0.22 + 9.2) * 0.7 +
    vn(T, u * 0.9 + 1.3, v * 0.9 + 2.7) * 0.3;
  const mid = 0.5 + (0.5 - P.cover) * 0.6;
  s.mix(P.ground, P.ground2, smoothstep(mid - 0.09, mid + 0.09, lo));
  s.mul(0.9 + vn(T, u * 2.3 + 7.7, v * 2.3 + 1.1) * 0.2);
  if (s.beach)
    s.toward(
      P.ground2,
      smoothstep(-1.45, -0.85, s.shore - (vn(T, u * 1.4, v * 1.4) - 0.5) * 0.5),
    );
  if (t === CRYSTAL) {
    // a crystal bed: darker ground studded with glinting shards
    s.toward(P.crystalBed, 0.7);
    const c =
      vn(T, u * 4.2 + 3.3, v * 4.2 + 6.6) * 0.65 +
      vn(T, u * 9 + 1.1, v * 9 + 4.4) * 0.35;
    const shard = smoothstep(0.58, 0.66, c);
    if (shard > 0) {
      s.toward(P.crystal, shard * (0.55 + 0.35 * vn(T, u * 2 + 9, v * 2 + 9)));
      if (speckle > 0.93) s.toward(P.glint, shard * 0.8);
    }
  } else if (speckle > 0.985) s.toward(P.stones, 0.5);
}

function shadeRough(s: Surface): void {
  const { palette: P, u, v, grain } = s;
  const T = s.fields.T;
  const patch =
    vn(T, u * 1.1 + 13.1, v * 1.1 + 2.2) * 0.6 +
    vn(T, u * 3.7 + 4.4, v * 3.7 + 6.1) * 0.4;
  s.mix(P.rough, P.rough2, smoothstep(0.35, 0.7, patch));
  // pebbles and clods
  const pebble = vn(T, u * 7.5 + 2.2, v * 7.5 + 8.8);
  if (pebble > 0.72) s.toward(P.stones, smoothstep(0.72, 0.8, pebble) * 0.45);
  if (grain > 0.9) s.mul(0.82);
}

/** Hill-shaded from the upper left: the height inside the rock plus crags. */
function shadeRock(s: Surface): void {
  const { palette: P, u, v, grain, warpedU, warpedV, size } = s;
  const { T, rh } = s.fields;
  const e = 0.28;
  const height =
    sample(rh, size, warpedU, warpedV) * 0.6 +
    vn(T, u * 2.2 + 3.7, v * 2.2 + 5.3) * 0.9 +
    vn(T, u * 5.3, v * 5.3) * 0.35;
  const heightUpLeft =
    sample(rh, size, warpedU - e, warpedV - e) * 0.6 +
    vn(T, (u - e) * 2.2 + 3.7, (v - e) * 2.2 + 5.3) * 0.9 +
    vn(T, (u - e) * 5.3, (v - e) * 5.3) * 0.35;
  const lit = clamp01(0.5 + (height - heightUpLeft) * 1.4);
  if (lit < 0.5) s.mix(P.rockDark, P.rock, lit * 2);
  else s.mix(P.rock, P.rockLit, (lit - 0.5) * 2);
  s.mul(0.92 + grain * 0.16);
  // lichen / snow / ash in the hollows
  if (s.arctic)
    s.toward(
      P.ground2,
      smoothstep(0.6, 0.75, vn(T, u * 1.7 + 8.1, v * 1.7 + 2.9)) * 0.7,
    );
}

/** Wreckage plates: metal with rust blooms, rust specks round them. */
function shadeScrap(s: Surface): void {
  const { palette: P, u, v, grain, speckle } = s;
  const T = s.fields.T;
  s.mix(P.scrap, P.rough2, vn(T, u * 1.3 + 6.1, v * 1.3 + 3.3) * 0.35);
  const plate =
    vn(T, u * 3.1 + 2.9, v * 3.1 + 7.4) * 0.7 +
    vn(T, u * 8 + 4.1, v * 8 + 1.7) * 0.3;
  if (plate > 0.56) {
    s.toward(P.metal, smoothstep(0.56, 0.6, plate) * 0.7);
    s.toward(
      P.rust,
      smoothstep(0.55, 0.75, vn(T, u * 6.1 + 5.5, v * 6.1 + 5.5)) * 0.75,
    );
    if (speckle > 0.95) s.toward(P.glint, 0.4);
  }
  if (grain > 0.86) s.toward(speckle > 0.5 ? P.rust : P.metal, 0.6);
}

function shadeLiquid(s: Surface, t: number): void {
  const depth = Math.max(0, s.shore);
  if (s.lava) shadeLava(s, t, depth);
  else shadeWater(s, t, depth);
}

/** Crust plates over a molten core: glowing veins, hottest toward the middle. */
function shadeLava(s: Surface, t: number, depth: number): void {
  const { palette: P, u, v } = s;
  const T = s.fields.T;
  const c =
    vn(T, u * 1.5 + 2.2, v * 1.5 + 4.4) * 0.65 +
    vn(T, u * 3.6 + 7.1, v * 3.6 + 1.9) * 0.35;
  const vein = 1 - Math.abs(c - 0.5) * 2;
  const heat = smoothstep(0.15, 1.6, depth) * (t === SHALLOWS ? 0.35 : 1);
  s.mix(P.bank, P.water, heat);
  s.mul(0.85 + vn(T, u * 6 + 1, v * 6 + 1) * 0.3);
  const glow = smoothstep(0.74 - heat * 0.2, 0.94, vein) * (0.35 + 0.65 * heat);
  s.toward(MOLTEN, glow);
  s.toward(P.foam, smoothstep(0.9, 1, vein) * heat * 0.8);
  if (heat > 0.6) s.toward(MAGMA, (heat - 0.6) * 0.5 * vn(T, u * 0.7, v * 0.7));
}

function shadeWater(s: Surface, t: number, depth: number): void {
  const { palette: P, u, v } = s;
  const T = s.fields.T;
  const deepness = smoothstep(0.05, t === DEEP ? 1.6 : 2.2, depth);
  s.mix(P.bank, P.water, deepness);
  if (t === DEEP) s.toward(P.abyss, smoothstep(0.8, 4, depth));
  if (t === SHALLOWS) {
    // a ford: the bed showing through, stones
    s.mix(P.shallows, P.bank, 0.25 + vn(T, u * 2.1, v * 2.1) * 0.3);
    const stone = vn(T, u * 6.5 + 3.3, v * 6.5 + 1.1);
    if (stone > 0.68) s.toward(P.stones, smoothstep(0.68, 0.76, stone) * 0.5);
  }
  // ripples: stretched noise, brighter crests
  const ripple =
    vn(T, u * 3.2 + v * 1.1 + 5.1, v * 1.4 + 2.3) * 0.6 +
    vn(T, u * 7.1 + 9.9, v * 3.3 + 4.4) * 0.4;
  s.mul(0.9 + ripple * 0.2);
  if (s.arctic && t !== SHALLOWS) {
    // skim ice and floes near the banks
    const floe =
      vn(T, u * 1.8 + 4.4, v * 1.8 + 9.9) * 0.7 +
      vn(T, u * 5 + 1.3, v * 5 + 2.1) * 0.3 -
      smoothstep(0, 1.2, depth) * 0.3;
    if (floe > 0.56) s.toward(P.foam, smoothstep(0.56, 0.6, floe) * 0.45);
  }
  // foam at the waterline
  s.toward(
    P.foam,
    (1 - smoothstep(0.0, 0.16, depth)) *
      0.45 *
      (0.6 + 0.4 * vn(T, u * 5, v * 5)),
  );
}

function shadeRoad(s: Surface, membership: number): void {
  const { palette: P, u, v, speckle } = s;
  const T = s.fields.T;
  s.mix(P.road, P.rough, vn(T, u * 1.2 + 8.8, v * 1.2 + 4.4) * 0.3);
  // worn edges: darker kerb lines just inside the track's sides
  const edge =
    smoothstep(0.48, 0.55, membership) *
    (1 - smoothstep(0.6, 0.72, membership));
  s.toward(P.curb, edge * 0.55);
  s.mul(0.94 + vn(T, u * 4.4 + 2.2, v * 4.4 + 2.2) * 0.12);
  if (speckle > 0.94) s.toward(P.stones, 0.35);
}

function shadeForest(s: Surface): void {
  const { palette: P, u, v, grain } = s;
  const T = s.fields.T;
  s.mix(
    P.forest,
    P.moss,
    smoothstep(
      0.4,
      0.75,
      vn(T, u * 1.4 + 6.6, v * 1.4 + 3.3) * 0.7 +
        vn(T, u * 4 + 1, v * 4 + 2) * 0.3,
    ),
  );
  // needles, leaf litter and deep shade between the trunks
  if (grain > 0.9) s.toward(P.needles, 0.55);
  else if (grain < 0.12) s.mul(0.7);
  s.mul(0.82 + vn(T, u * 2.6 + 2.2, v * 2.6 + 9.1) * 0.25);
}

/** Where on its deck the pixel lies: a slanted deck by its own frame, a square one by the grid. */
interface DeckPlace {
  horizontal: boolean;
  along: number;
  across: number;
  tileX: number;
  tileY: number;
  railLow: boolean;
  railHigh: boolean;
  /** Fraction across the board, 0..1. */
  fraction: number;
  /** Which board across the deck (0 on a slanted deck). */
  board: number;
}

function placeOnDeck(s: Surface): DeckPlace {
  const { u, v, size, grid, deckAlong, deckAcross, deckHalfWidth, onDeck } = s;
  const k =
    Math.min(size - 1, Math.max(0, Math.floor(v))) * size +
    Math.min(size - 1, Math.max(0, Math.floor(u)));
  const horizontal = s.fields.horiz[k] === 1;
  // a slanted deck is one board wide, railed down its two sides; a square one, tile by tile
  const along = onDeck ? deckAlong : horizontal ? u : v;
  const across = onDeck ? deckAcross + deckHalfWidth : horizontal ? v : u;
  const fraction = across - Math.floor(across);
  const board = onDeck ? 0 : Math.floor(across);
  const tileX = horizontal ? Math.floor(u) : board;
  const tileY = horizontal ? board : Math.floor(v);
  const open = (dx: number, dy: number) => {
    const nx = tileX + dx;
    const ny = tileY + dy;
    return (
      nx < 0 ||
      ny < 0 ||
      nx >= size ||
      ny >= size ||
      grid[ny * size + nx] !== BRIDGE
    );
  };
  const railLow = onDeck
    ? deckAcross < 0.13 - deckHalfWidth
    : (horizontal ? open(0, -1) : open(-1, 0)) && fraction < 0.13;
  const railHigh = onDeck
    ? deckAcross > deckHalfWidth - 0.13
    : (horizontal ? open(0, 1) : open(1, 0)) && fraction > 0.87;
  return {
    horizontal,
    along,
    across,
    tileX,
    tileY,
    railLow,
    railHigh,
    fraction,
    board,
  };
}

function shadeBridge(s: Surface): void {
  const { palette: P } = s;
  const deck = placeOnDeck(s);
  if (s.steelDecks) shadeSteelDeck(s, deck);
  else shadePlankDeck(s, deck);
  if (deck.railLow || deck.railHigh)
    s.mix(P.rail, P.deck, 0.15 + (deck.railLow ? 0.25 : 0));
}

/** Riveted steel plates, one per tile, tread pattern. */
function shadeSteelDeck(s: Surface, deck: DeckPlace): void {
  const { palette: P, u, v, onDeck } = s;
  const T = s.fields.T;
  const lengthwise = deck.along - Math.floor(deck.along);
  s.mix(P.deck, P.rail, 0.15 + vn(T, u * 3, v * 3) * 0.2);
  if (lengthwise < 0.04 || lengthwise > 0.96) s.mul(0.6);
  else if (
    (onDeck
      ? Math.floor(deck.along * 8) + Math.floor(deck.across * 8)
      : Math.floor(u * 8) + Math.floor(v * 8)) %
      2 ===
    0
  )
    s.mul(1.08);
  if (
    Math.abs(lengthwise - 0.12) < 0.03 &&
    Math.abs(deck.fraction - 0.25) < 0.03
  )
    s.toward(P.foam, 0.5);
}

/** Planks across the deck: dark seams, each plank its own tone and grain. */
function shadePlankDeck(s: Surface, deck: DeckPlace): void {
  const { palette: P, u, v, onDeck } = s;
  const T = s.fields.T;
  const plankPos = deck.along * 3.6;
  const plank = Math.floor(plankPos);
  const intoPlank = plankPos - plank;
  const tone =
    ((Math.imul(plank, 0x9e3779b1) ^ Math.imul(deck.board, 0x85ebca6b)) >>> 0) /
    4294967296;
  s.mix(P.deck, P.rail, tone * 0.35);
  s.mul(
    0.92 +
      vn(
        T,
        (onDeck ? deck.across : deck.horizontal ? v : u) * 9 + plank * 3.1,
        plankPos * 0.4,
      ) *
        0.16,
  );
  if (intoPlank < 0.1) s.mul(0.55);
  if (s.arctic)
    s.toward(
      P.ground2,
      smoothstep(0.55, 0.7, vn(T, u * 2.4 + 1.1, v * 2.4 + 6.2)) * 0.8,
    );
}
