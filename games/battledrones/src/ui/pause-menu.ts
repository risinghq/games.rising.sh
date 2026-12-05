import type { World } from "../sim/types";
import { mountAudioToggles } from "./audio-panel";
import { pauseRulesHtml } from "./career";
import { HELP_HTML } from "./help";
import type { DuelHud, HudApi } from "./hud";
import type { OpsHud } from "./ops";
import type { SurvivalHud } from "./survival";

/** The duel exit being confirmed. */
type DuelAsk = "resign" | "resign-leave" | "leave";

export interface PauseMenuDeps {
  api: HudApi;
  world: World;
  /** The panel the menu fills. */
  panel: HTMLElement;
  survival: SurvivalHud | null;
  ops: OpsHud | null;
  uncharted: boolean;
  /** False once the match is over: nothing is left to pause. */
  canPause(): boolean;
  /** Back to the menu. */
  quit(): void;
  /** Keep HUD touches from reaching the game canvas. */
  shield(el: HTMLElement): void;
}

export interface PauseMenu {
  toggle(): void;
  /** Close it for good: the match ended while it was up. */
  close(): void;
  /** Redraw a duel's exit buttons when the link changed under an open menu. */
  refresh(): void;
  destroy(): void;
}

/** The pause menu: the match line, rules, sound, help, and a duel's ways out in place of "Quit to menu". */
export function createPauseMenu(deps: PauseMenuDeps): PauseMenu {
  const {
    api,
    world: w,
    panel: pauseEl,
    survival: surv,
    ops,
    uncharted,
    shield,
  } = deps;
  let offToggles: (() => void) | null = null;
  /** The duel buttons as last rendered (null: the menu is closed), so refresh() redraws them only when they change. */
  let duelShown: { ask: DuelAsk | null; key: string } | null = null;

  const exitsKey = (duel: DuelHud) => {
    const ex = duel.exits();
    return `${ex.resignAndLeave}|${ex.leave}|${duel.resigning()}`;
  };

  function toggle(): void {
    if (!deps.canPause()) return; // over (the finale is playing): nothing to pause
    api.ctrl.paused = !api.ctrl.paused;
    pauseEl.hidden = !api.ctrl.paused;
    offToggles?.();
    offToggles = null;
    duelShown = null;
    if (!api.ctrl.paused) return;
    const duel = api.duel;
    const line = duel
      ? `vs ${duel.opponent} · ${duel.online ? "🌐" : "🔊"} ${duel.delayMs()} ms`
      : ops
        ? ops.pauseLine()
        : surv
          ? surv.pauseLine()
          : api.strategies
            ? "AI vs AI"
            : `vs ${api.enemy.strategy} AI · ${api.enemy.difficulty}`;
    pauseEl.innerHTML = `
      <div class="panel">
        <h1>PAUSED</h1>
        <p class="time">${line}</p>
        ${ops ? ops.pauseHtml() : ""}
        ${pauseRulesHtml(w)}
        <button class="cta" id="p-resume">▶ Resume</button>
        <div id="p-sound"></div>
        <button class="cta alt" id="p-help">How to play</button>
        ${uncharted || duel ? "" : `<button class="cta alt" id="p-fog">${api.ctrl.showFog ? "Reveal map (debug)" : "Restore fog of war"}</button>`}
        ${duel ? `<div id="p-duel" class="p-duel"></div>` : `<button class="cta alt" id="p-quit">Quit to menu</button>`}
        <div id="p-helptext" class="help" hidden>${HELP_HTML}</div>
      </div>`;
    shield(pauseEl);
    offToggles = mountAudioToggles(
      pauseEl.querySelector<HTMLElement>("#p-sound")!,
    );
    pauseEl.querySelector("#p-resume")!.addEventListener("click", toggle);
    pauseEl.querySelector("#p-help")!.addEventListener("click", () => {
      const h = pauseEl.querySelector<HTMLElement>("#p-helptext")!;
      h.hidden = !h.hidden;
    });
    pauseEl.querySelector("#p-fog")?.addEventListener("click", () => {
      api.ctrl.showFog = !api.ctrl.showFog;
      toggle();
    });
    pauseEl.querySelector("#p-quit")?.addEventListener("click", deps.quit);
    if (duel) renderDuelExits(duel, null);
  }

  /**
   * A duel's ways out, in place of "Quit to menu": Resign, "Resign and leave"
   * while the friend's packets arrive, "Leave (no result)" once the link is
   * lost; each asks first (`ask`: the one being confirmed).
   */
  function renderDuelExits(duel: DuelHud, ask: DuelAsk | null): void {
    const box = pauseEl.querySelector<HTMLElement>("#p-duel");
    if (!box) return;
    const ex = duel.exits();
    const resigning = duel.resigning();
    duelShown = { ask, key: exitsKey(duel) };
    if (ask) {
      const q =
        ask === "leave"
          ? (duel.asks?.leave ??
            `Leave with no result? The match ends for ${duel.opponent} too.`)
          : ask === "resign" && duel.asks
            ? duel.asks.resign
            : `Resign${ask === "resign-leave" ? " and leave" : ""}? ${duel.opponent.charAt(0).toUpperCase()}${duel.opponent.slice(1)} wins.`;
      box.innerHTML = `<p class="p-ask">${q}</p>
        <button class="cta alt warn" id="p-yes">${ask === "leave" ? "Leave" : ask === "resign" ? "🏳 Resign" : "Resign and leave"}</button>
        <button class="cta alt" id="p-no">Cancel</button>`;
      box
        .querySelector("#p-no")!
        .addEventListener("click", () => renderDuelExits(duel, null));
      box.querySelector("#p-yes")!.addEventListener("click", () => {
        // (the pause menu closes and the game runs on: the resign lands D ticks later, both phones step it)
        if (api.ctrl.paused) toggle();
        if (ask === "leave") duel.leave();
        else duel.resign(ask === "resign-leave");
      });
      return;
    }
    box.innerHTML = `${resigning ? "" : `<button class="cta alt" id="p-resign">🏳 Resign</button>`}
      ${ex.resignAndLeave && !resigning ? `<button class="cta alt" id="p-resign-leave">Resign and leave</button>` : ""}
      ${ex.leave ? `<button class="cta alt warn" id="p-leave">${duel.asks?.leaveButton ?? "Leave (no result)"}</button>` : ""}`;
    box
      .querySelector("#p-resign")
      ?.addEventListener("click", () => renderDuelExits(duel, "resign"));
    box
      .querySelector("#p-resign-leave")
      ?.addEventListener("click", () => renderDuelExits(duel, "resign-leave"));
    box
      .querySelector("#p-leave")
      ?.addEventListener("click", () => renderDuelExits(duel, "leave"));
  }

  return {
    toggle,
    close() {
      if (!api.ctrl.paused) return;
      api.ctrl.paused = false;
      pauseEl.hidden = true;
      offToggles?.();
      offToggles = null;
      duelShown = null;
    },
    refresh() {
      const duel = api.duel;
      if (
        duel &&
        api.ctrl.paused &&
        duelShown &&
        !duelShown.ask &&
        duelShown.key !== exitsKey(duel)
      )
        renderDuelExits(duel, null);
    },
    destroy() {
      offToggles?.();
    },
  };
}
