// Prettiest (the weigh-off slice scores the judges).
import { T, type Colour, type Shape } from "../tuning.js";
import { clamp } from "../util.js";
import type { State } from "../types.js";
import type { GiantPlant, GiantScarsBy } from "../state.js";
import { phenotype } from "./genome.js";

// ------------------------------------------------------------ Prettiest (the weigh-off slice scores the judges)
// Features 0..1 from the phenotype and her care (design §8 Prettiest scoring). Scar marks: sunscald 1 each, surface
// crack 2, heist scratch 1 each, lift scuff 1 (giant.scarsBy holds marks, already weighted).
/** Judging features, each 0..1 except the scar marks. */
export interface PrettyFeatures {
  colour: number;
  colourKind: Colour;
  striped: boolean;
  evenness: number;
  shape: number;
  shapeKind: Shape;
  symmetry: number;
  stem: number;
  scars: number;
  scarsBy: GiantScarsBy;
  mustache: boolean;
}
export function prettyFeatures(s: State, g: GiantPlant): PrettyFeatures {
  const P = T.weighoff.pretty,
    sy = P.symmetry,
    ph = phenotype(g.genome);
  let sym = sy.base;
  if (g.rotated) sym += sy.rotated;
  else if ((s?.clock?.year ?? 1) >= T.giant.rotateFromYear)
    sym += sy.flatBottom;
  if (g.cull === "round") sym += sy.roundCull;
  sym += sy.heavy * (g.days?.set ? g.days.heavy / g.days.set : 0);
  if (g.wc > sy.slumpFrom)
    sym += (sy.slump * (g.wc - sy.slumpFrom)) / sy.slumpPer;
  const { scarsBy } = g;
  return {
    colour: ph.stripe ? P.colour.striped : P.colour[ph.colour],
    colourKind: ph.colour,
    striped: ph.stripe,
    evenness: clamp(ph.evenness, 0, 1),
    shape: P.shape[ph.shape],
    shapeKind: ph.shape,
    symmetry: clamp(sym, 0, 1),
    stem: g.stemCrack
      ? P.stem.crack
      : g.cull === "stump"
        ? P.stem.stump
        : P.stem.base,
    scars: Object.values(scarsBy).reduce((a, b) => a + b, 0),
    scarsBy,
    mustache: !!g.mustache,
  };
}
// judge score = 10 x sum(w x) / sum(w) - 0.6 x scar marks; Edna scores shape on her own table.
const judgeRow = (id: string) => {
  const J = T.weighoff.pretty.judges;
  switch (id) {
    case "mayor":
    case "edna":
    case "sasha":
    case "vance":
      return J[id];
    default:
      return {};
  }
};
export function judgeScores(
  f: PrettyFeatures,
  judges = ["mayor", "edna", "sasha"],
) {
  return judges.map((id) => {
    const j = judgeRow(id),
      w = {
        colour: j.colour ?? 1,
        evenness: j.evenness ?? 1,
        shape: j.shape ?? 1,
        symmetry: j.symmetry ?? 1,
        stem: j.stem ?? 1,
      };
    const x = {
      colour: f.colour,
      evenness: f.evenness,
      shape: j.shapes ? j.shapes[f.shapeKind] : f.shape,
      symmetry: f.symmetry,
      stem: f.stem,
    };
    const sw = w.colour + w.evenness + w.shape + w.symmetry + w.stem;
    const dot =
      w.colour * x.colour +
      w.evenness * x.evenness +
      w.shape * x.shape +
      w.symmetry * x.symmetry +
      w.stem * x.stem;
    return {
      id,
      score: clamp((10 * dot) / sw - T.weighoff.pretty.scarK * f.scars, 0, 10),
    };
  });
}
export const prettyScore = (f: PrettyFeatures, judges?: string[]) =>
  judgeScores(f, judges).reduce((a, j) => a + j.score, 0);
