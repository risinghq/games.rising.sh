import { BUILDINGS, ECONOMY } from "../sim/balance";
import { isTransport } from "../sim/infantry";
import type {
  BuildingKind,
  Faction,
  PerSide,
  UnitKind,
  World,
} from "../sim/types";
import { sfx } from "../core/audio";
import type { Controller } from "../core/controller";
import { PLAYER, isRooted } from "../core/controller";
import { createBanners } from "./banners";
import { createToasts } from "./toasts";
import { createTutorial } from "./tutorial";
import { createPauseMenu } from "./pause-menu";
import { createInfoCard } from "./info-card";
import { createBuildBar } from "./build-bar";
import { createChips, type Chip } from "./chips";
import { createSelectionPanel } from "./selection-panel";
import { createSurvivalHud } from "./survival";
import { createMinimap } from "./minimap";
import { createEndScreen } from "./end-screen";
import { createOpsHud } from "./ops";
import { mountHudLayout } from "./layout";
import { HINTS, type HintOffer } from "../core/hints";
import { fullscreen } from "./fullscreen";
import { SIDE_NAME } from "../core/side-style";
import { sidesOf } from "../sim/sides";

export interface HudApi {
  world: World;
  ctrl: Controller;
  /** The ground the camera sees (tiles; a trapezoid under the tilted view), outlined on the minimap. */
  viewQuad(): { x: number; y: number }[];
  centerCamera(wx: number, wy: number): void;
  zoomBy(factor: number): void;
  matchSeconds(): number;
  /** Spectator mode: each side's AI strategy name (a four-player map's four), else null. */
  strategies: PerSide<string> | null;
  enemy: { strategy: string; difficulty: string };
  /** Extra info-card line for a build option (the counter advisor). */
  cardNote?(kind: UnitKind | BuildingKind): string | null;
  /** Battlefield wrecks the player knows about (tiles), drawn as gold minimap dots. */
  wrecks?: () => { x: number; y: number }[];
  /** While a calldown is armed: the "Tap map: …" chip and its cancel (powers). */
  targetChip?: () => { label: string; cancel(): void } | null;
  /** Calldown reticles in flight (tiles), drawn as rings on the minimap. */
  calldowns?: () => { x: number; y: number; r: number; enemy: boolean }[];
  /** A big moment owns the screen (opener cards, the finale): no new hints, the hint clock stops. */
  busy?: () => boolean;
  /** Extra minimap marks (map objectives), drawn over the unit blips; k = minimap px per tile. */
  minimapOverlay?: (ctx: CanvasRenderingContext2D, k: number) => void;
  /**
   * Uncharted (mode.ts unchartedMatch, read once at the start): the map is played blind. The minimap
   * shows only what's been scouted, the pause menu has no map reveal, and the end screen reveals it.
   */
  uncharted?: boolean;
  /** A sound duel (an interactive feed): its pause menu and report buttons. Absent in single player and replays. */
  duel?: DuelHud;
  /** The match as a battle record (GameScene.battleRecord): the end screen's Copy replay JSON. Null: none to copy. */
  battleRecord?: () => object | null;
}

/**
 * A sound duel's parts of the HUD (SOUND-DUEL.md "MatchFeed and GameScene"),
 * from its feed (src/versus/feed/): the pause menu's line and its ways out
 * in place of "Quit to menu", and the report's buttons.
 */
export interface DuelHud {
  /** Who the other phone is: "your friend". */
  opponent: string;
  /** The input delay in ms (the pause line: "vs your friend · 🔊 400 ms"). */
  delayMs(): number;
  /** Resign, confirmed in the pause menu. `leave` ("Resign and leave"): no finale, straight to the report once it lands. */
  resign(leave: boolean): void;
  /** "Leave (no result)", confirmed: the match ends here for both phones. */
  leave(): void;
  /** The pause menu's ways out besides Resign: "Resign and leave" while the friend's packets arrive, "Leave (no result)" once the link is lost. */
  exits(): { resignAndLeave: boolean; leave: boolean };
  /** A resign is on its way: the pause menu offers none. */
  resigning(): boolean;
  /** The report's Rematch and Main menu: each leaves the duel first (its end frames go out), then reloads. */
  rematch(): void;
  menu(): void;
  /** The report's buttons between Rematch and the menu (Save battle). */
  actions(): { id: string; label: string; cls?: string; on(): void }[];
  /** A practice link (no sound): no record kept, and the report says so. */
  practice: boolean;
  /** An online duel, through the relay. */
  online?: boolean;
  /** The confirm lines, where a duel's don't fit (a four-player battle: resigning knocks you out, the others play on). */
  asks?: { resign: string; leave: string; leaveButton: string };
  /** Who played each side, for the report (a four-player online battle's names). */
  names?: Partial<PerSide<string>>;
}

