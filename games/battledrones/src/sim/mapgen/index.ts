/**
 * Random maps: a seeded generator for 108×108 (the largest map's size),
 * point-symmetric skirmish maps on any biome.
 *
 * Ids look like "random-<biome>-<code>": <code> is the 32-bit seed in lowercase
 * base 36 (seedCode), e.g. "random-volcanic-k3x9a". The same id always grows
 * the same map, tile for tile: every choice is a pure hash of the seed (no
 * Math.random, fmath trig), so lockstep peers and replays agree.
 *
 * A map is grown in passes on a scratch world, every stroke mirrored through
 * the centre by the Painter: a layout archetype lays down the water (and the
 * canyon's rock spine), bridges are thrown across where the rivers run, then
 * rock, woods and rough ground; resources, roads, Uplinks and drop sites are
 * placed by ground distance from both HQs (BFS), so "home", "expansion" and
 * "contested" mean what they say whatever the river did. A grown map is
 * validated (HQ-to-HQ ground path, every feature present, exact symmetry) and
 * regrown with the next attempt's salt if it fails; the last resort carves a
 * bridged corridor down the HQ diagonal, so every well-formed id yields a map.
 */
export * from "./ids";
export * from "./cache";
export { LAYOUTS, type Layout } from "./layout";
