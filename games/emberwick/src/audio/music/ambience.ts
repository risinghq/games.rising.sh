import { R, clamp, rnd } from "../../core/shared.js";
import { riverDist, wFen, wGloam } from "../../core/terrain/natural_height.js";
import { mountainH } from "../../core/terrain/height_cache.js";
import { KFIRES } from "../../reg_b/region-types-paths.js";
import { player } from "../../chars/population/placement.js";
import { NIGHT } from "../../systems/lighting/light_pool.js";
import { COMBAT } from "../../combat/enemy-core/state_stats.js";
import { RulesAudio } from "../index.js";

const AMBIENCE_FADE_SECONDS = 0.6;
const FIRE_HEARING_RANGE = 7;
const NO_FIRE_DISTANCE = 99;
const COMBAT_TRIGGER_RANGE = 16;
const WILD_MIN_DISTANCE_FROM_CENTER = 70;

function setAmbienceBedVolume(
  audio: RulesAudio,
  context: AudioContext,
  name: string,
  volume: number,
): void {
  if (!Number.isFinite(volume)) return;
  audio.ambienceBeds[name].gain.gain.setTargetAtTime(
    volume,
    context.currentTime,
    AMBIENCE_FADE_SECONDS,
  );
}

export function updateAmbienceBeds(
  audio: RulesAudio,
  context: AudioContext,
  underground: boolean,
): void {
  const gloamIntensity = wGloam(player.x, player.z);
  const fenIntensity = wFen(player.x, player.z);
  const riverIntensity = clamp(
    1 - (riverDist(player.x, player.z) - 6) / 18,
    0,
    1,
  );
  const surfaceWind =
    0.05 +
    0.05 * Math.sin(performance.now() / 4300) +
    NIGHT * 0.03 +
    mountainH(player.x, player.z) * 0.006;
  const surfaceWater = Math.max(riverIntensity * 0.12, fenIntensity * 0.07);

  setAmbienceBedVolume(
    audio,
    context,
    "wind",
    underground ? 0.02 : surfaceWind,
  );
  setAmbienceBedVolume(audio, context, "water", underground ? 0 : surfaceWater);
  setAmbienceBedVolume(
    audio,
    context,
    "deep",
    underground ? 0.22 : gloamIntensity * 0.1,
  );
}

export function maybePlayNightChirp(
  audio: RulesAudio,
  deltaSeconds: number,
  underground: boolean,
): void {
  const isQuietNight =
    !underground && NIGHT > 0.55 && wGloam(player.x, player.z) < 0.3;
  if (!isQuietNight || R() >= deltaSeconds * 2.2) return;
  const frequencyHz = rnd(4200, 5200);
  for (let index = 0; index < 3; index++) {
    audio.tone(frequencyHz, 0.04, {
      type: "sine",
      volume: 0.012,
      delaySeconds: index * 0.06,
      output: audio.ambienceGain,
    });
  }
}

export function maybePlayCaveDrip(
  audio: RulesAudio,
  deltaSeconds: number,
  underground: boolean,
): void {
  if (!underground || R() >= deltaSeconds * 0.5) return;
  audio.tone(rnd(1800, 2600), 0.18, {
    type: "sine",
    volume: 0.03,
    endFrequencyMultiplier: 0.6,
    output: audio.ambienceGain,
    echo: true,
  });
}

function distanceToNearestLitFire(): number {
  let nearest = NO_FIRE_DISTANCE;
  for (const fire of KFIRES) {
    if (fire.lit)
      nearest = Math.min(
        nearest,
        Math.hypot(fire.x - player.x, fire.z - player.z),
      );
  }
  return nearest;
}

export function maybePlayFireCrackle(
  audio: RulesAudio,
  deltaSeconds: number,
): void {
  const distance = distanceToNearestLitFire();
  if (distance >= FIRE_HEARING_RANGE) return;
  const closeness = 1 - distance / FIRE_HEARING_RANGE;
  if (R() >= deltaSeconds * 6 * closeness) return;
  audio.noise(0.05, {
    startFrequencyHz: rnd(1500, 4000),
    volume: 0.05 * closeness,
    output: audio.ambienceGain,
  });
}

function isEnemyNearPlayer(): boolean {
  return COMBAT.enemies.some(
    (enemy) =>
      enemy.alive &&
      Math.hypot(enemy.x - player.x, enemy.z - player.z) < COMBAT_TRIGGER_RANGE,
  );
}

export function chooseMoodName(
  audio: RulesAudio,
  underground: boolean,
): string {
  if (audio.forcedMood) return audio.forcedMood;
  if (isEnemyNearPlayer()) return "combat";
  if (underground) return "under";
  if (wGloam(player.x, player.z) > 0.5) return "gloam";
  if (NIGHT > 0.5) return "night";
  if (Math.hypot(player.x, player.z) > WILD_MIN_DISTANCE_FROM_CENTER)
    return "wild";
  return "village";
}
