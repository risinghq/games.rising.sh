// ---- frame: the per-frame UI update, in dependency order -----------------------------------------------------------------------
import { renderer } from "../../registry/scene.js";
import { $ } from "../../core/dom.js";
import {
  frameUpdateClock,
  frameUpdateDayLabel,
  frameUpdatePartyPortraits,
} from "./clock.js";
import {
  frameUpdateBannerTimeout,
  frameUpdatePlaceLabel,
  frameUpdateRegionBanners,
} from "./place.js";
import {
  frameUpdatePrompt,
  frameUpdateToasts,
  frameUpdateTypewriter,
} from "./prompt-text-toasts.js";
import { frameUpdateBubbles } from "./bubbles.js";
import { frameUpdateObjectivePointer } from "./pointer.js";
import {
  frameUpdateBossBar,
  frameUpdateIdleChatter,
  frameUpdateMap,
  frameUpdateWarmth,
} from "./status.js";
import { frameUpdateStats } from "./stats.js";
import { UI } from "../../registry/ui.js";

export const frameUI = {
  update(dt: number, _t: number) {
    frameUpdateClock();
    frameUpdatePartyPortraits();
    frameUpdateDayLabel();
    frameUpdateRegionBanners(dt);
    frameUpdatePlaceLabel();
    frameUpdateBannerTimeout(dt);
    frameUpdatePrompt();
    frameUpdateTypewriter(dt);
    frameUpdateToasts(dt);
    const view = renderer.domElement.getBoundingClientRect();
    frameUpdateBubbles(dt, view);
    frameUpdateObjectivePointer(view);
    frameUpdateWarmth();
    frameUpdateBossBar();
    UI.updateSpellbar();
    frameUpdateIdleChatter(dt);
    frameUpdateMap(dt);
    if (!$("panel").hidden) UI.updateStats(dt);
  },
  updateStats(dt: number) {
    frameUpdateStats(dt);
  },
};
