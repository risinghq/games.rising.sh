/** The main menu: its pickers, what each pick shows, and the way into every kind of match. */
import { DIFFICULTY, type Difficulty } from "../sim/ai/commander";
import { MAPS, isKnownMapId, mapById } from "../sim/maps";
import { isRandomMapId } from "../sim/mapgen";
import { sfx } from "../core/audio";
import { music } from "../game/music";
import { dailyOp, today } from "../core/daily";
import {
  gameMode,
  loadSettings,
  saveSettings,
  type GameType,
} from "../core/mode";
import { loadBest } from "../core/survival";
import { opById } from "../sim/ops";
import { mountMenuCareer, starsText } from "../ui/career";
import { mountMenuOps } from "../ui/ops";
import { mountUpdatePill } from "../ui/update";
import { scrollCue } from "../ui/hscroll";
import { showReplayPicker } from "../ui/replay-picker";
import { startDaily, startGame, startOp, watchSetup } from "../boot/match";
import { DuelEntry, duelPractice } from "./duel-entry";
import { FfaEntry } from "./ffa-entry";
import { Launcher } from "./launcher";
import { RandomPanel } from "./random-panel";
import {
  ffaInvite,
  inviteCode,
  isDuelRematch,
  isFfaRematch,
  onlineRematch,
  takeRematchToken,
} from "./rematch";
import { menuHtml } from "./template";

/** Is this map offered in the mode picked (Last Stand isn't played on the island map)? */
const offered = (id: string) =>
  gameMode.mode !== "survival" || mapById(id).lastStand !== false;
/** The map the menu shows and Play starts: the pick, or the first one offered in this mode. */
const shownMap = () =>
  offered(gameMode.mapId)
    ? gameMode.mapId
    : MAPS.find((x) => offered(x.id))!.id;

const SUBTITLE = {
  ops: "Short missions with a twist. Three stars each — can you take them all?",
  survival:
    "Hold your base against endless, themed waves. How long can you last?",
  fourPlayer:
    "Four commanders, one survivor. Knock out every rival's HQ and Goliaths.",
  skirmish:
    "Mine scrap. Build your swarm. Destroy the enemy HQ and its Goliaths.",
};

const all = (menu: HTMLElement, selector: string) =>
  menu.querySelectorAll<HTMLElement>(selector);

