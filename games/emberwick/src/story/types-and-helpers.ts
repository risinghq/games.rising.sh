// ============================================================================
//  THE STORY — quests, the people of the vale and what they have to say.
//  (Scenes, memories and the night's events are in 16_scenes.js.)
// ============================================================================
import * as THREE from "three";
import { CoreCircleCollider } from "../core/physics.js";
import { RegionLamp } from "../reg_b/region-types-paths.js";
import { RegionKFire } from "../core/kfires.js";
import { ActorAnimal, ActorEntity, ActorRig } from "../chars/types.js";
import { CHARS } from "../chars/models/parts.js";
import { Character } from "../chars/character.js";
import { PARTY, player } from "../chars/population/placement.js";
import { G, q } from "../state.js";
import { fireById } from "../magic/fires.js";

export type StoryID = string;
type StoryAct = "A0" | "A1" | "A2" | "A3" | "F" | "E";
export type StoryPoint = { x: number; z: number; ug?: boolean };
export type StoryXYZ = { x: number; y: number; z: number };
export type StoryActor = ActorEntity & {
  headG?: THREE.Object3D;
  hx?: number;
  hz?: number;
  awake?: boolean;
  rig?: ActorRig;
  vy?: number;
  fieldCol?: CoreCircleCollider | null;
  carryItem?: unknown;
  _li?: number;
};
export type StoryCharacter = Character & StoryActor;
export type StoryFire = RegionKFire;
type StoryLamp = RegionLamp;
export type StoryAnimal = ActorAnimal;
export type StoryQuestAt = () => StoryPoint | null;
interface StoryQuestStage {
  short?: string;
  text: string | (() => string);
  log?: string;
  done?: boolean;
  at?: StoryQuestAt | null;
}
export interface StoryQuest {
  title: string;
  side?: boolean;
  stages: StoryQuestStage[];
}
export interface StoryItem {
  id?: StoryID;
  name: string;
  note: string;
}
export type StoryConversation = () => void | Promise<void>;
export type StoryConversationFactory = (
  c: StoryCharacter,
) => StoryConversation | null;

export const N = (id: StoryID): StoryCharacter | undefined =>
  CHARS.find((c): c is StoryCharacter => c.id === id && c instanceof Character);
export const BR = (): StoryCharacter => PARTY[1],
  EL = (): StoryCharacter => PARTY[2];
export const act = (): StoryAct => {
  const m = q("main");
  return G.ending
    ? "E"
    : m < 1
      ? "A0"
      : m < 6
        ? "A1"
        : m < 12
          ? "A2"
          : m < 15
            ? "A3"
            : "F";
};
export const near = (x: number, z: number, r = 6): boolean =>
  Math.hypot(player.x - x, player.z - z) < r;
export const fireLit = (id: StoryID): boolean => !!fireById(id)?.lit;
