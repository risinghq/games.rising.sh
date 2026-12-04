import * as THREE from "three";
import { DIFFICULTY, createAiState, tickAi, type AiState } from "../sim/ai/commander";
import { BUILDINGS, TICK_RATE, UNITS } from "../sim/balance";
import { canPlaceBuilding, nearestReachableResource } from "../sim/economy";
import { isExplored, isVisible, tickFog } from "../sim/fog";
import { unitSeenBy } from "../sim/infantry";
import { createMapWorld, mapById } from "../sim/maps";
import { OPENERS, OPENER_IDS, allowedOpener, applyOpener, openerBlocked, pickAiOpener, type OpenerId } from "../sim/openers";
import { step } from "../sim/sim";
import type { Building, Command, Faction, FxEvent, PerSide, Unit, World } from "../sim/types";
import { buildingCenter, hqOf } from "../sim/world";
import { sfx } from "./audio";
import { Controller, ENEMY, PLAYER } from "./controller";
import { applyOpenersCanonical, composeTick } from "./local-side";
import { restoreWorld } from "./restore";
import { MatchCamera, DEFAULT_ZOOM, MAX_ZOOM } from "./match-camera";
import { MatchInput } from "./input";
import { pickAt, type PickScene } from "./pick";
import { announce } from "./announce";
import { gameMode, matchOptions, unchartedMatch } from "./mode";
import { music } from "./music";
import { BattleMood } from "./score";
import { voices, type VoiceHooks } from "./voices";
import { Announcer } from "./announcer";
import { Awareness } from "./awareness-view";
import { baseGoliath, calldownThreatens, planTicks } from "./awareness";
import { HINTS } from "./hints";
import { SurvivalPresenter, finishRun } from "./survival";
import { chronicleOf, type Chronicle, type ChronicleSnapshot } from "./chronicle";
import { FINALE, Finale, LOVE_FINALE, finaleBanner, finaleOutcome, finaleZoom, freeAreaOffset, type FinaleCause } from "./finale";
import { HeroPresenter } from "./hero-fx";
import { aiSeed, aiStrategy, announceRules, opEnemyAi, settleCareer } from "./meta";
import { OpsPresenter } from "./ops";
import { MatchRecorder } from "./recorder";
import type { BattleRecord } from "../arena/record";
import { EntityRenderer } from "./render/entities";
import { Fx } from "./render/fx";
import { CombatJuice } from "./render/juice-view";
import { WreckRenderer } from "./render/wrecks";
import { PowerRenderer } from "./render/powers";
import { ObjectiveRenderer } from "./render/objectives";
import { createHud, type DuelHud, type EndOpts, type Hud } from "../ui/hud";
import { MatchOverlay } from "./overlay";
import { PlacementView } from "./placement-view";
import { CommandUi } from "../ui/command";
import { showOpenerPicker } from "../ui/openers";
import { createPowerPanel, type PowerPanel } from "../ui/powers";
import { createObjectivePill, type ObjectivePill } from "../ui/objectives";
import { fitZoom, homeBox, hudInsets, startBox } from "./framing";
import { Stage } from "./three/stage";
import { Terrain3D, type TerrainArt } from "./three/terrain";
import { Particles } from "./three/particles";
import { GroundGfx } from "./three/ground-gfx";
import { Tweens } from "./three/tween";
import { AIR_H, type P3, type View } from "./three/view";
import { isMulti, sidesOf } from "../sim/sides";
import { SIDE_NAME } from "./side-style";

/** "Rush", "Rush and Boom", "Rush, Boom and Skyforce". */
const listNames = (xs: readonly string[]): string => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

const TICK_MS = 1000 / TICK_RATE;
/** A watched match keeps its chronicle every this many ticks, as the replay viewer keeps the world (game/replay.ts KEYFRAME_TICKS). */
const CHRONICLE_EVERY = 30 * TICK_RATE;
/** The look-at point may wander this far past the map edge (tiles). */
const EDGE_PAD = 2;

/**
 * A match played from outside instead of by the AI commanders: the battle
 * viewer (src/game/replay.ts, AGENT-BATTLES.md "Watching") feeds a recorded
 * battle through this, and spectator rules apply. A sound duel's feed
 * (src/versus/feed.ts, SOUND-DUEL.md "MatchFeed and GameScene") is an
 * interactive one: it sets `local`, and this phone plays that side, its
 * orders and the friend's arriving through commands(). Every scene branch for
 * it tests `feed?.local !== undefined`, so watched matches run as before.
 */
export interface MatchFeed {
  /** The world, set up as the fed match was. */
  readonly world: World;
  /** Who plays each side, for the spectator HUD. */
  readonly labels: PerSide<string>;
  /** This tick's commands, or null to hold here (a live battle not played this far yet). */
  commands(tick: number): Command[] | null;
  /** The scene is up: its controls, for the feed's own panel. */
  attach(scene: GameScene): void;
  /** After every step; `seeking` while skipping ahead with rendering off. */
  afterTick(w: World, seeking: boolean): void;
  /** Every frame. */
  frame(deltaMs: number): void;
  /** The latest saved copy of the world at or before `tick`, to rewind to (null: none). */
  keyframe(tick: number): World | null;
  /** This phone commands this side: an interactive feed (a duel), not a watched match. */
  readonly local?: Faction;
  /** Game speed this frame (a duel's slack trim around 1×). */
  speed?(): number;
  /** Who the opponent is, for labels ("your friend"). */
  readonly opponent?: string;
  /** A duel's pause menu and report buttons (ui/hud.ts DuelHud). */
  readonly duel?: DuelHud;
  /** Other people play on through this page's pause menu (a four-player online battle): it opens, the clock runs. */
  readonly live?: boolean;
  /** What the knock-out toast says instead of the usual (a four-player battle's host: keep the page open). */
  readonly outNote?: string;
  /** The match as a battle record, for the end screen's Copy replay JSON (a duel's, or the replay's own). */
  battleRecord?(): BattleRecord;
}

/** Why a duel ended with no result (GameScene.abort): the worlds drifted apart, the friend left, or this phone left. */
export type DuelAbortReason = "desync" | "left" | "lost";
/** Why an online battle ended with no result: a duel's reasons, or a four-player battle's host left or the pages drifted apart. */
export type AbortReason = DuelAbortReason | "host" | "split";

/** The end screen's head for each abort (SOUND-DUEL.md "Hash trail", "Leaving"). */
const ABORT_HEAD: Record<AbortReason, { title: string; cls: "lose"; sub: string }> = {
  desync: { title: "OUT OF SYNC", cls: "lose", sub: "No contest: the two phones' games drifted apart" },
  left: { title: "FRIEND LEFT", cls: "lose", sub: "No result" },
  lost: { title: "SIGNAL LOST", cls: "lose", sub: "You left · No result" },
  // a four-player online battle (src/ffa): the host's page went, or the pages' worlds drifted apart
  host: { title: "HOST LEFT", cls: "lose", sub: "The battle ended with the host's page · No result" },
  split: { title: "OUT OF SYNC", cls: "lose", sub: "No contest: the players' games drifted apart" }
};

/**
 * The battle: the deterministic sim at a fixed 10 Hz, interpolated into a
 * three.js scene every animation frame, with touch/mouse/keyboard input,
 * the RTS camera, and every presenter (effects, audio, HUD, radio) fed
 * from the sim's events.
 */
