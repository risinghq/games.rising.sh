import { CHARS } from '../chars/models/parts.js';
import { INPUT } from '../systems/input/state.js';
import { PV } from '../systems/player.js';

// Both conversations and cutscenes take the player's hands and quiet the talkers.
export function stopPlayerMovement(): void {
  INPUT.target = null;
  INPUT.goal = null;
  PV.vx = PV.vz = 0;
}

export function quietTalkers(): void {
  for (const ch of CHARS) if (ch.talking && !ch.fixedTalk) ch.talking = false;
}
