// fallow-ignore-file unused-class-member
/**
 * The feed of a sound duel (SOUND-DUEL.md "MatchFeed and GameScene"): the
 * MatchFeed GameScene plays a duel through. It builds the world both phones
 * agreed on, begins the session's lockstep, and from then on is the scene's
 * only way to the sim: each tick it seals this phone's orders (drained from
 * the scene's Controller) and hands back both sides' turn, or null to stall;
 * after each step it folds the world hash into the trail and keeps the turn
 * log and hashes for Save battle. Around that it runs the duel's in-match
 * life: the pause and background bits, the stall overlays, the reconnect
 * cover, resign and leave, the end (aborts, the win/loss record) and the way
 * out (Menu and Rematch wait for the end to go out, then reload).
 *
 *   const feed = new VersusFeed({ session, rig, practice, onExit })   (phase "starting": beginMatch now)
 *   menu/launcher.ts:  begin(false, () => duelSetup(feed.config), feed)        (GameScene calls attach, commands, afterTick, frame)
 *
 * It pumps the session from construction on, every animation frame and from
 * a 50 ms timer (art loading blocks frames, and a hidden page gets none), and
 * stops when closed. A visibilitychange to hidden pauses the lockstep at once
 * (session.setHidden), so the frame the link repeats says paused, and counts
 * a match the record doesn't have yet (Standing.wentHidden).
 *
 * Engine-free where it can be: the browser's pieces (timers, document,
 * storage, reload) come through FeedEnv, and what it needs of the scene
 * through DuelScene, so tests run it in Node with a real Controller.
 *
 * The pieces it delegates to, each with its own rules: orders.ts (orders in
 * flight, lift groups first), stalls.ts (stall overlays and the exits they
 * open), cover.ts (the reconnect cover), standing.ts (the win/loss record),
 * match-log.ts (turns, hashes and the record).
 *
 * Where the spec is silent:
 *  - "Waiting for your friend to load…" also shows while the friend's game
 *    frames arrive but it has sealed no turn yet (it hasn't stepped tick 0:
 *    its art is still loading), as well as on its lobby frames;
 *  - "Resign and leave" resigns like Resign and then skips the finale: the
 *    report shows as soon as the resign lands, and its Menu reloads;
 *  - "Leave (no result)" leaves at once (the end goes out for 2 s while the
 *    end screen says "You left · No result") and counts as abandoned. A
 *    friend that left before this phone's match was decided ends it as
 *    "Friend left" (abandoned); one that leaves after keeps the result;
 *  - Menu and Rematch wait for the session to be closable or 2.5 s, showing
 *    "Leaving…", then close the session, call onExit and reload; a page
 *    unload does the record and onExit only;
 *  - the reconnect cover covers the match only: once the match is over
 *    (decided or aborted) the end screen stays free, and the report's Sound
 *    duel block offers the same tap as a button (the link still brings the end
 *    check and the friend's rematch), except after this phone left;
 *  - "Your friend is back in the lobby: tap Rematch" shows on the report
 *    once a lobby frame follows the friend's game frames (its page reloaded:
 *    the lockstep's peerInLobby), on any end screen, since all offer Rematch;
 *  - "Copy debug info" copies JSON: the build, role and side, the agreed
 *    config and nonces, D, the tick, both trails' checkpoints and the end
 *    reports (Lockstep.debug), and the turn log.
 */
import type { BattleRecord } from "../../arena/record";
import type { DuelAbortReason, MatchFeed } from "../../game/GameScene";
import { LEAVE_AFTER_FAILURES } from "../../link/rig";
import { worldHash } from "../../sim/checksum";
import { setupWorld } from "../../sim/setup";
import type { Command, Faction, World } from "../../sim/types";
import type { DuelHud } from "../../ui/hud";
import { addReportSection } from "../../ui/report";
import {
  duelReportSection,
  mountDuelOverlay,
  type DuelOverlay,
  type DuelReportView,
  type OverlayState,
} from "../hud";
import type { PairingResult } from "../pairing";
import {
  downloadRecord,
  tallyLine,
  writeRematch,
  type DuelOutcome,
} from "../records";
import type { Session } from "../session";
import { ReconnectCover, type DuelRig } from "./cover";
import { browserEnv, type FeedEnv } from "./env";
import { OrdersInFlight } from "./orders";
import { BUILD_SIM } from "../../core/build-id";
import { MatchLog, OTHER } from "./match-log";
import { Standing, outcomeOf } from "./standing";
import { Stalls } from "./stalls";
import type { DuelScene, DuelSetupConfig } from "./types";