export class GameScene {
  world!: World;
  ctrl!: Controller;
  /** The enemy commander, playing ENEMY (null in Last Stand and survival ops: the waves have none). */
  private ai: AiState | null = null;
  private blueAi: AiState | null = null;
  /**
   * Every side a commander plays, keyed by side: a duel's ENEMY (and blue's
   * when spectating); on a four-player map every side but the player's (all
   * four, spectating). Each tick's orders are stepped in canonical side order.
   */
  private ais = new Map<Faction, AiState>();
  /** A free-for-all: the player's side was knocked out and the match goes on (watching now). */
  private knockedOut = false;
  /** Whose fog of war the view shows when it's on (the player's; the battle viewer switches it). */
  private fogSide: Faction = PLAYER;
  /** Last Stand banners and spawn marker (null in skirmish). */
  private survival: SurvivalPresenter | null = null;
  /** Veteran promotions/deaths, the match record, and the HQ-kill cinematic. */
  private heroes!: HeroPresenter;
  private chronicle!: Chronicle;
  /**
   * A watched match's chronicle as it stood at every CHRONICLE_EVERY ticks
   * (the replay viewer's keyframe ticks, game/replay.ts KEYFRAME_TICKS): a
   * seek back puts it back with the world, or the report counts what was
   * played twice.
   */
  private readonly chronicleAt = new Map<number, ChronicleSnapshot>();
  private finale: Finale | null = null;
  /** Where the match was decided (the deciding HQ or last Goliath's death), sized for what died. */
  private finaleAt: { x: number; y: number; size: number; cause: FinaleCause } | null = null;
  /** Ops: briefing banner, countdowns and star notices (null outside ops). */
  private ops: OpsPresenter | null = null;
  /** A match set up here (not fed): its battle record as it is played (Copy replay JSON). */
  private recorder: MatchRecorder | null = null;
  private acc = 0;
  private prev = new Map<number, { x: number; y: number }>();
  readonly stage: Stage;
  readonly view: View;
  private terrain: Terrain3D;
  /** Building placement: ghost, suggested spot, touch move/drag/confirm. */
  private place!: PlacementView;
  /** Squad chips, counter/idle advisor badges. */
  private command!: CommandUi;
  private entities!: EntityRenderer;
  private fx!: Fx;
  private juice!: CombatJuice;
  /** Battle intensity for the adaptive score. */
  private mood!: BattleMood;
  /** The radio announcer (and the kill-streak callouts it owns). */
  private radio!: Announcer;
  private voiceHooks!: VoiceHooks;
  /** Game speed, inbound warnings, edge arrows, jump button, battle meter. */
  private aware!: Awareness;
  private wrecks!: WreckRenderer;
  /** Commander calldowns: reticles/effects, and the HUD buttons + targeting. */
  private powerFx!: PowerRenderer;
  private powerUi?: PowerPanel;
  /** Map objectives: Uplinks and supply crates (world view + the top-bar pill). */
  private objFx!: ObjectiveRenderer;
  private objPill: ObjectivePill | null = null;
  private overlay!: MatchOverlay;
  private hud!: Hud;
  private ended = false;
  /** A duel's no-result end (abort): no finale, no report of a winner. */
  private aborted: AbortReason | null = null;
  /** An interactive feed (a sound duel): this phone plays feed.local against a friend, not an AI. */
  private readonly interactive: boolean;
  /** The clock waits for the player's opener pick. */
  private holdStart = false;
  private simSeconds = 0;
  private lastAlert = -1e9;
  private camera!: MatchCamera;
  private input!: MatchInput;
  private teardown: (() => void)[] = [];
  private raf = 0;
  private lastFrame = 0;
  /** Cached visible-ground box for earshot (refreshed each frame). */
  private viewBox = { x0: 0, y0: 0, x1: 1, y1: 1 };

