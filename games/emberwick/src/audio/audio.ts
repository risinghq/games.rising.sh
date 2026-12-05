import type { RulesAudio } from ".//index.js";
import { AUDIO_STATE } from ".//index.js";
import { AUDIO_SETUP } from "./setup.js";
import { AUDIO_SYNTHESIS } from "./synthesis.js";
import { AUDIO_INTERFACE_EFFECTS } from "./effects/interface.js";
import { AUDIO_SPELL_EFFECTS } from "./effects/spells.js";
import { AUDIO_COMBAT_EFFECTS } from "./effects/combat.js";
import { AUDIO_MUSIC } from "./music/scheduler.js";

export const AUDIO: RulesAudio = Object.assign(
  AUDIO_STATE,
  AUDIO_SETUP,
  AUDIO_SYNTHESIS,
  AUDIO_INTERFACE_EFFECTS,
  AUDIO_SPELL_EFFECTS,
  AUDIO_COMBAT_EFFECTS,
  AUDIO_MUSIC,
);