/** Menu and Rematch wait at most this long for the end frames to go out. */
const EXIT_WAIT_MS = 2500;
/** The pending queue holds more than this many ticks of orders: "Orders queued". */
const QUEUED_TICKS = 20;
/** The fallback pump (ms): art loading blocks animation frames, and a hidden page gets none. */
const PUMP_MS = 50;

export interface VersusFeedOptions {
  /** Phase "starting": result() is set. The feed calls beginMatch in its constructor. */
  session: Session;
  /** The audio rig (null on a practice link, ?duel=loop or relay: no reconnect cover). */
  rig: DuelRig | null;
  /** A practice link (no sound): no win/loss record, and the report says so. */
  practice: boolean;
  /** An online duel's relay room (net-transport.ts): its words for a lost link and the report's, and where its rematch meets. */
  room?: string | null;
  /** The other side's label (default "your friend"). */
  opponent?: string;
  /** Once, when the duel is over for this page (the session closable, or the page going): the lobby closes the rig and turns the guard off. */
  onExit: () => void;
  /** Every frame (a practice peer steps along). */
  onFrame?: (deltaMs: number) => void;
  /** The browser's pieces (tests). */
  env?: Partial<FeedEnv>;
}

export class VersusFeed implements MatchFeed {
  readonly config: DuelSetupConfig;
  readonly local: Faction;
  readonly opponent: string;
  readonly world: World;
  readonly labels: Record<Faction, string>;
  readonly session: Session;
  /** The match as the pairing agreed it. */
  readonly result: PairingResult;
  readonly practice: boolean;
  /** An online duel's room code (null: over sound, or a practice link). */
  readonly room: string | null;
  /** The pause menu's and the report's duel parts (GameScene hands them to the HUD). */
  readonly duel: DuelHud;

  private readonly env: FeedEnv;
  private readonly rig: DuelRig | null;
  private readonly onExit: () => void;
  private readonly onFrame: ((deltaMs: number) => void) | null;
  private readonly log: MatchLog;
  private readonly orders: OrdersInFlight;
  private readonly stalls = new Stalls();
  private readonly cover: ReconnectCover;
  private readonly standing: Standing;
  private scene: DuelScene | null = null;
  private ui: DuelOverlay | null = null;
  private teardown: (() => void)[] = [];
  private timer: unknown = null;
  private raf: unknown = null;
  private closed = false;
  private exited = false;
  /** The commands commands() handed over for the step afterTick follows. */
  private stepping: Command[] | null = null;

  private userPaused = false;
  /** The tick a resign was ordered on (null: none), and whether it was "Resign and leave". */
  private resignAt: number | null = null;
  private resignLeave = false;
  private aborted: DuelAbortReason | null = null;
  /** Menu or Rematch: leaving since (link clock). */
  private exiting: { to: "menu" | "rematch"; at: number } | null = null;

  constructor(o: VersusFeedOptions) {
    const r = o.session.result();
    if (!r) throw new Error("no duel agreed yet: the session has no result");
    this.session = o.session;
    this.result = r;
    this.rig = o.rig;
    this.practice = o.practice;
    this.room = o.room ?? null;
    this.onExit = o.onExit;
    this.onFrame = o.onFrame ?? null;
    this.env = { ...browserEnv(), ...o.env };
    this.local = r.local;
    this.opponent = o.opponent ?? "your friend";
    this.config = {
      mapId: r.mapId,
      mutators: r.setup.mutators.slice(),
      local: r.local,
    };
    this.labels = { [r.local]: "You", [OTHER[r.local]]: "Friend" } as Record<
      Faction,
      string
    >;
    this.log = new MatchLog(r, this.env.date().toISOString(), o.practice);
    this.orders = new OrdersInFlight(r.delay);
    this.cover = new ReconnectCover(o.rig);
    this.standing = new Standing(o.practice, this.env.local);
    this.world = setupWorld(r.setup);
    o.session.beginMatch(parseInt(worldHash(this.world), 16));
    this.duel = {
      opponent: this.opponent,
      practice: this.practice,
      online: this.room !== null,
      delayMs: () => r.delay * 100,
      resign: (leave) => this.resign(leave),
      leave: () => this.leave(),
      exits: () => this.stalls.exits(this.session.status().link),
      resigning: () => this.resignAt !== null,
      rematch: () => this.exit("rematch"),
      menu: () => this.exit("menu"),
      actions: () =>
        this.env.document
          ? [
              {
                id: "duel-save",
                label: "Save battle",
                cls: "alt",
                on: () => this.save(),
              },
            ]
          : [],
    };
    this.listen();
    this.startPumping();
  }