  constructor(parent: HTMLElement, readonly dpr: number, art: TerrainArt | null, private feed: MatchFeed | null = null) {
    document.getElementById("loading")?.remove();
    const opts = feed ? null : matchOptions();
    this.world = feed ? feed.world : createMapWorld(gameMode.mapId, opts!);
    this.ctrl = new Controller(this.world);
    const interactive = (this.interactive = feed?.local !== undefined);
    // (a duel's orders land D ticks after the tap: the build bar counts them meanwhile)
    if (interactive) this.ctrl.trackInFlight();
    // Uncharted: a generated map played blind, decided once here (a fed match or replay never is)
    const uncharted = !feed && unchartedMatch();

    // ---- the 3D view
    this.stage = new Stage(parent, dpr);
    this.stage.setBiome(this.world.biome);
    this.terrain = new Terrain3D(this.world, PLAYER, art, { uncharted });
    this.stage.scene.add(this.terrain.group);
    const particles = new Particles();
    this.stage.scene.add(particles.group);
    const heightAt = (x: number, y: number) => this.terrain.surfaceAt(x, y);
    const rig = this.stage.rig;
    const ground = new GroundGfx(rig, heightAt, { fog: true });
    const over = new GroundGfx(rig, heightAt, { order: 9 });
    const top = new GroundGfx(rig, heightAt, { onTop: true });
    this.stage.scene.add(ground.mesh, over.mesh, top.mesh);
    this.view = {
      stage: this.stage, scene: this.stage.scene, rig, tweens: new Tweens(), particles,
      terrain: this.terrain, screen: this.stage.screen, ground, over, top, dpr
    };

    if (this.world.survival)
      this.survival = new SurvivalPresenter(this.world, {
        mapId: gameMode.mapId,
        difficulty: this.world.survival.difficulty,
        spectator: gameMode.spectator || !!this.world.ops, // (no Last Stand records in an op)
        ping: (x, y) => this.hud?.ping(x, y),
        gfx: over
      });
    // spectating pits two Normal commanders against each other
    // mutators / the Daily Op decide which personalities can play (meta.ts)
    const aiDiff = gameMode.spectator ? "normal" : gameMode.difficulty;
    const multi = isMulti(this.world);
    if (multi) {
      // a four-player map: a commander for every side the player doesn't play (all four, watching)
      if (!feed)
        sidesOf(this.world).forEach((f, i) => {
          if (f !== PLAYER || gameMode.spectator) this.ais.set(f, createAiState(aiStrategy(aiDiff), aiDiff, aiSeed(1 + i)));
        });
    } else {
      this.ai = this.world.survival || feed ? null : opEnemyAi() ?? createAiState(aiStrategy(aiDiff), aiDiff, aiSeed(1));
      if (this.ai) this.ais.set(ENEMY, this.ai);
    }
    if (gameMode.spectator) {
      if (!multi) {
        this.blueAi = feed ? null : createAiState(aiStrategy("normal"), "normal", aiSeed(2));
        if (this.blueAi) this.ais.set("blue", this.blueAi);
      }
      this.ctrl.spectator = true;
      this.ctrl.showFog = false; // watch the whole battle by default
    }
    if (opts) {
      const commander = (s: AiState) => `ai:${s.strategy.name}:${s.difficulty}`;
      if (multi)
        this.recorder = new MatchRecorder(
          this.world.mapId,
          opts,
          Object.fromEntries(sidesOf(this.world).map((f) => [f, { player: this.ais.has(f) ? commander(this.ais.get(f)!) : "player" }]))
        );
      else {
        const enemy = this.ai ? commander(this.ai) : this.world.survival ? `waves:${this.world.survival.difficulty}` : opts.op ? `op:${opts.op}` : "none";
        this.recorder = new MatchRecorder(this.world.mapId, opts, {
          [PLAYER]: { player: this.blueAi ? commander(this.blueAi) : "player" },
          [ENEMY]: { player: enemy }
        });
      }
    }
    // quick-start openers: spectated AIs take theirs at once; the player picks first
    // (skirmish and the Daily Op only: Last Stand and Ops set up their own starts)
    const openers: Partial<Record<Faction, OpenerId>> = {};
    if (this.world.survival || this.world.ops || feed) {
      /* no opener cards (a fed match was dealt its own) */
    } else if (multi && gameMode.spectator) {
      // four commanders: each picks its own, in canonical side order (they take ids from the shared counter)
      for (const [f, ai] of this.ais) {
        const o = allowedOpener(this.world, f, pickAiOpener(ai.strategy.name, this.world.seed, f));
        if (o) openers[f] = o;
      }
      applyOpenersCanonical(this.world, openers);
      this.recorder?.setOpeners(openers);
    } else if (this.blueAi && this.ai) {
      // (match rules may ban a pick, e.g. no Fab Plants under Air War: take an allowed one)
      openers.blue = allowedOpener(this.world, "blue", pickAiOpener(this.blueAi.strategy.name, this.world.seed, "blue")) ?? undefined;
      openers.red = allowedOpener(this.world, "red", pickAiOpener(this.ai.strategy.name, this.world.seed, "red")) ?? undefined;
      if (openers.blue) applyOpener(this.world, "blue", openers.blue);
      if (openers.red) applyOpener(this.world, "red", openers.red);
      this.recorder?.setOpeners(openers);
    } else this.holdStart = OPENER_IDS.some((id) => !openerBlocked(this.world, PLAYER, id));
    tickFog(this.world); // the base shows through the opener cards

    rig.bounds = { x0: -EDGE_PAD, y0: -EDGE_PAD, x1: this.world.width + EDGE_PAD, y1: this.world.height + EDGE_PAD };
    const v = this.view;
    this.fx = new Fx(v, this.world.biome, (x, y) => this.earshot(x, y));
    this.entities = new EntityRenderer(
      v,
      this.world,
      this.fx,
      (x, y) => this.tileVisible(x, y),
      (b) => this.buildingShown(b),
      (f) => f === this.fogSide || !this.ctrl.showFog,
      // (a Sniper Team hidden in the woods isn't drawn, though its tile is in sight)
      (u) => this.unitVisible(u)
    );
    this.juice = new CombatJuice(v, {
      world: this.world, entities: this.entities, player: PLAYER, spectator: gameMode.spectator,
      sees: (x, y) => this.seesPoint(x, y),
      earshot: (x, y) => this.earshot(x, y)
    });
    this.mood = new BattleMood({
      player: PLAYER, spectator: gameMode.spectator,
      earshot: (x, y) => this.earshot(x, y),
      sees: (x, y) => this.seesPoint(x, y),
      factionOf: (id) => (this.world.units.get(id) ?? this.world.buildings.get(id))?.faction ?? null,
      // (the siren's rule: a strike that would catch our units or buildings)
      threatened: (x, y, r) => calldownThreatens(this.world, PLAYER, x, y, r),
      // (an anchored Goliath, or the last of the base once the HQ is gone, is the base)
      baseUnit: (id) => {
        const u = this.world.units.get(id);
        return !!u && baseGoliath(this.world, u);
      }
    });
    music.play("battle", this.world.biome);
    const inView = (x: number, y: number) => rig.onScreen(x, y);
    this.radio = new Announcer({
      world: this.world, player: PLAYER, spectator: gameMode.spectator, onScreen: inView,
      caption: (l) => this.hud.radio(l.text, l.tone, l.x, l.y)
    });
    this.voiceHooks = {
      world: this.world, player: PLAYER, spectator: gameMode.spectator,
      inView: (x, y) => this.seesPoint(x, y) && inView(x, y)
    };
    this.wrecks = new WreckRenderer(v, this.world, this.fx, {
      visibleAt: (x, y) => this.tileVisible(x, y),
      pose: (id) => this.entities.pose(id),
      player: PLAYER,
      spectator: gameMode.spectator,
      hint: (msg, x, y, shown) =>
        this.hud.offerHint({ id: "salvage", msg, priority: HINTS.priority.salvage, x, y, onShow: shown })
    });
    this.powerFx = new PowerRenderer(v, this.world, this.fx, {
      player: PLAYER,
      spectator: gameMode.spectator,
      visibleAt: (x, y) => this.tileVisible(x, y),
      earshot: (x, y) => this.earshot(x, y),
      pos: (id) => this.entities.pos(id),
      isShown: (id) => this.entities.isShown(id),
      // (when the game just dropped to 1× for this strike, that note already says it)
      alert: (msg, x, y) => {
        // (its shells landing are the same event: no "Units under attack!" line right after it)
        this.lastAlert = this.simSeconds;
        if (!this.aware.slowedFor("calldown")) this.hud.alert(msg, x, y);
      },
      ping: (x, y) => this.hud.ping(x, y)
    });
    this.objFx = new ObjectiveRenderer(v, this.world, this.fx, {
      player: PLAYER,
      spectator: gameMode.spectator,
      visibleAt: (x, y) => this.tileVisible(x, y),
      ...(uncharted ? { charted: (x: number, y: number) => isExplored(this.world, PLAYER, Math.floor(x), Math.floor(y)) } : {}),
      seesUnit: (u) => this.unitVisible(u),
      earshot: (x, y) => this.earshot(x, y),
      alert: (msg, x, y) => this.hud.alert(msg, x, y),
      notify: (msg, tone) => this.hud.notify(msg, tone),
      ping: (x, y) => this.hud.ping(x, y),
      hint: (msg, x, y) => this.hud.hint(msg, undefined, x, y),
      dropReady: () => !gameMode.spectator && this.ctrl.loadedSelected().length > 0
    });
    this.place = new PlacementView({
      view: v, world: this.world, ctrl: this.ctrl,
      viewCentre: () => this.aware.viewCentre(),
      inView: (x, y) => this.aware.inPlay(x, y, 40),
      glideTo: (x, y) => this.aware.glideTo(x, y),
      hint: (id, msg) => this.command.hint(id, msg),
      handoff: (p) => this.input.handoff(p)
    });
    this.overlay = new MatchOverlay({
      world: this.world, ctrl: this.ctrl, stage: this.stage, view: v, entities: this.entities,
      juice: this.juice, place: this.place, survival: this.survival, dpr: this.dpr
    });
    this.chronicle = chronicleOf(this.world);
    this.keepChronicle();
    this.heroes = new HeroPresenter(v, this.world, {
      player: PLAYER,
      spectator: gameMode.spectator,
      seesPoint: (x, y) => this.seesPoint(x, y),
      seesUnit: (u) => this.unitVisible(u),
      unitPos: (id) => this.entities.pos(id),
      notify: (msg, tone, x, y) => this.hud?.notice(msg, tone, x, y)
    });

    // (the HQ, or under Nomads the anchored Goliath: framing.ts homeBox)
    const focus = gameMode.spectator ? null : homeBox(this.world, PLAYER);
    const c = gameMode.op?.focus ?? (focus ? { x: (focus.x0 + focus.x1) / 2, y: (focus.y0 + focus.y1) / 2 } : { x: this.world.width / 2, y: this.world.height / 2 });
    this.camera = new MatchCamera(rig, this.world, {
      cinematic: () => !!this.finale,
      viewCentre: () => this.aware.viewCentre(),
      playCentre: () => this.aware.playCentre(),
      notify: (text) => this.hud.notify(text)
    });
    this.camera.setZoom(DEFAULT_ZOOM);
    rig.centerOn(c.x, c.y);

    // the starting harvester gets to work immediately (a duel's openers set every harvester mining already)
    for (const u of this.world.units.values())
      if (u.faction === PLAYER && u.kind === "harvester" && !gameMode.spectator && !interactive) {
        const f = nearestReachableResource(this.world, u.x, u.y, u.faction);
        if (f) this.ctrl.enqueue({ type: "harvest", faction: PLAYER, unitIds: [u.id], x: f.x + 0.5, y: f.y + 0.5 });
      }
    this.hud = createHud({
      world: this.world,
      ctrl: this.ctrl,
      viewQuad: () => rig.viewQuad(),
      // (the HQ-kill cinematic owns the camera: minimap, toasts, banners and zoom buttons wait)
      centerCamera: (wx, wy) => {
        if (!this.finale) this.camera.centerOn(wx, wy);
      },
      zoomBy: (f) => {
        if (!this.finale) this.camera.zoomBy(f);
      },
      matchSeconds: () => this.simSeconds,
      wrecks: () => this.wrecks.dots(),
      targetChip: () => this.powerUi?.chip() ?? null,
      calldowns: () => this.powerFx.rings(),
      minimapOverlay: (ctx, k) => this.objFx.minimap(ctx, k),
      strategies: interactive
        ? null
        : feed
        ? feed.labels
        : multi && gameMode.spectator
        ? (Object.fromEntries(
            [...this.ais].map(([f, ai]) => [f, `${ai.strategy.label}${openers[f] ? ` · ${OPENERS[openers[f]!].name}` : ""}`])
          ) as PerSide<string>)
        : this.blueAi
        ? {
            blue: `${this.blueAi.strategy.label}${openers.blue ? ` · ${OPENERS[openers.blue].name}` : ""}`,
            red: !this.ai ? "the waves" : `${this.ai.strategy.label}${openers.red ? ` · ${OPENERS[openers.red].name}` : ""}`
          }
        : null,
      // (a free-for-all's rivals: their personalities, "Rush, Boom and Skyforce")
      enemy: {
        strategy: multi ? listNames([...this.ais.values()].map((a) => a.strategy.label)) : this.ai?.strategy.label ?? "Last Stand",
        difficulty: gameMode.difficulty
      },
      cardNote: (k) => this.command?.cardNote(k) ?? null,
      busy: () => this.holdStart || !!this.finale,
      battleRecord: () => this.battleRecord(),
      uncharted,
      ...(interactive && feed?.duel ? { duel: feed.duel } : {})
    });

    this.aware = new Awareness({
      rig, canvas: this.stage.canvas, world: this.world, player: PLAYER, spectator: gameMode.spectator,
      hud: this.hud, radio: this.radio,
      sees: (x, y) => this.seesPoint(x, y),
      seesUnit: (u) => this.unitVisible(u),
      cinematic: () => !!this.finale,
      pulse: (x, y, col) => this.fx.pulse(x, y, col, 1.4),
      // (a duel: both phones at 1×, the feed's slack trim aside)
      fixedSpeed: interactive,
      took: () => this.camera.take()
    });
    // AI vs AI: the cinematic camera follows the action
    if (gameMode.spectator) this.camera.enableDirector(document.getElementById("hud")!);
    this.command = new CommandUi({
      root: document.getElementById("hud")!, world: this.world, ctrl: this.ctrl, spectator: gameMode.spectator,
      glideTo: (x, y) => this.aware.glideTo(x, y),
      tip: (msg, ms) => this.hud.hint(msg, ms),
      offerHint: (h) => this.hud.offerHint(h)
    });
    this.objPill = createObjectivePill(this.world, PLAYER, gameMode.spectator);
    const powerUi = createPowerPanel({
      world: this.world,
      ctrl: this.ctrl,
      notify: (msg, tone) => this.hud.notify(msg, tone),
      // (long-press details run longer than a 2-line ticker toast)
      info: (msg) => this.hud.hint(msg, 6500),
      offerHint: (h) => this.hud.offerHint(h),
      viewCentre: () => rig.ground(rig.width / 2, rig.height / 2)
    });
    this.powerUi = powerUi;
    this.input = new MatchInput({
      canvas: this.stage.canvas, rig, world: this.world, entities: this.entities, ctrl: this.ctrl,
      place: this.place, overlay: this.overlay, camera: this.camera, power: powerUi, hud: this.hud,
      aware: this.aware, command: this.command, interactive,
      pick: (sx, sy) => pickAt(this.pickScene, sx, sy),
      cinematic: () => !!this.finale,
      waitingForOpener: () => this.holdStart
    });
    this.teardown.push(() => {
      this.input.destroy();
      this.camera.destroy();
      this.objPill?.destroy();
      this.objFx.destroy();
      this.command.destroy();
      this.place.destroy();
      this.aware.destroy();
      powerUi.destroy();
      this.powerFx.destroy();
      this.hud.destroy();
      this.radio.destroy();
    });
    // Daily Op / mutators banner (with opener cards up it waits for the pick: the cards would hide it)
    if (!this.holdStart) window.setTimeout(() => announceRules(this.world), 1200);
    if (this.world.ops) this.ops = new OpsPresenter(this.world, { notify: (m, t, x, y) => this.hud.notice(m, t, x, y) });
    if (focus && !gameMode.op) this.frameStart(); // an op opens on its own focus point
    if (this.holdStart) {
      const rivals = multi ? `${this.ais.size} AIs` : this.ai ? `${this.ai.strategy.label} AI` : "the waves";
      const picker = showOpenerPicker({
        context: `${uncharted ? "Uncharted" : mapById(gameMode.mapId).name} · vs ${rivals} (${DIFFICULTY[gameMode.difficulty].label})`,
        onPick: (id) => this.startWithOpener(id),
        blocked: (id) => openerBlocked(this.world, PLAYER, id),
        // islands are taken by troops and defended from the air: the Airpad matters most there
        // (not on an Uncharted map: that would tell what it is)
        recommended: (id) => (!uncharted && mapById(gameMode.mapId).islands && id === "airwing" ? "Good here: an Airpad for more Condors" : null)
      });
      this.teardown.push(() => picker.destroy());
    }

    // debug/testing handle (harmless in production)
    (window as unknown as Record<string, unknown>).__bd = {
      world: this.world,
      ctrl: this.ctrl,
      /** The side this page commands (red under `?side=red`, or a sound duel's red phone). */
      get player() {
        return PLAYER;
      },
      cam: rig,
      scene: this,
      three: { stage: this.stage, terrain: this.terrain, THREE },
      announce,
      music,
      radio: this.radio,
      voices,
      aware: this.aware,
      place: this.place,
      command: this.command,
      /** Tile point → CSS px on screen (for tests and tools). */
      toScreen: (x: number, y: number, h = 0) => rig.project(x, y, h),
      /** Where an entity is drawn on screen (its body), for tests and tools. */
      screenOf: (id: number) => {
        const p = this.entities.pos(id);
        return p ? rig.project(p.x, p.y, (p.h + p.top) / 2) : null;
      },
      canPlace: (tx: number, ty: number) =>
        canPlaceBuilding(this.world, PLAYER, this.ctrl.placing ?? "fab-plant", tx, ty)
    };

    feed?.attach(this);
    this.stage.precompile();
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------- fed matches (viewer) --

  /** Show the whole battlefield (null), or the fog of war as `side` saw it. */
  setFog(side: Faction | null): void {
    this.ctrl.showFog = side !== null;
    if (side) {
      this.fogSide = side;
      this.terrain.setFogSide(side);
    }
  }

  /** Whose eyes the view is looking through (null: the fog is off). */
  fogShown(): Faction | null {
    return this.ctrl.showFog ? this.fogSide : null;
  }

  /** The match as a battle record (Copy replay JSON): one played here, a duel's, or the replay being watched (null: none). */
  battleRecord(): BattleRecord | null {
    return this.recorder?.record(this.world) ?? this.feed?.battleRecord?.() ?? null;
  }

  /** The tick the fed match has reached. */
  get tick(): number {
    return this.world.tick;
  }

  /**
   * Jump a fed match to `tick`: back to the latest keyframe before it, then
   * forward with rendering (and sound) off, as fast as the sim goes.
   */
  seek(tick: number): void {
    const feed = this.feed;
    if (!feed || this.interactive) return; // (a duel can't be rewound or skipped)
    const target = Math.max(0, Math.floor(tick));
    if (target < this.world.tick) {
      // the latest keyframe before it whose chronicle was kept too (always the start's at least)
      let kf = feed.keyframe(target);
      while (kf && !this.chronicleAt.has(kf.tick)) kf = kf.tick > 0 ? feed.keyframe(kf.tick - 1) : null;
      if (!kf) return;
      restoreWorld(this.world, kf);
      this.chronicle.restore(this.chronicleAt.get(kf.tick)!);
      this.finale = null;
      this.finaleAt = null;
      this.ended = false;
    }
    while (this.world.tick < target && !this.world.winner) {
      const cmds = feed.commands(this.world.tick);
      if (!cmds) break;
      step(this.world, cmds);
      // (a seek to the end steps the deciding tick itself: the finale still names what decided it)
      for (const ev of this.world.fx) {
        this.chronicle.onFx(ev);
        this.noteDecider(ev);
      }
      this.chronicle.tick();
      this.keepChronicle();
      feed.afterTick(this.world, true);
    }
    this.world.fx = [];
    this.simSeconds = this.world.tick / TICK_RATE;
    this.snapshotPrev();
    // (the Uplinks and crates are new objects after a rewind, and a seek's steps ran with their events unseen)
    this.objFx.resync();
  }

  /** A watched match: the chronicle at a keyframe tick, for a seek back (once per tick: a seek forward plays it again). */
  private keepChronicle(): void {
    const feed = this.feed;
    if (!feed || this.interactive || this.world.tick % CHRONICLE_EVERY !== 0 || this.chronicleAt.has(this.world.tick)) return;
    this.chronicleAt.set(this.world.tick, this.chronicle.snapshot());
  }

  /** A commander's radio line: in the ticker, read out by the announcer. */
  commanderRadio(side: Faction, text: string): void {
    this.radio.push({ key: `commander-${side}`, text: `${SIDE_NAME[side]}: ${text}`, priority: 1, tone: "info", caption: true });
  }

  /** A line in the alert ticker. */
  alert(msg: string): void {
    this.hud.alert(msg, this.world.width / 2, this.world.height / 2);
  }

  /** The window changed size or orientation. */
  resize(): void {
    this.stage.resize();
    this.camera.refit();
  }

  /** Open on the player's HQ, home field and factory site, framed clear of the HUD. */
  private frameStart(): void {
    const box = startBox(this.world, PLAYER);
    if (!box) return;
    const rig = this.stage.rig;
    const ins = hudInsets();
    const vw = rig.width;
    const vh = rig.height;
    // (the tilted view shortens the box's north-south extent on screen)
    const flat = { ...box, y1: box.y0 + (box.y1 - box.y0) * 0.85 };
    const fit = Math.min(48, Math.max(26, fitZoom(flat, vw, vh, ins, 1)));
    this.camera.setZoom(fit);
    const sx = ins.left + (vw - ins.left - ins.right) / 2;
    const sy = ins.top + (vh - ins.top - ins.bottom) / 2;
    rig.placeAt((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, sx, sy);
  }

  /** The player picked an opener: every side gets theirs (in canonical order, blue's first, as in a duel) and the clock starts. */
  private startWithOpener(id: OpenerId): void {
    if (!this.holdStart) return;
    const picks: Partial<Record<Faction, OpenerId>> = { [PLAYER]: id };
    // (the rules alone decide what's allowed, so the AI's pick is the same before or after ours lands)
    for (const [f, ai] of this.ais) {
      const theirs = allowedOpener(this.world, f, pickAiOpener(ai.strategy.name, this.world.seed, f));
      if (theirs) picks[f] = theirs;
    }
    const mine = applyOpenersCanonical(this.world, picks)[PLAYER]!;
    this.recorder?.setOpeners(picks);
    this.holdStart = false;
    // roll-out flourish on everything that just arrived
    const b = mine.buildingId !== null ? this.world.buildings.get(mine.buildingId) : null;
    if (b) {
      const c = buildingCenter(b);
      this.fx.pulse(c.x, c.y, 0x7ef29b, BUILDINGS[b.kind].size);
    }
    for (const uid of mine.unitIds) {
      const u = this.world.units.get(uid);
      if (u) this.fx.pulse(u.x, u.y, 0x7ec1ff, 0.8);
    }
    sfx.play("build");
    const o = OPENERS[id];
    announce({ key: `opener-${id}`, text: `${o.name}!`, sub: o.rollout, tone: "good", priority: 1 });
    announceRules(this.world); // (queued behind the roll-out)
  }

  /** Volume for a sound at tile point (x, y): full on screen, fading off it. */
  private earshot(x: number, y: number): number {
    const v = this.viewBox;
    const dx = Math.max(v.x0 - x, 0, x - v.x1);
    const dy = Math.max(v.y0 - y, 0, y - v.y1);
    const d = Math.hypot(dx, dy);
    const zoomOut = Math.min(1.2, Math.max(0.5, this.stage.rig.zoom / DEFAULT_ZOOM));
    return Math.max(0, 1 - d / 8) * zoomOut;
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = now - this.lastFrame;
    this.lastFrame = now;
    // a backgrounded tab resumes without a burst of catch-up ticks
    if (raw < 1000) this.stage.adapt(raw);
    this.update(Math.min(250, raw > 0 ? raw : 16));
  };

  /** Advance one frame of `delta` real ms; `render` false skips drawing (fast-forwarding tools). */
  update(delta: number, render = true): void {
    this.input.tick(performance.now());
    this.camera.update(delta);

    // (a four-player online battle runs on under the pause menu: the others are still playing)
    const frozen = this.ctrl.paused && !this.feed?.live;
    if (!frozen && !this.ended && !this.holdStart) {
      // game speed (1–4×; a duel's slack trim), at most AWARE.maxTicksPerFrame ticks per frame
      const plan = planTicks(this.acc, delta, this.interactive ? this.feed?.speed?.() ?? 1 : this.aware.value);
      this.acc = plan.acc;
      for (let i = 0; i < plan.ticks; i++) {
        // decided mid-frame: the winning tick's events were handled once, don't replay them
        if (this.world.winner) break;
        const fed = this.feed ? this.feed.commands(this.world.tick) : null;
        if (this.feed && !fed) {
          // (a duel stalls on the friend's turn: hold the pose, and no burst of catch-up ticks after)
          if (this.interactive) this.acc = TICK_MS * 0.999;
          break; // (a live battle: the next round isn't played yet)
        }
        this.snapshotPrev();
        // our orders (a spectator's: blue's commander; a duel's: drained by its feed) and the enemy commander's, stepped blue's first
        // (a four-player map: every side's in canonical order, each from its commander or the player)
        const cmds = fed ?? (isMulti(this.world) ? this.multiTick() : this.duelTick());
        step(this.world, cmds);
        if (!fed) this.recorder?.stepped(this.world, cmds);
        this.simSeconds += 1 / TICK_RATE;
        this.afterTick();
        this.keepChronicle();
        this.feed?.afterTick(this.world, false);
      }
    }
    this.ctrl.prune();
    this.feed?.frame(delta);
    const alpha = frozen ? 1 : this.acc / TICK_MS;
    this.finale?.update(delta);
    const slow = this.finale?.timeScale ?? 1;
    const rig = this.stage.rig;
    rig.update(delta);
    this.viewBox = rig.viewRect();
    const v = this.view;
    v.ground.clear();
    v.over.clear();
    v.top.clear();
    const fxDt = frozen ? 0 : delta * slow;
    this.view.tweens.update(delta * slow);
    this.terrain.update(delta * slow, this.ctrl.showFog);
    this.entities.sync(alpha, this.prev, fxDt);
    this.wrecks.sync(fxDt);
    this.powerFx.sync(fxDt, alpha, this.powerUi?.preview() ?? null);
    this.objFx.sync(fxDt, alpha);
    this.fx.projectiles(this.world.projectiles, alpha, this.prev);
    this.fx.update(fxDt);
    v.particles.update(delta * slow);
    this.juice.update(fxDt);
    this.place.update(delta);
    this.overlay.drawWorldMarks();
    if (render) {
      v.ground.flush();
      v.over.flush();
      v.top.flush();
      this.stage.render();
      this.overlay.drawScreen();
    }
    this.hud.update(delta);
    if (this.ctrl.tip) {
      // a note on the order just given ("Condor full: unload it first")
      this.hud.notify(this.ctrl.tip);
      this.ctrl.tip = null;
    }
    this.command.update();
    this.aware.update(delta, frozen);
    voices.watchSelection(this.ctrl.selectedUnits, this.world);
    this.radio.update(delta, frozen);
    music.update({
      intensity: this.mood.update(delta / 1000, this.simSeconds),
      alarm: this.mood.alarm(this.simSeconds),
      paused: frozen
    });
    this.powerUi?.update();
    this.objPill?.update();

    if (this.world.winner && !this.ended) {
      this.ended = true;
      const won = this.world.winner === PLAYER;
      // Last Stand always ends in defeat; a new record still gets the fanfare
      const run = this.survival && !gameMode.spectator && !this.world.ops ? finishRun(this.world, this.world.mapId, this.survival.difficulty) : null;
      this.chronicle.finish();
      // XP, medals, stars (spectators: no-op; a duel keeps its own record, src/versus/records.ts)
      if (!this.interactive) settleCareer(this.world, PLAYER);
      this.playFinale(() => {
        // at the flash the score resolves into a fanfare / lament; the SFX jingle covers music-off
        // (Robot Love: a draw resolves on its own sweet sting; its chime has already rung for music-off)
        const draw = this.world.winner === "draw";
        const outcome = draw ? "draw" : finaleOutcome({ won, newRecord: !!run?.isNew, spectator: gameMode.spectator, survival: !!this.survival });
        // (a duel's draw is Robot Love's only when two Goliaths fell in love: both resigning has no love sting, SOUND-DUEL.md "Resign")
        const played = this.interactive ? music.finale(outcome, { love: !!this.world.love }) : music.finale(outcome);
        if (!played && !gameMode.spectator && outcome !== "draw") sfx.play(outcome);
      });
    }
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
    this.camera.stopGlide();
    this.input.reset();
    this.overlay.boxRect = null;
    this.ctrl.clearSelection();
    this.ctrl.placing = null;
    this.ctrl.locked = true;
    this.powerUi?.cancel();
    const opts: EndOpts = { head: ABORT_HEAD[reason] };
    if (info !== undefined)
      opts.actions = [
        {
          id: "copy-debug",
          label: "Copy debug info",
          cls: "alt",
          on: () => {
            const ok = () => this.hud.notify("Debug info copied", "good");
            const no = () => this.hud.notify("Couldn't copy: this browser doesn't allow it", "bad");
            try {
              void navigator.clipboard.writeText(info).then(ok, no);
            } catch {
              no();
            }
          }
        }
      ];
    this.hud.showEnd(null, opts);
  }

  /** How a duel ended with no result (null: it hasn't, or it was decided). */
  get abortReason(): AbortReason | null {
    return this.aborted;
  }

  /** The match is over here: decided (its finale may still be playing) or aborted. */
  get over(): boolean {
    return this.ended;
  }

  /** Fast-forward helper for tools: `n` frames of `ms` each, drawing only the last (none with `draw` false: tools/duel-smoke.mjs steps two pages that share a software renderer). */
  step(ms = 100, n = 1, draw = true): void {
    for (let i = 0; i < n; i++) this.update(ms, draw && i === n - 1);
  }

  /**
   * The kill that decided it (an HQ, or a side's last Goliath): slow
   * motion, a camera glide onto the wreck, rolling blasts, a white flash
   * with the result line, then the after-action report. Robot Love: the
   * camera glides onto the two Goliaths as they meet, hearts, and a draw.
   */
  private playFinale(stinger: () => void): void {
    const winner = this.world.winner!;
    // an op that ended on its objective has no HQ wreck: look where it was decided, skip the blasts
    const opEnd = this.world.ops?.result;
    const love = winner === "draw" ? this.world.love ?? null : null;
    if (love) this.entities.love(love.ids, love.x, love.y);
    const at = (love ? { x: love.x, y: love.y, size: 2, cause: "love" as const } : null) ??
      (opEnd?.byGoal ? { x: opEnd.x, y: opEnd.y, size: 3, cause: "hq" as const } : null) ??
      this.finaleAt ?? { x: this.world.width / 2, y: this.world.height / 2, size: 3, cause: "hq" as const };
    const spec = gameMode.spectator;
    this.camera.stopGlide();
    this.input.reset(); // a drag or pinch in progress lets go of the camera
    this.overlay.boxRect = null;
    this.ctrl.clearSelection();
    this.ctrl.placing = null;
    const rig = this.stage.rig;
    // (Robot Love pushes in close: it's their eyes and the hearts you want to see)
    const zoom = love ? Math.min(MAX_ZOOM, Math.max(rig.zoom * 1.5, 72)) : finaleZoom(rig.zoom, DEFAULT_ZOOM);
    const free = freeAreaOffset();
    this.finale = new Finale({
      view: this.view,
      fx: this.fx,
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
          this.ops && !love
            ? this.ops.endAnnouncement()
            : this.survival && !love
            ? { key: "base-overrun", text: "Base overrun", sub: "The HQ has fallen", tone: "bad", priority: 0, x: at.x, y: at.y }
            : finaleBanner({
                cause: at.cause, winner, player: PLAYER, spectator: spec, x: at.x, y: at.y,
                ...(isMulti(this.world) ? { lastOut: this.world.out?.at(-1)?.faction ?? null } : {})
              })
        );
      },
      onDone: () => {
        this.finale = null;
        this.hud.showEnd(winner);
      }
    });
    this.camera.zoomBy(zoom / this.camera.zoomTarget);
  }

