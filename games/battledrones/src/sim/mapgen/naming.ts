import type { Facts } from "./context";
import type { BiomeFlavour } from "./flavour";
import type { Layout } from "./layout";

export const NOUNS: Record<Layout, string[]> = {
  crossing: ["Crossing", "Divide", "Run", "Reach"],
  "twin-rivers": ["Twins", "Moats", "Sisters", "Rings"],
  lake: ["Basin", "Mere", "Hollow", "Bowl"],
  canyon: ["Canyon", "Gorge", "Rift", "Spine"],
  fork: ["Fork", "Delta", "Branches", "Split"],
  badlands: ["Badlands", "Wastes", "Mesas", "Breaks"],
};

/** "a" or "an", for the biome words. */
const an = (s: string): string => `${/^[aeiou]/.test(s) ? "an" : "a"} ${s}`;

const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

export const numWord = (n: number): string =>
  ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"][n] ??
  String(n);

const LEADS: Record<Layout, (f: BiomeFlavour) => string> = {
  crossing: (f) => `${cap(an(f.water))} cuts the map in two`,
  "twin-rivers": (f) =>
    `Twin ${f.water}s moat each base off a central heartland`,
  lake: (f) => `${cap(an(f.lake))} fills the centre and drains to the corners`,
  canyon: () => `A rock spine splits the field, a stream at its foot`,
  fork: (f) => `${cap(an(f.water))} forks round two cut-off pockets`,
  badlands: (f) => `Mesas break the plain, ${an(f.water)} winds between`,
};

export function blurbOf(layout: Layout, fl: BiomeFlavour, f: Facts): string {
  const fords = f.fords
    ? `, ${numWord(f.fords)} ford${f.fords > 1 ? "s" : ""}`
    : "";
  return `${LEADS[layout](fl)}: ${numWord(f.bridges)} ${fl.bridge} bridge${f.bridges === 1 ? "" : "s"}${fords}${f.extra}; crystals ${f.crystals}.`;
}