  /** The page's events: going hidden, going away, and the modem stopping. */
  private listen(): void {
    const doc = this.env.document;
    if (doc) {
      const vis = () => {
        const hidden = doc.visibilityState === "hidden";
        this.session.setHidden(hidden);
        if (hidden) this.standing.wentHidden(this.currentOutcome());
      };
      doc.addEventListener("visibilitychange", vis);
      this.teardown.push(() =>
        doc.removeEventListener("visibilitychange", vis),
      );
      vis();
    }
    const win = this.env.window;
    if (win) {
      const gone = (e: Event) => {
        if (!(e as PageTransitionEvent).persisted) this.pageGone();
      };
      win.addEventListener("pagehide", gone);
      this.teardown.push(() => win.removeEventListener("pagehide", gone));
    }
    this.teardown.push(this.cover.listen());
  }

  /** The timer and the animation frames that pump the session. */
  private startPumping(): void {
    this.timer = this.env.setInterval(() => this.pump(), PUMP_MS);
    const raf = this.env.requestAnimationFrame;
    if (raf) {
      const loop = () => {
        if (this.closed) return;
        this.pump();
        this.raf = raf(loop);
      };
      this.raf = raf(loop);
    }
  }

  // ------------------------------------------------------- MatchFeed ---

  /** The scene is up: its Controller, abort and finale; the overlays and the report section go in with it. */
  attach(scene: DuelScene): void {
    this.scene = scene;
    const root = this.env.document?.getElementById("hud");
    if (root) {
      const online = this.room !== null;
      this.ui = mountDuelOverlay(
        root,
        { reconnect: () => this.reconnect(), leave: () => this.leave() },
        online,
      );
      this.teardown.push(
        addReportSection(
          duelReportSection(
            () => this.reportView(),
            { reconnect: () => this.reconnect() },
            online,
          ),
        ),
      );
    }
    this.pump();
  }

  /** Tick `tick`'s commands, both sides' (blue's then red's), or null to stall. Seals this phone's turn tick + D once. */
  commands(tick: number): Command[] | null {
    const scene = this.scene;
    if (!scene || this.closed || this.aborted) return null;
    // (paused since the last pump: nothing is sealed, whoever calls)
    this.syncPause(scene);
    let sealed = false;
    const cmds = this.session.commandsFor(tick, () => {
      sealed = true;
      return this.orders.seal(this.world, scene.ctrl.drainCommands(), tick);
    });
    if (sealed && this.session.lockstep?.status().queued === 0)
      this.orders.drainedAllOn(tick);
    this.stepping = cmds;
    return cmds;
  }

  /** After each step: the trail, the turn log and hashes, and the orders that landed. */
  afterTick(w: World): void {
    const cmds = this.stepping ?? [];
    this.stepping = null;
    const t = w.tick - 1;
    const hash = worldHash(w);
    this.session.afterStep(
      t,
      parseInt(hash, 16),
      w.winner ? { winner: w.winner, resigned: w.resigned ?? null } : null,
    );
    this.log.stepped(t, cmds, hash, this.session.lockstep?.trail());
    const mine = cmds.filter((c) => c.faction === this.local);
    this.scene?.ctrl.landed(mine);
    const through = this.orders.stepped(t, mine);
    if (through !== null) this.scene?.ctrl.settled(through);
  }

  /** Every frame: pump, overlays, and a practice peer's step. */
  frame(deltaMs: number): void {
    this.pump();
    this.onFrame?.(deltaMs);
  }

  /** No rewinding a duel. */
  keyframe(): World | null {
    return null;
  }

  /** Game speed this frame: the slack trim (0.9–1.1). */
  speed(): number {
    return this.session.speed();
  }

  // ------------------------------------------------------------ driving ---

  /** Pump the session, then everything that follows from it: the pause bit, the end, the overlays, leaving. Cheap; call any time. */
  pump(): void {
    if (this.closed) return;
    this.session.pump();
    this.watch();
    if (this.closed) return;
    // (computed even with no overlay mounted: the pause menu's Leave reads the stall it last saw)
    const shown = this.overlay();
    this.ui?.update(shown);
  }