  /**
   * Skip the finale still playing and show the end screen now (a duel's
   * "Resign and leave": the player asked to go). The result banner and its
   * music come first, as at the flash.
   */
  skipFinale(): void {
    const f = this.finale;
    const winner = this.world.winner;
    if (!f || !winner || this.aborted) return;
    f.update(Math.max(FINALE.doneAt, LOVE_FINALE.doneAt));
  }

  // ------------------------------------------------------------- sim glue --

  /** A duel's (or Last Stand's, or an op's) tick: the player's orders and the enemy commander's, blue's first. */
  private duelTick(): Command[] {
    const mine = this.blueAi ? tickAi(this.world, "blue", this.blueAi) : this.interactive ? [] : this.ctrl.drainCommands();
    const theirs = this.ai ? tickAi(this.world, ENEMY, this.ai) : []; // (Last Stand: the waves have no commander)
    return composeTick(PLAYER, mine, theirs);
  }

  /** A four-player map's tick: each side's orders, in canonical side order, from its commander or (ours) the player. */
  private multiTick(): Command[] {
    const cmds: Command[] = [];
    for (const f of sidesOf(this.world)) {
      const ai = this.ais.get(f);
      if (ai) cmds.push(...tickAi(this.world, f, ai));
      else if (f === PLAYER && !this.interactive) cmds.push(...this.ctrl.drainCommands());
    }
    return cmds;
  }

