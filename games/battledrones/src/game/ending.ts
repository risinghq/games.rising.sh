import { BUILDINGS } from "../sim/balance";
import { isMulti } from "../sim/sides";
import type { Faction, FxEvent, World } from "../sim/types";
import { buildingCenter, hqOf } from "../sim/world";
import type { EndOpts, Hud } from "../ui/hud";
import type { PowerPanel } from "../ui/powers";
import { sfx } from "../core/audio";
import { announce } from "../core/announce";
import { PLAYER, type Controller } from "../core/controller";
import type { Chronicle } from "../core/chronicle";
import {
  FINALE,
  Finale,
  LOVE_FINALE,
  finaleBanner,
  finaleOutcome,
  finaleZoom,
  freeAreaOffset,
  type FinaleCause,
} from "./finale";
import { homeBox } from "./framing";
import type { MatchInput } from "./input";
import { DEFAULT_ZOOM, MAX_ZOOM, type MatchCamera } from "./match-camera";
import { settleCareer } from "../core/meta";
import { gameMode } from "../core/mode";
import { music } from "./music";
import type { OpsPresenter } from "./ops";
import type { MatchOverlay } from "./overlay";
import type { EntityRenderer } from "./render/entities";
import type { Fx } from "./render/fx";
import type { SurvivalPresenter } from "../core/survival";
import { finishRun } from "../core/survival";
import type { CameraRig } from "./three/camera";
import type { View } from "./three/view";

/** Why a duel ended with no result (MatchEnding.abort): the worlds drifted apart, the friend left, or this phone left. */
export type DuelAbortReason = "desync" | "left" | "lost";
/** Why an online battle ended with no result: a duel's reasons, or a four-player battle's host left or the pages drifted apart. */
export type AbortReason = DuelAbortReason | "host" | "split";

/** The end screen's head for each abort (SOUND-DUEL.md "Hash trail", "Leaving"). */
const ABORT_HEAD: Record<
  AbortReason,
  { title: string; cls: "lose"; sub: string }
> = {
  desync: {
    title: "OUT OF SYNC",
    cls: "lose",
    sub: "No contest: the two phones' games drifted apart",
  },
  left: { title: "FRIEND LEFT", cls: "lose", sub: "No result" },
  lost: { title: "SIGNAL LOST", cls: "lose", sub: "You left · No result" },
  // a four-player online battle (src/ffa): the host's page went, or the pages' worlds drifted apart
  host: {
    title: "HOST LEFT",
    cls: "lose",
    sub: "The battle ended with the host's page · No result",
  },
  split: {
    title: "OUT OF SYNC",
    cls: "lose",
    sub: "No contest: the players' games drifted apart",
  },
};

/** Where the match was decided, sized for what died. */
interface DecidedAt {
  x: number;
  y: number;
  size: number;
  cause: FinaleCause;
}

/** What the ending needs of the match around it; the late-built parts are asked for lazily. */
export interface EndingDeps {
  world: World;
  view: View;
  fx: Fx;
  entities: EntityRenderer;
  rig: CameraRig;
  camera: MatchCamera;
  ctrl: Controller;
  overlay: MatchOverlay;
  /** A duel keeps its own career record (src/versus/records.ts). */
  interactive: boolean;
  input(): MatchInput;
  hud(): Hud;
  powerUi(): PowerPanel | undefined;
  ops(): OpsPresenter | null;
  survival(): SurvivalPresenter | null;
  chronicle(): Chronicle;
}

/**
 * How a match ends: the finale that follows the deciding kill (slow motion,
 * a camera glide onto the wreck, rolling blasts, a white flash with the
 * result line, then the after-action report), or a duel's no-result abort.
 * Robot Love: the camera glides onto the two Goliaths as they meet, hearts,
 * and a draw.
 */
export class MatchEnding {
  private finale: Finale | null = null;
  private decidedAt: DecidedAt | null = null;
  private ended = false;
  /** A duel's no-result end: no finale, no report of a winner. */
  private aborted: AbortReason | null = null;

  constructor(private readonly d: EndingDeps) {}

  /** The finale owns the camera. */
  get active(): boolean {
    return this.finale !== null;
  }