  private watch(): void {
    const ls = this.session.lockstep;
    const scene = this.scene;
    if (scene) this.syncPause(scene);
    if (this.exiting) {
      const st = this.session.status();
      if (
        st.closable ||
        this.session.transport.now() - this.exiting.at >= EXIT_WAIT_MS
      )
        this.finish(this.exiting.to);
      return;
    }
    if (!ls || !scene) return;
    const st = ls.status();
    // the end: out of sync, the friend gone before this phone's match was decided, or decided (counted at once,
    // the end check still running: a failed one moves it to no contest)
    if (st.desync) this.abort("desync");
    else if (!st.decided && st.peerEnd === "left") this.abort("left");
    else if (st.decided)
      this.standing.settle(outcomeOf(st.decided.winner, this.local));
    if (this.resignLeave && this.world.winner && !this.aborted)
      scene.skipFinale();
    this.cover.watch();
  }

  /** The pause menu (ctrl.paused): the frames say paused and nothing new is sealed (the game loop stops calling commands too). */
  private syncPause(scene: DuelScene): void {
    const paused = scene.ctrl.paused;
    if (paused === this.userPaused) return;
    this.userPaused = paused;
    this.session.setPaused(paused);
  }

  /** What the overlays show now (each pump; public for tests). */
  overlay(): OverlayState {
    const st = this.session.status();
    const ls = st.lockstep;
    const over =
      this.aborted !== null ||
      !!this.world.winner ||
      this.session.phase === "ended";
    return {
      stall: this.stalls.observe(st, over, this.userPaused),
      queued: !over && !!ls && ls.queuedTicks > QUEUED_TICKS,
      resigning: this.resignAt !== null && !over,
      // (over, the end screen is up: the report offers the reconnect instead, under its own buttons)
      reconnect:
        this.cover.phase === "ok" || this.exiting || over
          ? null
          : {
              phase: this.cover.phase,
              leave: this.cover.failures >= LEAVE_AFTER_FAILURES,
              why: this.cover.failedWhy(),
            },
      leaving: this.exiting !== null,
    };
  }

  // ------------------------------------------------------ the player ---

  /** Resign (the pause menu, confirmed): it lands D ticks later on both phones; input is locked meanwhile. */
  private resign(leave: boolean): void {
    const scene = this.scene;
    if (
      !scene ||
      this.resignAt !== null ||
      this.aborted ||
      this.world.winner ||
      this.exiting
    )
      return;
    scene.ctrl.enqueue({ type: "resign", faction: this.local });
    scene.ctrl.locked = true;
    scene.ctrl.placing = null;
    scene.ctrl.clearSelection();
    this.resignAt = this.world.tick;
    this.resignLeave = leave;
    this.pump();
  }

  /** "Leave (no result)": the end goes out for 2 s, the end screen says so, and it counts as abandoned. */
  private leave(): void {
    if (this.aborted || this.exiting) return;
    this.session.leave("left");
    this.abort("lost");
  }

  /** The reconnect cover's tap, or the report's. */
  reconnect(): void {
    this.cover.tap(
      () => !this.closed,
      () => this.pump(),
    );
  }

  /** Save battle: the record as a .json download. */
  private save(): void {
    const doc = this.env.document;
    if (doc) downloadRecord(this.record(), doc);
  }

  // ------------------------------------------------------------ the end ---

  /** End with no result: count it, drop the orders in flight, and the scene's end screen. */
  private abort(reason: DuelAbortReason): void {
    if (this.aborted) return;
    this.aborted = reason;
    this.standing.settle(reason === "desync" ? "noContest" : "abandoned");
    this.scene?.ctrl.dropInFlight();
    this.scene?.abort(
      reason,
      reason === "desync" ? this.debugInfo() : undefined,
    );
  }

  /** The outcome as the lockstep has it: out of sync, else decided; null while neither. */
  private currentOutcome(): DuelOutcome | null {
    const st = this.session.lockstep?.status();
    if (st?.desync) return "noContest";
    return st?.decided ? outcomeOf(st.decided.winner, this.local) : null;
  }

  /** The outcome as it stands, for a record not yet written (leaving): as the lockstep has it, else abandoned. */
  private pendingOutcome(): DuelOutcome {
    return this.currentOutcome() ?? "abandoned";
  }