  /**
   * A free-for-all: our side was knocked out with the match still going.
   * No more orders: the fog lifts and the player watches the rest (the
   * report comes when the last side stands; the menu leaves any time).
   */
  private onKnockedOut(): void {
    if (this.knockedOut || this.world.winner) return;
    this.knockedOut = true;
    this.input.reset();
    this.overlay.boxRect = null;
    this.ctrl.clearSelection();
    this.ctrl.placing = null;
    this.powerUi?.cancel();
    this.ctrl.locked = true;
    this.setFog(null);
    this.hud.watchOnly();
    this.hud.notify(this.feed?.outNote ?? "You're out. The fog lifts: watch the rest, or leave from the menu", "bad");
  }

  private snapshotPrev(): void {
    this.prev.clear();
    for (const u of this.world.units.values()) this.prev.set(u.id, { x: u.x, y: u.y });
    for (const p of this.world.projectiles) this.prev.set(p.id, { x: p.x, y: p.y });
  }

  /** Is the entity (or point) something the local player may see? */
  private seesPoint(x: number, y: number): boolean {
    return !this.ctrl.showFog || this.tileVisible(x, y);
  }

  private afterTick(): void {
    // first: game-speed safety may drop to 1× and say why, so the alerts below can stay quiet
    this.aware.events(this.world.fx, this.simSeconds);
    this.camera.observe(this.world.fx, this.simSeconds);
    for (const ev of this.world.fx) {
      this.handleFx(ev);
      this.wrecks.onFx(ev);
      this.entities.onFx(ev);
      this.powerFx.onFx(ev);
      this.objFx.onFx(ev);
    }
    this.juice.events(this.world.fx);
    this.mood.events(this.world.fx, this.simSeconds);
    this.radio.events(this.world.fx, this.simSeconds);
    voices.events(this.world.fx, this.voiceHooks);
    this.command.events(this.world.fx, this.simSeconds);
    this.ops?.tick();
    this.chronicle.tick();
    this.heroes.flush();
    const fb = this.ctrl.lastFeedback;
    if (fb) {
      this.ctrl.lastFeedback = null;
      const tint =
        fb.kind === "attack" ? 0xff5a4a
        : fb.kind === "rally" || fb.kind === "drop" ? 0xffe066
        : fb.kind === "board" ? 0x7ec1ff
        : 0x7ef29b;
      this.fx.marker(fb.x, fb.y, tint);
      sfx.play("click", 0.6);
      voices.order(fb.kind, this.ctrl.selectedUnits, this.world);
    }
  }

