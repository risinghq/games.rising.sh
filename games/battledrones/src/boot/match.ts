/** Starting a match from a boot or a menu choice: the loading screen, the scene, and what each kind of match sets up. */
import { mapById } from "../sim/maps";
import type { MutatorId } from "../sim/rules";
import type { OpDef } from "../sim/ops";
import { sfx } from "../core/audio";
import { loadTerrainArt } from "../game/assets";
import { GameScene, type MatchFeed } from "../game/GameScene";
import { setLocalSide } from "../core/controller";
import type { DailyOp } from "../core/daily";
import { gameMode, saveSettings, unchartedMatch } from "../core/mode";

/** Render at device resolution (capped at 2× for phone GPUs) for crisp art. */
const dpr = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));

export async function startGame(feed?: MatchFeed): Promise<void> {
  const hud = document.getElementById("hud")!;
  const loading = document.createElement("div");
  loading.id = "loading";
  loading.className = "screen";
  const def = mapById(gameMode.mapId);
  // (Uncharted: not even the name gives the map away)
  const where = unchartedMatch()
    ? "uncharted territory"
    : def.id === gameMode.mapId
      ? def.name
      : "battlefield";
  loading.innerHTML = `<div class="loadbox"><p>Deploying to ${where}…</p><div class="loadtrack"><div id="loadbar"></div></div></div>`;
  hud.appendChild(loading);
  const bar = loading.querySelector<HTMLElement>("#loadbar");
  // the painted terrain is draped over the 3D landscape; a failed chunk falls back to flat colours
  const art = await loadTerrainArt(def.id, def.size, def.biome, (k) => {
    if (bar) bar.style.width = `${Math.round(k * 90)}%`;
  });
  if (bar) bar.style.width = "100%";
  // (let the full bar paint before the scene build blocks the main thread)
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  // /?side=red, in every build: a skirmish played as red against a blue AI, the side a sound duel's
  // other phone plays (SOUND-DUEL.md "Playing red"). Not Last Stand, an op or the Daily Op, which
  // are set up for blue, nor a watched match; a fed match (a replay, a duel) brings its own side.
  // (before the scene: its presenters copy the side as they are built)
  const asRed = new URLSearchParams(location.search).get("side") === "red";
  if (
    asRed &&
    !feed &&
    gameMode.mode === "skirmish" &&
    !gameMode.spectator &&
    !gameMode.daily &&
    !gameMode.op
  )
    setLocalSide("red");
  const scene = new GameScene(
    document.getElementById("game")!,
    dpr(),
    art,
    feed,
  );
  window.addEventListener("resize", () => scene.resize());
  window.addEventListener("orientationchange", () =>
    setTimeout(() => scene.resize(), 200),
  );
}

/**
 * `/?replay=<record>`, in every build: fetch a battle record by its link
 * (relative to the game, any CORS-enabled URL, a file on GitHub or a Gist) and
 * watch it. Its Menu buttons leave the link behind (ui/fullscreen.ts).
 */
export async function watchLinked(url: string, follow: boolean): Promise<void> {
  const note = document.createElement("div");
  note.className = "screen";
  note.innerHTML = `<div class="loadbox"><p>Fetching the battle record…</p></div>`;
  document.getElementById("hud")!.appendChild(note);
  const feed = await import("../game/replay")
    .then((m) => m.loadReplay(url, follow))
    .catch((e: unknown) => {
      note.innerHTML = `<div class="panel"><p class="time"></p><button class="cta">Main menu</button></div>`;
      note.querySelector("p")!.textContent =
        `Couldn't play that battle record. ${e instanceof Error ? e.message : String(e)}`;
      note
        .querySelector("button")!
        .addEventListener("click", () => location.assign("./"));
      return null;
    });
  if (!feed) return;
  note.remove();
  watchSetup(feed);
  sfx.unlockOnGesture(); // (no menu was tapped: the sound starts on the first touch)
  await startGame(feed);
}

/** Point the next match at a battle replay's map and rules (not saved: the player's own picks stay). */
export function watchSetup(feed: {
  record: { map: string; mutators: MutatorId[] };
}): void {
  Object.assign(gameMode, {
    mapId: feed.record.map,
    spectator: true,
    mode: "skirmish",
    mutators: feed.record.mutators,
    daily: null,
    op: null,
  });
}

/** Point the next match at an op (not saved: the op fixes map, enemy and rules). */
export function startOp(op: OpDef): void {
  // remember the pick (and the Ops tab) before the op's own map and difficulty take over
  gameMode.opId = op.id;
  gameMode.mode = "ops";
  saveSettings();
  gameMode.op = op;
  gameMode.mapId = op.map;
  gameMode.difficulty =
    op.ai && op.ai !== "survival"
      ? op.ai.difficulty
      : (op.survival?.difficulty ?? "normal");
}

/** Point the next match at the Daily Op (not saved: the player's own picks stay). */
export function startDaily(op: DailyOp): void {
  gameMode.daily = op;
  gameMode.mapId = op.mapId;
  gameMode.difficulty = op.difficulty;
  gameMode.mode = "skirmish";
}