export function showMenu(linkedMap?: string | null): void {
  loadSettings();
  const token = takeRematchToken();
  // a sound duel's Rematch (SOUND-DUEL.md "Rematch"): before any audio context exists, link mode (the boot has
  // put the audio session back to "auto" already: Safari keeps a page's session type across a reload, and a
  // context made while it is play-and-record can take its rate from a snapshot of 16 kHz, src/link/rig/rig.ts "The
  // rate"). The menu's sound waits for the reconnect tap. (A practice link opens no rig and no guard, so no
  // link mode.)
  const duelRematch = isDuelRematch(token);
  if (duelRematch && !duelPractice && !onlineRematch()) sfx.linkMode = true;
  // an online duel's invite link (not over a rematch, which has its own room)
  const invite = duelRematch ? null : inviteCode();
  // a four-player battle's invite link, or the host's rematch (its new lobby, with the same code)
  const ffaJoin = duelRematch ? null : ffaInvite();
  // ?map=<id> (a shared random map, or any built-in): preselect it and keep it as the pick
  if (linkedMap && isKnownMapId(linkedMap)) {
    gameMode.mapId = linkedMap;
    if (gameMode.mode === "ops") gameMode.mode = "skirmish";
    saveSettings();
  }

  const menu = document.createElement("div");
  menu.id = "splash";
  menu.className = "menu";
  const random = new RandomPanel(menu, {
    changed: () => sync(),
    play: () => void launcher.begin(false),
  });
  menu.innerHTML = menuHtml(random);
  document.getElementById("hud")!.appendChild(menu);
  mountKeyArt(menu);

  // menu music: a gentle take on the selected map's theme, from the first touch
  if (!duelRematch) sfx.unlockOnGesture();
  const offMute = mountMuteButton(menu);
  const offUpdate = mountUpdatePill(menu);
  const launcher = new Launcher({
    menu,
    offered,
    shownMap,
    release: () => (offMute(), offUpdate()),
  });
  const playMenuMusic = () => music.play("menu", mapById(shownMap()).biome);
  const ffa = new FfaEntry({ menu, launcher, shownMap, playMenuMusic });
  const duel = new DuelEntry({
    menu,
    launcher,
    shownMap,
    playMenuMusic,
    openFfaHost: () => ffa.openHost(),
  });

  // career: rank badge, Daily Op card, mutator picker, map stars (ui/career.ts)
  const career = mountMenuCareer(menu, {
    playDaily: (op) => void launcher.begin(false, () => startDaily(op)),
    changed: () => saveSettings(),
  });
  // Ops: op cards, progress line and the briefing sheet (ui/ops.ts)
  const ops = mountMenuOps(menu, {
    start: (op) => void launcher.begin(false, () => startOp(op)),
    selectedId: () => gameMode.opId,
    select: (id) => {
      gameMode.opId = id;
      saveSettings();
      sync(); // the Play button names the picked op
    },
  });
  // the map and Ops rows scroll sideways on phones: fade + chevrons say so
  const mapRow = scrollCue(menu.querySelector<HTMLElement>("#maps")!);
  scrollCue(menu.querySelector<HTMLElement>("#opcards")!);
  let revealed = "";
  let menuBiome: string | null = null;

  /** Each map card: shown if this mode offers it, marked if picked, with its Last Stand best or its stars. */
  const syncMapCards = (shown: string, survival: boolean) => {
    all(menu, "#maps .mapcard").forEach((el) => {
      el.hidden = !offered(el.dataset.id!);
      el.classList.toggle("on", el.dataset.id === shown);
      // Last Stand: each map card shows its best for the chosen difficulty
      const badge = el.querySelector<HTMLElement>(".mbest")!;
      const rec = survival
        ? loadBest(el.dataset.id!, gameMode.difficulty)
        : null;
      badge.hidden = !rec;
      badge.textContent = rec ? `🛡 ${rec.best}` : "";
      // (generated maps earn no stars: there are endlessly many)
      const stars = el.querySelector<HTMLElement>(".mstars")!;
      const noStars = survival || isRandomMapId(el.dataset.id!);
      const mask = noStars ? 0 : career.starsFor(el.dataset.id!);
      stars.hidden = noStars;
      stars.textContent = starsText(mask);
      stars.classList.toggle("got", mask > 0);
    });
    // bring the picked map into view when the row first shows (or shows again)
    const pick = menu.querySelector<HTMLElement>(
      `#maps .mapcard[data-id="${shown}"]`,
    );
    const key = gameMode.mode === "ops" ? "" : `${gameMode.mode}:${shown}`;
    if (key && key !== revealed && pick) {
      const smooth = revealed !== ""; // (opening the menu: already centred, no slide)
      requestAnimationFrame(() => mapRow.reveal(pick, smooth));
      revealed = key;
    }
  };

  /** Last Stand's best on the shown map and difficulty. */
  const syncBest = (shown: string, survival: boolean, blind: boolean) => {
    const best = menu.querySelector<HTMLElement>("#lsbest")!;
    best.hidden = !survival;
    if (!survival) return;
    const rec = loadBest(shown, gameMode.difficulty);
    const m = mapById(shown);
    const where = `${blind ? `Uncharted #${m.random?.code ?? ""}` : m.name} · ${DIFFICULTY[gameMode.difficulty].label}`;
    best.innerHTML = rec
      ? `🏆 Best on ${where}: <b>${rec.best} wave${rec.best === 1 ? "" : "s"}</b>`
      : `No record yet on ${where} — set one!`;
  };

  function sync(): void {
    const survival = gameMode.mode === "survival";
    const opsMode = gameMode.mode === "ops";
    career.sync();
    for (const id of ["#opsum", "#opcards", "#opblurb"])
      menu.querySelector<HTMLElement>(id)!.hidden = !opsMode;
    for (const id of ["#maps", "#blurb", "#diff"])
      menu.querySelector<HTMLElement>(id)!.hidden = opsMode;
    random.sync();
    ops.sync();
    menu.querySelector<HTMLElement>("#play-spectate")!.hidden = opsMode;
    menu.classList.toggle("ops-mode", opsMode);
    // Last Stand isn't offered on every map (the island map): show the first that is, without
    // losing the skirmish pick (Play points the match at the shown map: see Launcher.begin)
    const shown = shownMap();
    syncMapCards(shown, survival);
    // the menu theme follows the map on show
    const biome = mapById(shown).biome;
    if (biome !== menuBiome) {
      menuBiome = biome;
      music.play("menu", biome);
    }
    all(menu, "#diff button").forEach((el) =>
      el.classList.toggle("on", el.dataset.d === gameMode.difficulty),
    );
    all(menu, "#gmode button").forEach((el) =>
      el.classList.toggle("on", el.dataset.m === gameMode.mode),
    );
    const m = mapById(shown);
    const blind = gameMode.uncharted && isRandomMapId(shown);
    menu.querySelector("#blurb")!.textContent = blind
      ? "An unknown battlefield. Scout it to learn its shape."
      : m.blurb;
    menu.querySelector<HTMLElement>("#rndpanel")!.hidden =
      opsMode || !isRandomMapId(shown);
    const fourPlayer = m.players === 4;
    menu.querySelector("#sub")!.textContent = opsMode
      ? SUBTITLE.ops
      : survival
        ? SUBTITLE.survival
        : fourPlayer
          ? SUBTITLE.fourPlayer
          : SUBTITLE.skirmish;
    duel.sync(gameMode.mode === "skirmish", fourPlayer);
    syncBest(shown, survival, blind);
    const sel = ops.selected();
    menu.querySelector("#play")!.textContent = opsMode
      ? ops.locked(sel)
        ? "🔒 Locked"
        : `▶ Op: ${sel.title}`
      : survival
        ? "▶ Start Last Stand"
        : "▶ Play";
    menu
      .querySelector("#play")!
      .classList.toggle("locked", opsMode && ops.locked(sel));
    menu.querySelector("#play-spectate")!.textContent = survival
      ? "🤖 Watch AI defend"
      : "🤖 Watch AI vs AI";
  }
  sync();

  bindPickers(menu, random, sync);
  random.bind();
  bindPlay(menu, launcher, ops);

  if (ffaJoin) ffa.join(ffaJoin.code, ffaJoin.seat);
  else if (isFfaRematch(token)) ffa.rematch();
  if (invite) duel.showInvite(invite);
  // (after the first sync: it stops the menu music)
  if (duelRematch) duel.showRematch();
  if (skipIntoRematch(token)) {
    launcher.leaveMenu();
    void startGame();
    // audio needs a gesture: sfx.unlockOnGesture() (above) starts it on the first touch
  }
}

