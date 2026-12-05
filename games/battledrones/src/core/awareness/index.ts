/**
 * Battle awareness and tempo: the engine-free rules behind the game-speed
 * chip, the "enemy inbound" warning, the off-screen hotspot arrows / jump
 * button and the on-screen battle meter. On a 6" screen you can't see the
 * fight you should react to, so the game points at it, warns before the
 * damage lands, and tells you who is winning the fight you're looking at.
 *
 * Everything here is fog-respecting: hotspots come only from hits on the
 * player's own things and shots fired by them, inbound warnings and the
 * meter only count enemies the player can currently see (never a Sniper
 * Team hidden in the woods). Spectators get everything. Detection windows
 * and cooldowns are sim seconds, so the game speed needs no special casing.
 * Rendering and DOM live in src/game/awareness-view.ts and
 * src/ui/awareness.ts; the rules are unit-tested (tests/awareness.test.ts).
 */
export * from "./base-goliath";
export * from "./edge";
export * from "./heat";
export * from "./inbound";
export * from "./meter";
export * from "./raid-advice";
export * from "./speed";
export * from "./tempo";