  /** The match is over here: decided (its finale may still be playing) or aborted. */
  get over(): boolean {
    return this.ended;
  }

  get abortReason(): AbortReason | null {
    return this.aborted;
  }

  /** Advance the finale by `delta` real ms; the speed the world's effects run at (1 with no finale). */
  advance(delta: number): number {
    this.finale?.update(delta);
    return this.finale?.timeScale ?? 1;
  }

  /** A seek back before the end: the match is undecided again. */
  rewind(): void {
    this.finale = null;
    this.decidedAt = null;
    this.ended = false;
  }

  /**
   * The finale looks at the death that decided the match: the loser's HQ, or its last Goliath (in one
   * tick unit deaths come before building deaths, and an HQ that falls with them is what decides it).
   */
  noteDecider(ev: FxEvent): void {
    const w = this.d.world;
    if (
      ev.type !== "death" ||
      !w.winner ||
      w.winner === "draw" ||
      ev.faction === w.winner
    )
      return;
    if (ev.buildingKind === "hq")
      this.decidedAt = {
        x: ev.x,
        y: ev.y,
        size: BUILDINGS.hq.size,
        cause: "hq",
      };
    else if (ev.unitKind === "goliath" && this.decidedAt?.cause !== "hq")
      this.decidedAt = { x: ev.x, y: ev.y, size: 2, cause: "goliath" };
  }

  /** (a sound duel) the finale looks at the side that gave up: its HQ, else the middle of its home box. */
  noteResign(faction: Faction): void {
    if (this.decidedAt?.cause === "resign") return; // (both at once: the first one's)
    const w = this.d.world;
    const hq = hqOf(w, faction);
    const box = hq ? null : homeBox(w, faction);
    const c = hq
      ? buildingCenter(hq)
      : box
        ? { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }
        : { x: w.width / 2, y: w.height / 2 };
    this.decidedAt = {
      x: c.x,
      y: c.y,
      size: hq ? BUILDINGS.hq.size : 2,
      cause: "resign",
    };
  }

  /** The sim has a winner: settle the career and start the finale, once. */
  conclude(): void {
    const world = this.d.world;
    if (!world.winner || this.ended) return;
    const survival = this.d.survival();
    this.ended = true;
    const won = world.winner === PLAYER;
    // Last Stand always ends in defeat; a new record still gets the fanfare
    const run =
      survival && !gameMode.spectator && !world.ops
        ? finishRun(world, world.mapId, survival.difficulty)
        : null;
    this.d.chronicle().finish();
    // XP, medals, stars (spectators: no-op; a duel keeps its own record, src/versus/records.ts)
    if (!this.d.interactive) settleCareer(world, PLAYER);
    this.playFinale(this.d.ops(), survival, () => {
      // at the flash the score resolves into a fanfare / lament; the SFX jingle covers music-off
      // (Robot Love: a draw resolves on its own sweet sting; its chime has already rung for music-off)
      const draw = world.winner === "draw";
      const outcome = draw
        ? "draw"
        : finaleOutcome({
            won,
            newRecord: !!run?.isNew,
            spectator: gameMode.spectator,
            survival: !!survival,
          });
      // (a duel's draw is Robot Love's only when two Goliaths fell in love: both resigning has no love sting, SOUND-DUEL.md "Resign")
      const played = this.d.interactive
        ? music.finale(outcome, { love: !!world.love })
        : music.finale(outcome);
      if (!played && !gameMode.spectator && outcome !== "draw")
        sfx.play(outcome);
    });
  }

  /**
   * Skip the finale still playing and show the end screen now (a duel's
   * "Resign and leave": the player asked to go). The result banner and its
   * music come first, as at the flash.
   */
  skip(): void {
    if (!this.finale || !this.d.world.winner || this.aborted) return;
    this.finale.update(Math.max(FINALE.doneAt, LOVE_FINALE.doneAt));
  }

