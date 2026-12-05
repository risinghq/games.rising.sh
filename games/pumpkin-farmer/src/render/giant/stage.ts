import type { FruitState } from "./types.js";

const stageOf = (plant: FruitState) => plant.stage || "none";

export const isGone = (stage: string) => /^(gone|carved|weighed)/.test(stage);

export function hasFruit(plant: FruitState): boolean {
  const stage = stageOf(plant);
  return (
    !isGone(stage) &&
    (plant.setDay != null ||
      (plant.wc ?? 0) > 0 ||
      /^(set|fruit|grown)/.test(stage))
  );
}

/** Fruit that survived the cull. At stage 'set' the vine still carries its three little fruits instead. */
export const showsCulledFruit = (plant: FruitState) =>
  hasFruit(plant) && stageOf(plant) !== "set";
