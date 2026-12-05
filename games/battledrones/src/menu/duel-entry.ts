/**
 * The menu's way into the sound duel and the online duel (SOUND-DUEL.md "Getting into a duel"): the lobby and
 * everything under it come in one lazily loaded chunk, fetched once the menu shows on a phone that can run it (a
 * secure context with AudioWorklet and a microphone), or in every build with ?duel=loop / ?duel=relay (no sound).
 * (types only otherwise: the chunk is reached through loadDuel() alone)
 */
import { mapById } from "../sim/maps";
import { sfx } from "../core/audio";
import { music } from "../game/music";
import { activeMutators, duelSetup } from "../core/mode";
import { openSheet } from "../ui/career";
import { fullscreen, resetAudioSession } from "../ui/fullscreen";
import type * as DuelLobby from "../versus/lobby";
import type { VersusFeed } from "../versus/feed";
import type { Launcher } from "./launcher";
import { DUEL_UPDATE, onlineRematch } from "./rematch";

let duelLoad: Promise<typeof DuelLobby> | null = null;
const loadDuel = (): Promise<typeof DuelLobby> =>
  (duelLoad ??= import("../versus/lobby"));
export const duelPractice = ["loop", "relay"].includes(
  new URLSearchParams(location.search).get("duel") ?? "",
);
const canDuel = (): boolean =>
  duelPractice ||
  (window.isSecureContext &&
    typeof AudioWorkletNode === "function" &&
    typeof navigator.mediaDevices?.getUserMedia === "function");

export interface DuelEntryHost {
  menu: HTMLElement;
  launcher: Launcher;
  shownMap(): string;
  /** The menu's music for the shown map. */
  playMenuMusic(): void;
  /** The online button on a four-player map opens the four-player lobby instead. */
  openFfaHost(): void;
}

export class DuelEntry {
  private readonly duelable = canDuel();
  private readonly row: HTMLElement;
  private readonly soundButton: HTMLButtonElement;
  private readonly onlineButton: HTMLButtonElement;
  private duel: typeof DuelLobby | null = null;
  private broken = false;
  private loaded = false;
  /** A lobby is open, or still saying the end after a Cancel past GO (up to 2 s): no second Duel or Rematch tap until it lets go. */
  private live = false;
  private screen: HTMLElement | null = null;
  /** The Duel tap's full screen, armed for the next tap once the rig has the microphone. */
  private disarmFullscreen: (() => void) | null = null;

  constructor(private readonly host: DuelEntryHost) {
    const menu = host.menu;
    this.row = menu.querySelector<HTMLElement>("#duelrow")!;
    this.soundButton = menu.querySelector<HTMLButtonElement>("#play-duel")!;
    this.onlineButton = menu.querySelector<HTMLButtonElement>("#play-online")!;
    // (every browser can duel online: the chunk always loads)
    this.syncButtons();
    loadDuel()
      .then(
        (d) => void (this.duel = d),
        (e: unknown) => {
          console.warn("sound duel:", e);
          this.broken = true; // (the tap says a new version is ready)
        },
      )
      .finally(() => {
        this.loaded = true;
        this.syncButtons();
      });
    this.soundButton.addEventListener("click", () =>
      this.tapOr((d) => this.tap(d, false)),
    );
    this.onlineButton.addEventListener("click", () => {
      if (mapById(host.shownMap()).players === 4) return host.openFfaHost();
      this.tapOr((d) => this.tap(d, false, { seat: "host" }));
    });
  }

  /** The buttons follow the mode (Skirmish only) and the shown map (a four-player map: no sound duel, online seats up to four). */
  sync(skirmish: boolean, fourPlayer: boolean): void {
    this.row.hidden = !skirmish;
    this.soundButton.hidden = !this.duelable || fourPlayer;
    this.onlineButton.textContent = fourPlayer
      ? "🌐 Battle friends online (up to 4)"
      : "🌐 Duel a friend online";
  }

  /** A duel's Rematch from this boot: one button, whose tap is the Duel tap paired with the stored role and plan. */
  showRematch(): void {
    music.stop();
    const online = onlineRematch();
    const { scr, button } = this.coverMenu(
      `
        <button class="cta big" id="duel-rematch" disabled>${
          // (a practice link and an online duel have no sound to reconnect and ask for no microphone)
          duelPractice || online
            ? "Rematch · tap to start"
            : "Rematch · tap to reconnect<br /><small>(allow the microphone if asked)</small>"
        }</button>
        <button class="cta alt" id="duel-menu">Menu</button>`,
      "#duel-rematch",
    );
    button.addEventListener("click", () =>
      this.tapOr((d) => this.tap(d, true)),
    );
    // (declined: no rig was opened, so closed() puts the audio session back itself)
    scr.querySelector("#duel-menu")!.addEventListener("click", () => {
      if (!this.live) this.closed();
    });
  }

  /** An online duel's invite link: one button, whose tap joins the friend's room. */
  showInvite(code: string): void {
    const { scr, button } = this.coverMenu(
      `
        <p class="sh-sub">🌐 Your friend has challenged you to a duel</p>
        <button class="cta big" id="duel-join" disabled>⚔️ Join the battle</button>
        <button class="cta alt" id="duel-menu">Menu</button>`,
      "#duel-join",
    );
    // (the link is used up: a reload or the match's Menu comes back to the menu)
    const forget = () =>
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    button.addEventListener("click", () =>
      this.tapOr((d) => {
        forget();
        this.tap(d, false, { seat: "guest", code });
      }),
    );
    scr.querySelector("#duel-menu")!.addEventListener("click", () => {
      forget();
      scr.remove();
      if (this.screen === scr) this.screen = null;
    });
  }

