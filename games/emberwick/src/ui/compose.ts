import { uiState } from './shared.js';
import { EmberwickUI } from './contract.js';
import { ui010Title } from './lifecycle/title.js';
import { ui010Controls } from './lifecycle/controls.js';
import { ui010Banners } from './lifecycle/banners.js';
import { ui020dialogue } from './dialogue.js';
import { ui030feedback } from './feedback.js';
import { ui040hud } from './hud.js';
import { ui050journal } from './journal.js';
import { ui060maps } from './maps/object.js';
import { ui070menuending } from './menu_ending.js';
import { ui080touchdebug } from './touch_debug.js';
import { ui090frame } from './frame/frame.js';

export const UI: EmberwickUI = Object.assign(
  {},
  uiState,
  ui010Title,
  ui010Controls,
  ui010Banners,
  ui020dialogue,
  ui030feedback,
  ui040hud,
  ui050journal,
  ui060maps,
  ui070menuending,
  ui080touchdebug,
  ui090frame,
);