  /**
   * End a duel with no result (SOUND-DUEL.md "Hash trail and the end of the
   * match", "Leaving"): the two worlds drifted apart, the friend left, or this
   * phone left ("Leave (no result)"). No finale and no career; selection and
   * placement go, and the end screen says why, with "Copy debug info" when
   * `info` is given (a desync). A finale or report already up gives way: an
   * end check that fails after the result was shown is no contest after all.
   * The score settles on its quiet coda as at a finale's flash, with no sting
   * and no SFX jingle (nothing was won or lost): without it the battle score
   * plays on under the end screen at the intensity the match stopped at, its
   * mood frozen with the sim clock.
   */
  abort(reason: AbortReason, info?: string): void {
    if (this.aborted) return;
    this.aborted = reason;
    this.ended = true;
    this.finale = null;
    // (a finale past its flash has resolved the score already: this keeps that)
    music.finale("draw", { love: false });
    this.releasePlayer();
    this.d.ctrl.locked = true;
    this.d.powerUi()?.cancel();
    const hud = this.d.hud();
    const opts: EndOpts = { head: ABORT_HEAD[reason] };
    if (info !== undefined)
      opts.actions = [
        {
          id: "copy-debug",
          label: "Copy debug info",
          cls: "alt",
          on: () => copyDebugInfo(hud, info),
        },
      ];
    hud.showEnd(null, opts);
  }

  /** Whatever the player was doing with the camera, selection and placement lets go. */
  private releasePlayer(): void {
    const { camera, ctrl, overlay } = this.d;
    camera.stopGlide();
    this.d.input().reset(); // a drag or pinch in progress lets go of the camera
    overlay.boxRect = null;
    ctrl.clearSelection();
    ctrl.placing = null;
  }

  private playFinale(
    ops: OpsPresenter | null,
    survival: SurvivalPresenter | null,
    stinger: () => void,
  ): void {
    const { world, rig, camera } = this.d;
    const winner = world.winner!;
    // an op that ended on its objective has no HQ wreck: look where it was decided, skip the blasts
    const opEnd = world.ops?.result;
    const love = winner === "draw" ? (world.love ?? null) : null;
    if (love) this.d.entities.love(love.ids, love.x, love.y);
    const at: DecidedAt = (love
      ? { x: love.x, y: love.y, size: 2, cause: "love" }
      : null) ??
      (opEnd?.byGoal
        ? { x: opEnd.x, y: opEnd.y, size: 3, cause: "hq" }
        : null) ??
      this.decidedAt ?? {
        x: world.width / 2,
        y: world.height / 2,
        size: 3,
        cause: "hq",
      };
    this.releasePlayer();
    // (Robot Love pushes in close: it's their eyes and the hearts you want to see)
    const zoom = love
      ? Math.min(MAX_ZOOM, Math.max(rig.zoom * 1.5, 72))
      : finaleZoom(rig.zoom, DEFAULT_ZOOM);
    const free = freeAreaOffset();
    this.finale = new Finale({
      view: this.d.view,
      fx: this.d.fx,
      x: at.x,
      y: at.y,
      size: at.size,
      // (an op won on its goal, Robot Love or a resign: nothing blew up)
      blasts: !opEnd?.byGoal && !love && at.cause !== "resign",
      love: !!love,
      screenX: rig.width / 2 + free.x,
      screenY: rig.height / 2 + free.y,
      onFlash: () => {
        stinger();
        announce(
          ops && !love
            ? ops.endAnnouncement()
            : survival && !love
              ? {
                  key: "base-overrun",
                  text: "Base overrun",
                  sub: "The HQ has fallen",
                  tone: "bad",
                  priority: 0,
                  x: at.x,
                  y: at.y,
                }
              : finaleBanner({
                  cause: at.cause,
                  winner,
                  player: PLAYER,
                  spectator: gameMode.spectator,
                  x: at.x,
                  y: at.y,
                  ...(isMulti(world)
                    ? { lastOut: world.out?.at(-1)?.faction ?? null }
                    : {}),
                }),
        );
      },
      onDone: () => {
        this.finale = null;
        this.d.hud().showEnd(winner);
      },
    });
    camera.zoomBy(zoom / camera.zoomTarget);
  }
}

function copyDebugInfo(hud: Hud, info: string): void {
  const ok = () => hud.notify("Debug info copied", "good");
  const no = () =>
    hud.notify("Couldn't copy: this browser doesn't allow it", "bad");
  try {
    void navigator.clipboard.writeText(info).then(ok, no);
  } catch {
    no();
  }
}
