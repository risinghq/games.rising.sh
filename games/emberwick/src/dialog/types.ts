// ============================================================================
//  CONVERSATIONS & CUTSCENES — conversations are async functions:
//    await say(who, 'line');  const i = await choose(['a', 'b']);
//  Waits run on game time (so the headless tests can fast-forward them).
// ============================================================================
import type { CoreMover } from "../core/terrain/movement.js";
import type { ActorEntity } from "../chars/types.js";

export interface RulesSpeaker {
  name: string;
  title: string;
  cls: string;
}
export type RulesDialogueActor = Omit<ActorEntity, "lines"> & {
  lines: string[] | (() => string[]);
  talkT?: number;
  talkFn?: RulesConversation;
};
export type RulesDialogueSpeaker = RulesDialogueActor | string;
export interface RulesDialogChoiceInput {
  t: string;
  sub?: string;
  if?: boolean;
}
export interface RulesDialogChoice extends RulesDialogChoiceInput {
  act?: () => void;
  dis?: boolean;
}
interface RulesDialogChoiceState {
  list: RulesDialogChoice[];
  res: (index: number) => void;
}
export interface RulesDialogState {
  active: boolean;
  c: RulesDialogueActor | null;
  res: (() => void) | null;
  choices: RulesDialogChoiceState | null;
  sel: number;
  auto: boolean;
  autoQ: number[];
  autoT?: number;
  log: string[];
}
export interface RulesWait {
  t: number;
  r: () => void;
}
export interface RulesMover {
  c: RulesDialogueActor & CoreMover;
  x: number;
  z: number;
  sp: number;
  face?: number;
  t: number;
  lim: number;
  fin?: boolean;
  done: () => void;
}
export interface RulesSceneState {
  active: boolean;
  name: string;
  movers: RulesMover[];
  skip: boolean;
}
export interface RulesCameraPoint {
  x: number;
  y: number;
  z: number;
  raw?: boolean;
}
export interface RulesCameraOptions {
  yaw?: number;
  min?: number;
  max?: number;
  rate?: number;
}
export type RulesConversation = (
  character: RulesDialogueActor | null,
) => Promise<unknown> | unknown;
