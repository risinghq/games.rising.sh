import type { Faction, World } from "../sim/types";
import { mapById } from "../sim/maps";
import { mapThumbUrl } from "../game/assets";
import { PLAYER } from "../core/controller";
import { rematchToken } from "../core/mode";
import type { EndOpts, HudApi } from "./hud";
import type { OpsHud } from "./ops";
import { addReportSection, showReport } from "./report";
import type { SurvivalHud } from "./survival";

/** The end screen's button that copies the match's battle record. */
const COPY_REPLAY = "📋 Copy replay JSON";

const escHtml = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!,
  );

/** Uncharted's end-screen reveal: the map played blind, its name, share code and whole thumbnail. */
export function revealHtml(mapId: string): string {
  const def = mapById(mapId);
  const code = def.random
    ? ` <small style="opacity:0.7">#${escHtml(def.random.code)}</small>`
    : "";
  return `<div class="aar-tip reveal" style="flex-direction:row;align-items:center;gap:12px;text-align:left">
    <img src="${mapThumbUrl(mapId)}" alt="" draggable="false" width="76" height="76" style="flex:none;border-radius:8px"/>
    <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
      <b>Revealed</b><span>${escHtml(def.name)}${code}</span>
      <small style="color:#c3cde0">Play it again from the 🎲 card</small>
    </div></div>`;
}

export interface EndScreenDeps {
  api: HudApi;
  world: World;
  /** The panel the end screen fills. */
  panel: HTMLElement;
  survival: SurvivalHud | null;
  ops: OpsHud | null;
  uncharted: boolean;
  /** Reload straight into another match ("1", "spectate", "daily", "op:<id>"). */
  relaunch(token: string): void;
  /** Back to the menu. */
  menu(): void;
  /** Keep HUD touches from reaching the game canvas. */
  shield(el: HTMLElement): void;
}

/** The end screen: Last Stand's, or the after-action report, with the replay button and a duel's own buttons. */
export function createEndScreen(
  deps: EndScreenDeps,
): (winner: Faction | "draw" | null, opts?: EndOpts) => void {
  const {
    api,
    world: w,
    panel: endEl,
    survival: surv,
    ops,
    uncharted,
    shield,
  } = deps;

  /** Copy replay JSON: the record on the clipboard, and the button says how it went for a moment. */
  function copyReplay(): void {
    const btn = endEl.querySelector<HTMLButtonElement>("#copy-replay");
    const say = (text: string) => {
      if (!btn) return;
      btn.textContent = text;
      setTimeout(
        () => btn.isConnected && (btn.textContent = COPY_REPLAY),
        2500,
      );
    };
    const record = api.battleRecord?.() ?? null;
    if (!record) return say("Nothing to copy");
    try {
      void navigator.clipboard.writeText(JSON.stringify(record)).then(
        () => say("Copied"),
        () => say("Couldn't copy"),
      );
    } catch {
      say("Couldn't copy");
    }
  }

  return (winner, opts) => {
    const rematch = () => deps.relaunch(rematchToken());
    const duel = api.duel;
    // every end screen: the match as JSON for 🎬 Watch a replay (one played here, a duel, or the replay itself)
    const replay = api.battleRecord
      ? [
          {
            id: "copy-replay",
            label: COPY_REPLAY,
            cls: "alt",
            on: () => copyReplay(),
          },
        ]
      : [];
    // (Last Stand only ends one way; a draw anywhere goes to the report, titled DRAW)
    if (surv && !ops && winner !== "draw" && winner !== null) {
      surv.showEnd(
        endEl,
        winner,
        Math.round(api.matchSeconds()),
        rematch,
        deps.menu,
      );
      if (uncharted)
        endEl
          .querySelector(".panel > .time")
          ?.insertAdjacentHTML("afterend", revealHtml(w.mapId));
      for (const a of replay) {
        endEl
          .querySelector("#menu")
          ?.insertAdjacentHTML(
            "beforebegin",
            `<button id="${a.id}" class="cta ${a.cls}">${a.label}</button>`,
          );
        endEl.querySelector(`#${a.id}`)?.addEventListener("click", a.on);
      }
      shield(endEl);
      return;
    }
    // Uncharted: the map it was played blind on, revealed under the career block (this report only)
    const offReveal = uncharted
      ? addReportSection({
          id: "reveal",
          order: 6,
          col: "left",
          render: () => revealHtml(w.mapId),
        })
      : null;
    // the after-action report (src/ui/report.ts)
    try {
      showReport(endEl, {
        world: w,
        winner,
        pov: PLAYER,
        spectator: api.ctrl.spectator,
        secs: Math.round(api.matchSeconds()),
        strategies: api.strategies,
        enemy: api.enemy,
        onRematch: rematch,
        onMenu: deps.menu,
        after: [...replay, ...(opts?.actions ?? [])],
        ...(ops?.reportOpts() ?? {}),
        // a sound duel: You and Friend, its own buttons (each leaves the duel before it reloads)
        ...(duel
          ? {
              opponent: duel.opponent,
              via: duel.practice
                ? "practice link (no sound)"
                : duel.online
                  ? "online"
                  : "over sound",
              ...(duel.names ? { names: duel.names } : {}),
              onRematch: () => duel.rematch(),
              onMenu: () => duel.menu(),
              after: [...duel.actions(), ...replay, ...(opts?.actions ?? [])],
            }
          : {}),
        ...(opts?.head ? { head: opts.head } : {}),
      });
    } finally {
      offReveal?.();
    }
    shield(endEl);
  };
}