/** What a duel's end screen adds: a head instead of VICTORY / DEFEAT (no result), and more buttons (Copy debug info). */
export interface EndOpts {
  head?: { title: string; cls: "win" | "lose"; sub: string };
  actions?: { id: string; label: string; cls?: string; on(): void }[];
}

export interface Hud {
  /** Every frame; `dtMs` is the frame's real time (drives hint pacing). */
  update(dtMs?: number): void;
  /** The end screen: who won, or "draw" (Robot Love), which never reads as a defeat; null: a duel with no result (`opts.head` says why). */
  showEnd(winner: Faction | "draw" | null, opts?: EndOpts): void;
  alert(msg: string, x: number, y: number): void;
  /** A small radio caption for an announcer line (tap jumps to x, y). */
  radio(msg: string, tone: string, x?: number, y?: number): void;
  /** A minimap ping; "inbound" is a bigger amber pulse for an approaching raid. */
  ping(x: number, y: number, kind?: "hit" | "inbound"): void;
  /** A 💡 tip in the ticker right now (feedback to a tap), shown for `ms`; tapping it jumps to (x, y). */
  hint(msg: string, ms?: number, x?: number, y?: number): void;
  /**
   * A one-time onboarding hint, paced through the hint queue (src/core/hints.ts):
   * at most one every 12 s, most important first, never over a banner or the
   * opener cards. Re-offering a waiting id is a no-op.
   */
  offerHint(h: HintOffer): void;
  /** Is a banner whose key starts with `prefix` showing or waiting? */
  bannerUp(prefix: string): boolean;
  /** A small toast (veteran promoted / lost…); tapping it jumps to (x, y). */
  notice(
    msg: string,
    tone: "good" | "bad" | "info",
    x: number,
    y: number,
  ): void;
  /** A plain short toast (e.g. why a calldown can't fire). */
  notify(msg: string, tone?: "bad" | "good"): void;
  /** A free-for-all player knocked out: the build dock and the ⚡ panel go, as a spectator sees the battle. */
  watchOnly(): void;
  togglePause(): void;
  destroy(): void;
}

