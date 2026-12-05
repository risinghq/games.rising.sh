import type { Character } from "../chars/character.js";
import { PARTY } from "../chars/population/placement.js";
import { CAM } from "../systems/camera.js";
import { UI } from "../ui/compose.js";
import type {
  RulesDialogChoice,
  RulesDialogChoiceInput,
  RulesDialogState,
  RulesDialogueActor,
  RulesDialogueSpeaker,
  RulesSpeaker,
} from "./types.js";
import { SCENE } from "./scene.js";
import { camKeep } from "./camera.js";
import { AUDIO } from "../audio/audio.js";

export const DLG: RulesDialogState = {
  active: false,
  c: null,
  res: null,
  choices: null,
  sel: 0,
  auto: false,
  autoQ: [],
  log: [],
};

const DIALOGUE_LOG_LIMIT = 400;
const AUTO_ADVANCE_DELAY = 0.05;
const TALK_ANIMATION_SECONDS = 1.6;
const BLIP_PITCHES = 5;
const NARRATOR_BLIP = 2;

export function speakerOf(who: RulesDialogueSpeaker): RulesSpeaker {
  if (who === "you") return { name: "You", title: "", cls: "you" };
  if (who === "nar") return { name: "", title: "", cls: "nar" };
  if (typeof who === "string") return { name: who, title: "", cls: "" };
  const cls = PARTY.includes(who as Character)
    ? "party"
    : who.ghost
      ? "ghost"
      : "";
  return { name: who.name, title: who.title || "", cls };
}

// The voice blip is pitched by the speaker's id, so each character sounds the same every time.
function blipFor(
  who: RulesDialogueSpeaker,
  character: RulesDialogueActor | null,
): number {
  if (who === "you") return 0;
  if (character?.id) return (character.id.charCodeAt(0) % BLIP_PITCHES) + 1;
  return NARRATOR_BLIP;
}

function logDialogue(entry: string): void {
  DLG.log.push(entry);
  if (DLG.log.length > DIALOGUE_LOG_LIMIT) DLG.log.shift();
}

export function say(
  who: RulesDialogueSpeaker,
  text: string,
  o: Record<string, unknown> = {},
): Promise<void> {
  return new Promise<void>((res) => {
    DLG.res = res;
    logDialogue(`${speakerOf(who).name || "~"}: ${text}`);
    UI.dlgLine(who, text, o);
    const character = typeof who === "string" ? null : who;
    if (SCENE.active && CAM.focus && character?.root) camKeep(character);
    if (character?.root && !PARTY.includes(character as Character)) {
      character.talking = true;
      character.talkT = TALK_ANIMATION_SECONDS;
    }
    AUDIO.blip?.(blipFor(who, character));
  });
}

const isOffered = (option: string | RulesDialogChoiceInput): boolean =>
  typeof option === "string" || option.if === undefined || Boolean(option.if);

// Resolves with the index into `opts`, not into the choices that were shown.
export function choose(
  opts: Array<string | RulesDialogChoiceInput>,
): Promise<number> {
  return new Promise<number>((resolve) => {
    const offeredIndexes = opts
      .map((_, i) => i)
      .filter((i) => isOffered(opts[i]));
    const list: RulesDialogChoice[] = offeredIndexes.map((i) => {
      const option = opts[i];
      return typeof option === "string" ? { t: option } : { ...option };
    });
    DLG.choices = {
      list,
      res: (shown: number) => resolve(offeredIndexes[shown]),
    };
    DLG.sel = 0;
    UI.dlgChoices(list);
  });
}

export function dlgAdvance(): void {
  if (!DLG.active) return;
  if (DLG.choices) {
    pickChoice(DLG.sel);
    return;
  }
  if (UI.typing()) {
    UI.finishTyping();
    return;
  }
  const resolveLine = DLG.res;
  DLG.res = null;
  if (resolveLine) resolveLine();
}

export function pickChoice(i: number): void {
  const pending = DLG.choices;
  if (!pending || i < 0 || i >= pending.list.length) return;
  DLG.choices = null;
  UI.dlgChoices(null);
  logDialogue(`> ${pending.list[i].t}`);
  AUDIO.click?.();
  pending.res(i);
}

// Headless play: finish typing, click through lines, and answer choices from `autoQ`.
export function autoAdvanceDialogue(dt: number): void {
  if (!DLG.auto) return;
  if (UI.typing()) UI.finishTyping();
  if (DLG.res && !UI.typing()) {
    DLG.autoT = (DLG.autoT || 0) + dt;
    if (DLG.autoT > AUTO_ADVANCE_DELAY) {
      DLG.autoT = 0;
      dlgAdvance();
    }
  }
  if (DLG.choices) pickChoice(DLG.autoQ.length ? (DLG.autoQ.shift() ?? 0) : 0);
}
