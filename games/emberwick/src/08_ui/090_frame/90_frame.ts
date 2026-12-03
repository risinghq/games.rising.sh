// ---- frame: the per-frame UI update, in dependency order -----------------------------------------------------------------------
const ui090frame = {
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