export function createHud(api: HudApi): Hud {
  const root = document.getElementById("hud")!;
  root.innerHTML = `
    <div class="topbar">
      <div class="res" id="res"><span class="gear">⚙</span><span id="scrap">0</span><span class="rate" id="rate"></span></div>
      <div class="clock" id="clock">0:00</div>
      <div id="versus" class="versus" hidden></div>
      <div class="wavepill" id="wavepill" hidden></div>
      <div class="opspill" id="opspill" hidden></div>
    </div>
    <div class="tl">
      <button id="btn-menu" class="round" title="Pause (P)">❚❚</button>
      <button id="btn-mute" class="round" title="Mute all (sound settings in the pause menu)">🔊</button>
    </div>
    <div id="toasts" class="toasts"></div>
    <div id="banner" class="banner" hidden></div>
    <div class="minimap-wrap"><canvas id="minimap"></canvas></div>
    <div class="zoombtns">
      <button id="zoom-in" class="zb" title="Zoom in (+)">＋</button>
      <button id="zoom-out" class="zb" title="Zoom out (−)">−</button>
    </div>
    <div class="dock">
      <div class="ctx">
        <div class="selpanel" id="selpanel" hidden></div>
        <div class="chips" id="chips"></div>
      </div>
      <div class="buildbar">
        <div class="tabs" id="tabs"></div>
        <div class="grid" id="grid"></div>
      </div>
    </div>
    <div id="card" class="card" hidden></div>
    <div id="pause" class="screen" hidden></div>
    <div id="endscreen" class="screen" hidden></div>
  `;
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const scrapEl = $("#scrap");
  const rateEl = $("#rate");
  const clockEl = $("#clock");
  const chipsEl = $("#chips");
  const selEl = $("#selpanel");
  const tabsEl = $("#tabs");
  const gridEl = $("#grid");
  const cardEl = $("#card");
  const pauseEl = $("#pause");
  const endEl = $("#endscreen");
  const toastsEl = $("#toasts");
  const bannerEl = $("#banner");
  const uncharted = !!api.uncharted;
  // the ticker and banner sit under whatever the top band really occupies (src/ui/layout.ts)
  const layout = mountHudLayout(root);

  // keep HUD touches from reaching the game canvas
  const shield = (el: HTMLElement) =>
    el.addEventListener("pointerdown", (e) => e.stopPropagation());
  [
    root.querySelector(".dock"),
    root.querySelector(".tl"),
    root.querySelector(".zoombtns"),
    cardEl,
    toastsEl,
    bannerEl,
  ].forEach((el) => el && shield(el as HTMLElement));

  const w = api.world;
  const infoCard = createInfoCard(cardEl, api, w, layout);
  const toast = createToasts(toastsEl);
  const banners = createBanners(bannerEl, layout, api.centerCamera);
  // (ops brief the player themselves)
  const tutorial = createTutorial(
    w,
    api.matchSeconds,
    api.ctrl.spectator || !!w.ops,
  );
  const hints = tutorial.hints;
  const f = () => w.factions[PLAYER];
  // Last Stand: wave pill, call-wave chip, minimap arrow, end screen
  const surv = w.survival
    ? createSurvivalHud($("#wavepill"), w, {
        ctrl: api.ctrl,
        spectator: api.ctrl.spectator,
        centerCamera: api.centerCamera,
      })
    : null;
  const minimap = createMinimap($<HTMLCanvasElement>("#minimap"), {
    ...api,
    world: w,
    uncharted,
    survival: surv,
  });
  /** Reload straight into another match ("1", "spectate", "daily", "op:<id>"). */
  const relaunch = (token: string) => {
    try {
      sessionStorage.setItem("battledrones.rematch", token);
    } catch {
      /* ignore */
    }
    fullscreen.reload();
  };
  // Ops: goal pill under the clock, objectives card, end-screen stars (ui/ops.ts)
  const ops = w.ops
    ? createOpsHud($("#opspill"), root, w, { rematch: relaunch })
    : null;

  const buildBar = createBuildBar({
    api,
    world: w,
    tabsEl,
    gridEl,
    toast,
    infoCard,
  });
  const chipRow = createChips(chipsEl, api, w);
  const selection = createSelectionPanel(selEl, api, w);
  shield(selEl);

  // --------------------------------------------------------- top buttons ---
  const muteBtn = $<HTMLButtonElement>("#btn-mute");
  const syncMute = () => (muteBtn.textContent = sfx.muted ? "🔇" : "🔊");
  syncMute();
  // one-tap master mute; the per-bus switches live in the pause menu
  const offMute = sfx.onChange(syncMute);
  muteBtn.addEventListener("click", () => sfx.setMuted(!sfx.muted));
  /** The match is over: the end screen is up (or a duel ended with no result). Nothing pauses any more. */
  let over = false;
  const pauseMenu = createPauseMenu({
    api,
    world: w,
    panel: pauseEl,
    survival: surv,
    ops,
    uncharted,
    canPause: () => !over && endEl.hidden && !w.winner,
    quit: () => fullscreen.reload(),
    shield,
  });
  $("#btn-menu").addEventListener("click", pauseMenu.toggle);

  for (const [id, factor] of [
    ["zoom-in", 1.45],
    ["zoom-out", 1 / 1.45],
  ] as const)
    $(`#${id}`).addEventListener("click", () => api.zoomBy(factor));

  // (a four-player online battle: who plays which colour, the player's own side "You")
  const roster =
    api.duel?.names && sidesOf(w).length > 2 ? api.duel.names : null;
  if (api.ctrl.spectator || roster) {
    if (api.ctrl.spectator) root.classList.add("spectator");
    const versus = $("#versus");
    versus.hidden = false;
    // (a four-player map's four commanders: two by two)
    const sides = sidesOf(w);
    const label = (f: Faction) =>
      roster
        ? f === PLAYER
          ? "You"
          : (roster[f] ?? SIDE_NAME[f])
        : (api.strategies?.[f] ?? SIDE_NAME[f]);
    versus.classList.toggle("multi", sides.length > 2);
    versus.innerHTML = sides
      .map((f) => `<span class="vs-${f}"></span>`)
      .join("");
    for (const f of sides)
      versus.querySelector(`.vs-${f}`)!.textContent = label(f);
    versus.title = sides.map(label).join(" vs ");
  }
  /** A free-for-all's knocked-out sides, struck through on the spectator's pill as they go. */
  let outShown = 0;

  let lastScrap = -1;
  let lastClock = "";
  const incomeWindow: { t: number; v: number }[] = [];

  let lastFrame = performance.now();
  function update(dtMs?: number): void {
    const nowMs = performance.now();
    const dt = dtMs ?? Math.min(250, nowMs - lastFrame);
    lastFrame = nowMs;
    layout.refresh();
    if ((api.ctrl.spectator || roster) && (w.out?.length ?? 0) !== outShown) {
      outShown = w.out?.length ?? 0;
      // (a replay rewound past a knockout: that side is back in)
      for (const f of sidesOf(w))
        root
          .querySelector(`#versus .vs-${f}`)
          ?.classList.toggle("out", !!w.out?.some((o) => o.faction === f));
    }
    // one-time hints: one at a time, never over a banner or the opener cards, paused time doesn't count
    const busy = api.busy?.() ?? false;
    const quiet = busy || api.ctrl.paused || !!w.winner || banners.busy();
    const shown = hints.update(busy || api.ctrl.paused ? 0 : dt / 1000, quiet);
    if (shown) {
      const { x, y } = shown;
      toast(
        `💡 ${shown.msg}`,
        x !== undefined && y !== undefined
          ? () => api.centerCamera(x, y)
          : undefined,
        "hint",
        shown.ms ?? HINTS.showMs,
      );
    }
    // (a duel's pause menu: Leave appears once the link is lost, "Resign and leave" while packets arrive)
    pauseMenu.refresh();
    const fs = f();
    // (a sound duel: orders still on their way count as applied, controller.ts BuildView)
    const view = api.ctrl.view();
    const scrap = Math.floor(view.scrap);
    if (scrap !== lastScrap) {
      lastScrap = scrap;
      scrapEl.textContent = String(scrap);
    }
    const secs = api.matchSeconds();
    const clock = `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;
    if (clock !== lastClock) {
      lastClock = clock;
      clockEl.textContent = clock;
      // income over the last 60 s of harvesting and salvage
      const os = w.objectives.stats[PLAYER];
      const earned =
        fs.stats.scrapHarvested +
        fs.stats.scrapSalvaged +
        os.uplinkScrap +
        os.crateScrap;
      incomeWindow.push({ t: secs, v: earned });
      while (incomeWindow.length > 1 && secs - incomeWindow[0]!.t > 60)
        incomeWindow.shift();
      const first = incomeWindow[0]!;
      const span = Math.max(10, secs - first.t);
      const rate = ((earned - first.v) / span) * 60;
      rateEl.textContent = secs > 10 ? `+${Math.round(rate)}/m` : "";
    }
    surv?.update();
    ops?.update();

    const ctrl = api.ctrl;
    tutorial.tick();
    // chips
    const chips: Chip[] = [];
    // phones narrower than this get short chip labels so the squad chips fit on one row
    const narrow = window.innerWidth < 400;
    const armed = api.targetChip?.();
    if (armed) {
      // a calldown is armed: tap the map to fire it (src/ui/powers.ts)
      chips.push({
        id: "target",
        label: armed.label,
        cls: "info",
        on: () => {},
      });
      chips.push({
        id: "untarget",
        label: "✕",
        cls: "warn",
        on: () => armed.cancel(),
      });
    } else if (ctrl.placing) {
      // the ghost's spot: build it here, or why not (src/game/placement-view.ts)
      const why = ctrl.placementProblem();
      chips.push({
        id: "place",
        label: why ? `⚠ ${why}` : `✓ Place ${BUILDINGS[ctrl.placing].name}`,
        cls: why ? "place bad" : "place go",
        on: () => ctrl.commitPlacement(),
      });
      chips.push({
        id: "cancel",
        label: "✕",
        cls: "warn",
        on: () => (ctrl.placing = null),
      });
    } else if (ctrl.selectedUnits.size > 0 && !ctrl.spectator) {
      // loaded Condors: drop the squads where they are (a long-press on the map drops them there);
      // a lift in the air: set its Goliath down where it hovers
      const aboard = ctrl.aboardSelected();
      const lifts = ctrl.liftsSelected();
      const setDown = lifts.some((g) => g.goliath!.lift!.phase === "carrying");
      const anchor = chipRow.goliathChip(ctrl.goliathsSelected(), narrow);
      const unload = aboard > 0 || setDown;
      chips.push({
        id: "stop",
        label: narrow && (unload || anchor) ? "■" : "■ Stop",
        on: () => ctrl.stopSelected(),
      });
      if (unload)
        chips.push({
          id: "unload",
          label: aboard > 0 ? `⇣ Unload ${aboard}` : "⇣ Set down",
          cls: "unload",
          on: () => ctrl.unloadSelected(),
        });
      if (anchor) chips.push(anchor);
      // (unarmed Condors, lifts and anchored Goliaths have no fights to skip: Move only would
      // change nothing; on a phone the Unload or anchor chip takes its place in a mixed
      // selection, so the row stays one row. A sound duel: as the orders on their way leave them)
      const lifting = ctrl.liftMembers();
      const ahead = ctrl.ahead();
      const marchers = [...ctrl.selectedUnits].some((id) => {
        const u = w.units.get(id);
        return (
          !!u &&
          !isTransport(u.kind) &&
          !lifting.has(id) &&
          !isRooted(ahead.unit(u))
        );
      });
      if (marchers && (!narrow || (!unload && !anchor) || ctrl.forceMove))
        chips.push({
          id: "move",
          label: narrow ? "➜ Move" : "➜ Move only",
          active: ctrl.forceMove,
          on: () => (ctrl.forceMove = !ctrl.forceMove),
        });
      chips.push({ id: "clear", label: "✕", on: () => ctrl.clearSelection() });
    } else if (ctrl.selectedBuilding !== null && !ctrl.spectator) {
      const b = w.buildings.get(ctrl.selectedBuilding);
      if (b && b.kind !== "hq") {
        const refund = Math.floor(
          BUILDINGS[b.kind].cost *
            ECONOMY.sellRefund *
            (b.hp / BUILDINGS[b.kind].hp),
        );
        chips.push({
          id: "sell",
          label: `$ Sell +${refund}`,
          cls: "warn",
          on: () => ctrl.sellSelected(),
        });
      }
      chips.push({ id: "clear", label: "✕", on: () => ctrl.clearSelection() });
    } else if (!ctrl.spectator) {
      // (anchored Goliaths stay put: they're neither the army ⚔ grabs nor idle)
      const army = ctrl.armyIds().length;
      // units with no orders, when that's not simply everyone
      const idle = army > 0 ? ctrl.idleArmy() : [];
      const showIdle = idle.length > 0 && idle.length < army;
      // Last Stand: bring the next wave in early
      const call = surv?.chip();
      if (army)
        chips.push({
          id: "army",
          label: narrow && (showIdle || call) ? "⚔ Army" : "⚔ Select army",
          on: () => ctrl.selectArmy(),
        });
      if (showIdle)
        chips.push({
          id: "idle",
          label: `💤 Idle ${idle.length}`,
          cls: "idle",
          on: () => ctrl.selectUnits(ctrl.idleArmy()),
        });
      if (call) chips.push(call);
    }
    chipRow.render(chips);
    selection.render();
    buildBar.update(view);
    minimap.update(performance.now());
  }

  const showEndScreen = createEndScreen({
    api,
    world: w,
    panel: endEl,
    survival: surv,
    ops,
    uncharted,
    relaunch,
    menu: () => fullscreen.reload(),
    shield,
  });

  function showEnd(winner: Faction | "draw" | null, opts?: EndOpts): void {
    over = true;
    // (a duel can end while its pause menu is up: the friend left, or the worlds drifted apart)
    pauseMenu.close();
    showEndScreen(winner, opts);
  }

  return {
    update,
    showEnd,
    watchOnly() {
      root.classList.add("spectator");
    },
    alert(msg, x, y) {
      toast(`⚠ ${msg}`, () => api.centerCamera(x, y), "bad");
    },
    radio(msg, tone, x, y) {
      const jump =
        x !== undefined && y !== undefined
          ? () => api.centerCamera(x, y)
          : undefined;
      toast(`${msg}${jump ? " ›" : ""}`, jump, `radio ${tone}`, 2400);
    },
    ping(x, y, kind) {
      minimap.ping(x, y, kind);
    },
    hint(msg, ms = 7000, x, y) {
      toast(
        `💡 ${msg}`,
        x !== undefined && y !== undefined
          ? () => api.centerCamera(x, y)
          : undefined,
        "hint",
        ms,
      );
    },
    offerHint(h) {
      if (!api.ctrl.spectator) hints.offer(h);
    },
    bannerUp(prefix) {
      return banners.has(prefix);
    },
    notice(msg, tone, x, y) {
      toast(
        msg,
        () => api.centerCamera(x, y),
        tone === "info" ? "" : tone,
        3600,
      );
    },
    notify(msg, tone) {
      toast(msg, undefined, tone ?? "", tone === "bad" ? 2200 : 4200);
    },
    togglePause: pauseMenu.toggle,
    destroy() {
      banners.destroy();
      offMute();
      layout.destroy();
      pauseMenu.destroy();
      root.innerHTML = "";
    },
  };
}