  /** Menu or Rematch: the end goes out (closable, or EXIT_WAIT_MS at most), then onExit and reload. */
  private exit(to: "menu" | "rematch"): void {
    if (this.exiting || this.closed) return;
    this.exiting = { to, at: this.session.transport.now() };
    this.session.leave("left");
    this.pump();
  }

  private finish(to: "menu" | "rematch"): void {
    this.standing.settle(this.pendingOutcome());
    if (to === "rematch") {
      const r = this.result;
      writeRematch(
        {
          role: r.role,
          plan: r.plan,
          micMode: this.rig?.micMode ?? "raw",
          hostSide: OTHER[r.config.hostSide],
          mapId: r.mapId,
          mutators: r.config.mutators.slice(),
          ...(this.room ? { room: this.room } : {}),
        },
        this.env.session,
      );
    }
    this.close();
    this.callExit();
    this.env.reload();
  }

  /** The page is going (a reload or navigation that isn't ours): count the match and let the lobby close the rig. */
  private pageGone(): void {
    if (this.exited) return;
    this.standing.settle(this.pendingOutcome());
    this.close();
    this.callExit();
  }

  private callExit(): void {
    if (this.exited) return;
    this.exited = true;
    this.onExit();
  }

  /** Stop pumping and close the session (the link). Safe to call twice. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.env.clearInterval(this.timer);
    if (this.raf !== null) this.env.cancelAnimationFrame(this.raf);
    for (const f of this.teardown.splice(0)) f();
    this.ui?.destroy();
    this.ui = null;
    this.session.close();
  }

  // ------------------------------------------------------------ reading ---

  /** The win/loss outcome counted for this match (null: not yet; the stand-in a hidden page counted isn't one). */
  get outcome(): DuelOutcome | null {
    return this.standing.outcome;
  }

  /** How the match ended with no result (null: it didn't). */
  get abortReason(): DuelAbortReason | null {
    return this.aborted;
  }

  /** The turns as stepped so far: [tick, side, commands], blue's entry before red's on a tick. */
  turnLog(): [number, Faction, Command[]][] {
    return this.log.turns.slice();
  }

  /** A practice link's hash trail after each tick stepped from `from` on, [tick, trail] (none on a sound link). */
  trails(from = 0): [number, number][] {
    return this.log.trails(from);
  }

  /** The match as a battle record, for the end screen's Copy replay JSON (MatchFeed.battleRecord) and Save battle. */
  battleRecord(): BattleRecord {
    return this.log.record(this.world);
  }

  /** The match as a battle record (Save battle). */
  record(): BattleRecord {
    return this.battleRecord();
  }

  /** "Copy debug info" after a desync. */
  debugInfo(): string {
    const r = this.result;
    const ls = this.session.lockstep;
    return JSON.stringify({
      build: this.session.pairing.build,
      sim: BUILD_SIM,
      role: r.role,
      local: r.local,
      config: r.config,
      nonces: { host: r.hostNonce, guest: r.guestNonce },
      delay: r.delay,
      plan: r.plan,
      tick: this.world.tick,
      trails: ls?.debug() ?? null,
      desync: ls?.status().desyncReason ?? null,
      turns: this.log.turns,
    });
  }

  /** The report's Sound duel block (read while the report is up; public for tests). */
  reportView(): DuelReportView {
    const st = this.session.status();
    const ls = st.lockstep;
    const check = ls?.endCheck;
    const sync: DuelReportView["sync"] =
      this.aborted ??
      (ls?.desync || check === "mismatch"
        ? "desync"
        : check === "ok" || check === "unverified"
          ? check
          : "pending");
    return {
      record: this.practice
        ? null
        : tallyLine(this.standing.tallyNow(this.currentOutcome())),
      sync,
      // (the link still brings the end check and the friend's rematch; not once this phone has left)
      relink:
        this.cover.phase === "ok" || this.exiting || this.aborted === "lost"
          ? null
          : { phase: this.cover.phase, why: this.cover.failedWhy() },
      // (a lobby frame after the friend's game frames: its page reloaded into the lobby)
      friendInLobby: !!ls && ls.peerInLobby && ls.framesIn > 0 && !this.exiting,
      link: {
        good: st.link.rxOk,
        bad: st.link.rxBad,
        stallMs: ls?.stallMs ?? 0,
        orders: ls?.orderWait ?? null,
      },
    };
  }
}
