// ============================================================================
//  CONVERSATIONS & CUTSCENES — conversations are async functions:
//    await say(who, 'line');  const i = await choose(['a', 'b']);
//  Waits run on game time (so the headless tests can fast-forward them).
// ============================================================================
interface RulesSpeaker {
  name: string;
  title: string;
  cls: string;
}
type RulesDialogueActor = Omit<ActorEntity, "lines"> & {
  lines: string[] | (() => string[]);
  talkT?: number;
  talkFn?: RulesConversation;
};
type RulesDialogueSpeaker = RulesDialogueActor | string;
interface RulesDialogChoiceInput {
  t: string;
  sub?: string;
  if?: boolean;
}
interface RulesDialogChoice extends RulesDialogChoiceInput {
  act?: () => void;
  dis?: boolean;
}
interface RulesDialogChoiceState {
  list: RulesDialogChoice[];
  res: (index: number) => void;
}
interface RulesDialogState {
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
interface RulesWait {
  t: number;
  r: () => void;
}
interface RulesMover {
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
interface RulesSceneState {
  active: boolean;
  name: string;
  movers: RulesMover[];
  skip: boolean;
}
interface RulesCameraPoint {
  x: number;
  y: number;
  z: number;
  raw?: boolean;
}
interface RulesCameraOptions {
  yaw?: number;
  min?: number;
  max?: number;
  rate?: number;
}
type RulesConversation = (character: RulesDialogueActor | null) => Promise<unknown> | unknown;
