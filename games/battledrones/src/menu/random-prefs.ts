/** The random-map card's saved picks, and the text a player types or pastes to choose a map. */
import {
  BIOMES,
  RANDOM_PREFIX,
  parseRandomMapId,
  randomMapId,
  seedFromText,
} from "../sim/mapgen";
import type { Biome } from "../sim/types";

const RANDOM_KEY = "battledrones.randommaps";
export const RECENT_MAX = 6;

/** The menu's random-map picks: the biome rerolls keep to (null: any) and the last few maps seen, newest first. */
export interface RandomPrefs {
  biome: Biome | null;
  recent: { id: string; name: string }[];
}

export function loadRandomPrefs(): RandomPrefs {
  const prefs: RandomPrefs = { biome: null, recent: [] };
  try {
    const s = JSON.parse(
      localStorage.getItem(RANDOM_KEY) ?? "{}",
    ) as Partial<RandomPrefs>;
    if (BIOMES.includes(s.biome as Biome)) prefs.biome = s.biome!;
    // (names are kept so the chips don't regrow six maps on every menu visit)
    if (Array.isArray(s.recent))
      prefs.recent = s.recent
        .filter(
          (r) =>
            typeof r?.id === "string" &&
            typeof r.name === "string" &&
            parseRandomMapId(r.id) !== null,
        )
        .slice(0, RECENT_MAX);
  } catch {
    /* storage unavailable — start fresh */
  }
  return prefs;
}

export function saveRandomPrefs(prefs: RandomPrefs): void {
  try {
    localStorage.setItem(RANDOM_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

/** A shareable link to this game with a map preselected (?map=<id>, read on boot). */
export function mapLink(id: string): string {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("map", id);
  return url.toString();
}

/**
 * What a player typed into the seed box: a whole random map id (or a pasted
 * link holding one) picks that map; a code of any length is taken as is (the
 * longest 32-bit codes are 7 characters); other text is hashed into a seed.
 */
export function idFromSeedText(text: string, biome: Biome): string {
  const t = text.trim().toLowerCase();
  const whole = /random-[a-z]+-[0-9a-z]+/.exec(t)?.[0];
  if (whole && parseRandomMapId(whole)) return whole;
  const code = t.replace(/^#/, "");
  const exact = parseRandomMapId(`${RANDOM_PREFIX}${biome}-${code}`);
  return randomMapId(biome, exact ? exact.seed : seedFromText(code));
}
