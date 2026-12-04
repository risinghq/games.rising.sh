import { CHARS } from '../chars/models/parts.js';
import { CAM } from '../systems/camera.js';
import { INPUT } from '../systems/input/state.js';
import { PV } from '../systems/player.js';
import { UI } from '../ui/compose.js';
import { RulesConversation, RulesDialogueActor } from './types.js';
import { DLG, dlgAdvance, say } from './dialogue.js';
import { SCENE } from './cutscene.js';
import { StoryCharacter } from '../story/types-and-helpers.js';
import { TALK } from '../story/conversation-registry.js';

export function stopPlayerMovement(): void {
  INPUT.target = null;
  INPUT.goal = null;
  PV.vx = PV.vz = 0;
}

export function quietTalkers(): void {
  for (const ch of CHARS) if (ch.talking && !ch.fixedTalk) ch.talking = false;
}

export async function converse(c: RulesDialogueActor | null, fn: RulesConversation): Promise<boolean> {
  if (DLG.active || !fn) return false;
  DLG.active = true;
  DLG.c = c;
  stopPlayerMovement();
  if (c && c.root) c.talking = true;
  CAM.talk = c && c.root ? c : null;
  try {
    await fn(c);
  } catch (e: unknown) {
    console.error("conversation", e);
  } finally {
    DLG.active = false;
    quietTalkers();
    DLG.c = null;
    CAM.talk = null;
    DLG.res = null;
    DLG.choices = null;
    UI.hideDialog();
  }
  return true;
}

// One line at a time from an NPC's list, for folk with nothing more pressing to say.
async function chatter(c: RulesDialogueActor): Promise<void> {
  const lines: string[] = typeof c.lines === "function" ? c.lines() : c.lines;
  if (!lines || !lines.length) return;
  await say(c, lines[(c.lineIdx = c.lineIdx || 0) % lines.length]);
  c.lineIdx++;
}

// The old engine entry points, now routed through the conversation system.
export function startTalk(c: RulesDialogueActor): void {
  if (DLG.active || SCENE.active) return;
  if (!c) return;
  const storyTalk = TALK[c.id]?.(c as StoryCharacter);
  const fallback: RulesConversation = c.talkFn
    ? (character) => c.talkFn!(character)
    : () => chatter(c);
  const fn: RulesConversation = storyTalk ? () => storyTalk() : fallback; // Custom areas provide talkFn.
  converse(c, fn);
}
function advanceTalk(): void {
  dlgAdvance();
}
function endTalk(): void {
  /* Conversations resolve through their own awaits. */
}
