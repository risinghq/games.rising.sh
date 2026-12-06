import type { ActorInteractable, ActorSpot } from "./particles.js";

export const INTERACT: { cur: ActorInteractable | null } = { cur: null };
// Story-defined spots: { id, x, y, z, r, ug, verb, name, title, when(), act() }.
export const SPOTS: ActorSpot[] = [];