  /** A full-screen cover over the menu (which scrolls) holding `html`; `buttonSelector` stays disabled until the chunk is in. */
  private coverMenu(
    html: string,
    buttonSelector: string,
  ): { scr: HTMLElement; button: HTMLButtonElement } {
    const scr = (this.screen = document.createElement("div"));
    scr.className = "screen";
    scr.style.position = "fixed";
    scr.innerHTML = `<div class="loadbox">${html}</div>`;
    this.host.menu.appendChild(scr);
    const button = scr.querySelector<HTMLButtonElement>(buttonSelector)!;
    void loadDuel().then(
      () => (button.disabled = false),
      () => {
        button.disabled = false;
        button.textContent = DUEL_UPDATE;
      },
    );
    return { scr, button };
  }

  /** Run a tap once the chunk is in; if it failed to load, say a new version is ready. */
  private tapOr(run: (d: typeof DuelLobby) => void): void {
    if (this.duel) run(this.duel);
    else if (this.broken) this.showUpdate();
  }

  private syncButtons(): void {
    const on = this.loaded && !this.live;
    for (const b of [this.soundButton, this.onlineButton]) {
      b.disabled = !on;
      b.style.opacity = on ? "" : "0.6";
    }
  }

  /** The duel's match: the launcher's begin, with the agreed map, mutators and side (never saved). */
  private readonly start = (feed: VersusFeed): void =>
    void this.host.launcher.begin(false, () => duelSetup(feed.config), feed);

  /** The lobby let the duel's audio go with no match (Cancel, an error, the rematch's fallback), or the rematch was declined: the menu again. */
  private readonly closed = (): void => {
    this.live = false;
    this.disarmFullscreen?.();
    this.disarmFullscreen = null;
    // (a game began from the menu while a lobby still said the end, after a Cancel past GO: the menu and its music
    // are gone, the game's own music plays, and the lobby has let the rig, the guard and link mode go itself)
    if (this.host.launcher.starting) return;
    this.syncButtons();
    this.screen?.remove();
    this.screen = null;
    // (the rig's close() already did, if one was opened, and so did the boot; the rematch boot's Menu opened none)
    resetAudioSession();
    sfx.linkMode = false;
    sfx.unlockOnGesture();
    this.host.playMenuMusic();
  };

  /**
   * The Duel tap, synchronously, in this order (SOUND-DUEL.md "The tap"); `rematch`: the rematch's reconnect tap.
   * `online`: a new online duel (relay/README.md), this phone's seat; an online rematch says so itself
   * (tapPlan). Online there is no rig and no guard.
   */
  private tap(
    d: typeof DuelLobby,
    rematch: boolean,
    online: DuelLobby.LobbyOptions["online"] = null,
  ): void {
    // (one lobby at a time: an old one's late release would turn the new one's guard and link mode off)
    if (this.live) return;
    this.live = true;
    this.syncButtons();
    const plan = d.tapPlan(rematch);
    const silent = !!plan.practice || plan.online || !!online;
    // the game's context before the rig's play-and-record, as the rig's own (src/link/rig/rig.ts "The rate"): from
    // the menu the first touch has made it already and this only resumes it, but the rematch boot makes none
    // until this tap, and after the rig it would be born under play-and-record
    sfx.unlock();
    const rig = silent ? null : d.openRig({ micMode: plan.micMode });
    if (!silent)
      try {
        sfx.setLinkGuard("high");
      } catch (e) {
        console.warn("link guard:", e); // (the duel goes on without it)
      }
    music.stop();
    // full screen: a practice link's at once (last: it consumes the activation), the rig's on the first tap once
    // it has the microphone, as on iPadOS a full-screen page hides the microphone prompt. A new online host's
    // waits until the friend is there (the lobby arms it): the share sheet comes first
    if (!rig) {
      if (online?.seat !== "host") void fullscreen.enter();
    } else
      rig.ready.then(
        () => {
          if (!this.live || rig.state === "closed") return; // (this lobby let it go)
          this.disarmFullscreen?.();
          this.disarmFullscreen = fullscreen.enterOnGesture();
        },
        () => undefined, // (the lobby tells it)
      );
    const o = {
      host: this.host.menu,
      rig,
      shownMap: this.host.shownMap(),
      mutators: activeMutators(),
      start: this.start,
      onClose: this.closed,
      online,
    };
    if (rematch) d.reconnect(o);
    else d.showLobby(o);
  }

  private showUpdate(): void {
    const wrap = openSheet(
      this.host.menu,
      "duelupdate",
      `<h2>🔊 Duel a friend</h2>
       <p class="sh-sub">${DUEL_UPDATE}</p>
       <div class="sh-actions"><button class="cta alt sheet-close">Close</button><button class="cta" id="duel-reload">Reload</button></div>`,
    );
    wrap
      .querySelector("#duel-reload")!
      .addEventListener("click", () => fullscreen.reload());
  }
}