/** The key art, portrait or landscape (inline, document-relative URLs keep GitHub Pages subpaths working). */
function mountKeyArt(menu: HTMLElement): void {
  const art = menu.querySelector<HTMLElement>(".keyart")!;
  const landscape = window.matchMedia("(orientation: landscape)");
  const setArt = () =>
    (art.style.backgroundImage = `url(assets/ui/keyart-${landscape.matches ? "landscape" : "portrait"}.webp)`);
  setArt();
  landscape.addEventListener("change", setArt);
}

/** The corner mute button; returns what to call when the menu goes. */
function mountMuteButton(menu: HTMLElement): () => void {
  const button = menu.querySelector<HTMLButtonElement>("#menu-mute")!;
  const show = () => (button.textContent = sfx.muted ? "🔇" : "🔊");
  show();
  button.addEventListener("click", () => sfx.setMuted(!sfx.muted));
  return sfx.onChange(show);
}

/** The map cards, difficulty and mode pickers, and the help toggle. */
function bindPickers(
  menu: HTMLElement,
  random: RandomPanel,
  sync: () => void,
): void {
  all(menu, "#maps .mapcard").forEach((el) =>
    el.addEventListener("click", () => {
      if (el.id === "rndcard" && random.tapped(el)) return;
      gameMode.mapId = el.dataset.id!;
      random.chose(gameMode.mapId);
      saveSettings();
      sync();
    }),
  );
  all(menu, "#diff button").forEach((el) =>
    el.addEventListener("click", () => {
      gameMode.difficulty = el.dataset.d as Difficulty;
      saveSettings();
      sync();
    }),
  );
  all(menu, "#gmode button").forEach((el) =>
    el.addEventListener("click", () => {
      gameMode.mode = el.dataset.m as GameType;
      sfx.play("click", 0.5);
      saveSettings();
      sync();
    }),
  );
  menu.querySelector("#howto")!.addEventListener("click", () => {
    const h = menu.querySelector<HTMLElement>("#helpbox")!;
    h.hidden = !h.hidden;
  });
}

/** Play, Watch AI vs AI and Watch a replay. */
function bindPlay(
  menu: HTMLElement,
  launcher: Launcher,
  ops: ReturnType<typeof mountMenuOps>,
): void {
  menu.querySelector("#play")!.addEventListener("click", () => {
    if (gameMode.mode !== "ops") return void launcher.begin(false);
    const op = ops.selected();
    sfx.play("click", 0.5);
    if (!ops.locked(op)) ops.openBrief(op);
  });
  menu
    .querySelector("#play-spectate")!
    .addEventListener("click", () => launcher.begin(true));
  // an agent battle's record, pasted or picked: the viewer loads only now (game/replay.ts)
  menu.querySelector("#play-replay")!.addEventListener("click", () => {
    sfx.play("click", 0.5);
    showReplayPicker(menu, async (json) => {
      const { replayFromJson } = await import("../game/replay");
      const feed = replayFromJson(json);
      await launcher.begin(true, () => watchSetup(feed), feed);
    });
  });
}

/** "Rematch" from the end screen skips straight back into a game: sets the match up and says whether to start it. */
function skipIntoRematch(token: string | null): boolean {
  try {
    const op = token?.startsWith("op:") ? opById(token.slice(3)) : null;
    const rematch =
      token === "1" || token === "spectate" || token === "daily" || !!op;
    if (token === "spectate") gameMode.spectator = true; // another AI-vs-AI match
    if (token === "daily") startDaily(dailyOp(today()));
    if (op) startOp(op);
    return rematch;
  } catch {
    return false;
  }
}