  /** A point at height `lift` above the ground (or at flying height). */
  private at(x: number, y: number, air: boolean, lift = 0.25): P3 {
    const g = this.terrain.surfaceAt(x, y);
    return { x, y, h: air ? g * 0.3 + AIR_H : g + lift };
  }

  /**
   * The finale looks at the death that decided the match: the loser's HQ, or its last Goliath (in one
   * tick unit deaths come before building deaths, and an HQ that falls with them is what decides it).
   */
  private noteDecider(ev: FxEvent): void {
    const w0 = this.world;
    if (ev.type === "death" && w0.winner && w0.winner !== "draw" && ev.faction !== w0.winner) {
      if (ev.buildingKind === "hq") this.finaleAt = { x: ev.x, y: ev.y, size: BUILDINGS.hq.size, cause: "hq" };
      else if (ev.unitKind === "goliath" && this.finaleAt?.cause !== "hq") this.finaleAt = { x: ev.x, y: ev.y, size: 2, cause: "goliath" };
    }
  }

  private handleFx(ev: FxEvent): void {
    this.chronicle.onFx(ev);
    this.heroes.handleFx(ev);
    this.noteDecider(ev);
    if (this.survival?.handleFx(ev)) return;
    const w = this.world;
    switch (ev.type) {
      case "eliminated":
        if (ev.faction === PLAYER && !gameMode.spectator) this.onKnockedOut();
        break;
      case "resign": {
        // (a sound duel) the finale looks at the side that gave up: its HQ, else the middle of its home box
        if (this.finaleAt?.cause === "resign") break; // (both at once: the first one's)
        const hq = hqOf(w, ev.faction);
        const box = hq ? null : homeBox(w, ev.faction);
        const c = hq ? buildingCenter(hq) : box ? { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 } : { x: w.width / 2, y: w.height / 2 };
        this.finaleAt = { x: c.x, y: c.y, size: hq ? BUILDINGS.hq.size : 2, cause: "resign" };
        break;
      }
      case "shot": {
        const src = w.units.get(ev.sourceId) ?? w.buildings.get(ev.sourceId);
        // (a Goliath is always seen: its guns flash even in the fog)
        const always = !!src && "goliath" in src && !!src.goliath;
        if (!always && !this.seesPoint(ev.x, ev.y) && !this.seesPoint(ev.tx, ev.ty)) return;
        const faction = src?.faction ?? PLAYER;
        this.entities.fired(ev.sourceId, Math.atan2(ev.tx - ev.x, -(ev.ty - ev.y)), ev.fx);
        const from = this.entities.muzzle(ev.sourceId, ev.fx) ?? this.at(ev.x, ev.y, ev.fromAir);
        const jitter = () => (Math.random() - 0.5) * 0.22;
        const to = this.at(ev.tx + jitter(), ev.ty + jitter(), ev.air, 0.22);
        this.fx.shot(ev, from, to, faction);
        break;
      }
      case "explosion": {
        // a Goliath's death: no hull fireball, its reactor goes and it topples (render/goliath.ts), seen through any fog
        const goliath = ev.kind === "unit" ? this.goliathDeathAt(ev.x, ev.y) : null;
        if (goliath) {
          const p = this.entities.pos(goliath);
          this.fx.goliathBlast(p ? { x: p.x, y: p.y, h: p.h + p.top * 0.6 } : this.at(ev.x, ev.y, false, 1.6));
          break;
        }
        if (ev.kind === "building" ? !this.buildingBlastShown(ev.x, ev.y, ev.size) : !this.seesPoint(ev.x, ev.y)) return;
        this.fx.explosion(ev, this.at(ev.x, ev.y, ev.air, ev.kind === "building" ? 0.4 : 0.2));
        break;
      }
      case "heal": {
        if (!this.seesPoint(ev.x, ev.y)) return;
        // (no beam into the fog, or onto a Sniper Team hidden in the woods: it would mark the spot)
        const target = w.units.get(ev.targetId);
        if (target ? !this.unitVisible(target) : !this.seesPoint(ev.tx, ev.ty)) return;
        const from = this.entities.pos(ev.sourceId);
        const to = this.entities.pos(ev.targetId);
        if (from && to) this.fx.heal({ x: from.x, y: from.y, h: from.h - 0.05 }, { x: to.x, y: to.y, h: (to.h + to.top) / 2 });
        break;
      }
      case "built": {
        if (ev.faction !== PLAYER || gameMode.spectator) return;
        const b = w.buildings.get(ev.id);
        const u = w.units.get(ev.id);
        if (b) {
          sfx.play("build");
          const c = buildingCenter(b);
          this.fx.pulse(c.x, c.y, 0x7ef29b, BUILDINGS[b.kind].size);
        } else if (u) {
          if (!voices.active) sfx.play("ready", 0.5); // else the unit reports in (voices.ts)
          this.fx.pulse(u.x, u.y, 0x7ec1ff, 0.8);
        }
        break;
      }
      case "sold":
        this.entities.markSold(ev.id);
        sfx.play("sell");
        break;
      case "hit":
        if (ev.faction !== PLAYER || gameMode.spectator) return;
        if (this.simSeconds - this.lastAlert > 12) {
          if (!this.stage.rig.onScreen(ev.x, ev.y)) {
            this.lastAlert = this.simSeconds;
            sfx.play("alert", 0.8);
            const hq = ev.building && w.buildings.get(ev.id)?.kind === "hq";
            const goliath = !ev.building && !!w.units.get(ev.id)?.goliath;
            // (a drop to 1× for this attack already put "Speed 1× — HQ under attack" in the ticker)
            if (!(hq && this.aware.slowedFor("hq")) && !(goliath && this.aware.slowedFor("goliath")))
              this.hud.alert(hq ? "HQ under attack!" : goliath ? "Goliath under attack!" : ev.building ? "Base under attack!" : "Units under attack!", ev.x, ev.y);
          }
        }
        this.hud.ping(ev.x, ev.y);
        break;
      case "rankUp": {
        const u = w.units.get(ev.id);
        // (a Veterans crate promotes a hidden Sniper Team too: no gold ring on its spot)
        if (!u || !this.unitVisible(u)) return;
        const p = this.entities.pos(u.id);
        this.fx.pulse(u.x, u.y, 0xffd66e, 1, UNITS[u.kind].domain === "air" && p ? p.h - 0.1 : undefined);
        if (u.faction === PLAYER && !voices.answers(this.voiceHooks)) sfx.play("rank", 0.7); // else a voiced sparkle
        break;
      }
    }
  }

  // -------------------------------------------------------------- render ---

  private tileVisible(x: number, y: number): boolean {
    if (!this.ctrl.showFog) return true; // debug: reveal everything
    return isVisible(this.world, this.fogSide, Math.floor(x), Math.floor(y));
  }

  /**
   * May the local player see this unit? Ours always; an enemy when its tile
   * is in sight and it isn't a Sniper Team hidden in the woods (unitSeenBy).
   */
  private unitVisible(u: Unit): boolean {
    if (u.faction === this.fogSide || !this.ctrl.showFog) return true;
    return unitSeenBy(this.world, this.fogSide, u);
  }

  private buildingShown(b: Building): boolean {
    if (!this.ctrl.showFog) return true;
    if (b.faction === this.fogSide || this.world.fog[this.fogSide].known.has(b.id)) return true;
    const c = buildingCenter(b);
    return this.tileVisible(c.x, c.y);
  }

  /**
   * Does the blast of a building dying at (x, y) go off on screen? Its own
   * sight dies with it (the fog may already be recomputed without it: every
   * third tick, at the end of the step), so ours always do. So does every
   * blast in the tick that decides the match, the HQ's among them: the finale
   * glides onto it and the match is over (render/entities.ts drops its
   * ghosts then too). Otherwise an enemy's goes off only where we can see
   * part of its footprint — one that falls in the fog stays standing, as
   * remembered, until we look again (render/entities.ts).
   */
  private buildingBlastShown(x: number, y: number, size: number): boolean {
    if (!this.ctrl.showFog || this.world.winner) return true;
    // (the death event right after the explosion says whose it was; a Gantry is always in sight)
    for (const e of this.world.fx)
      if (e.type === "death" && e.buildingKind !== null && e.x === x && e.y === y) {
        if (e.faction === this.fogSide || BUILDINGS[e.buildingKind].alwaysVisible) return true;
        break;
      }
    const x0 = x - size / 2;
    const y0 = y - size / 2;
    for (let dy = 0; dy < size; dy++)
      for (let dx = 0; dx < size; dx++) if (this.tileVisible(x0 + dx + 0.5, y0 + dy + 0.5)) return true;
    return false;
  }

  /** The Goliath that died at (x, y) this tick, if the unit blast there is a Goliath's (its death event says so). */
  private goliathDeathAt(x: number, y: number): number | null {
    for (const e of this.world.fx) if (e.type === "death" && e.unitKind === "goliath" && e.x === x && e.y === y) return e.id;
    return null;
  }

  private get pickScene(): PickScene {
    return {
      rig: this.stage.rig,
      world: this.world,
      entities: this.entities,
      seen: (id) => this.entities.isShown(id),
      unitVisible: (u) => this.unitVisible(u)
    };
  }

  /** Tear the match down (not needed between matches: a rematch reloads the page). */
  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const f of this.teardown) f();
    this.fx.destroy();
    this.entities.destroy();
    this.terrain.dispose();
    this.stage.destroy();
  }
}
