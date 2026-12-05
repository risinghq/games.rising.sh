import { createAiState, tickAi, type AiState } from "../sim/ai/commander";
import {
  OPENERS,
  OPENER_IDS,
  allowedOpener,
  applyOpener,
  openerBlocked,
  pickAiOpener,
  type OpenerId,
} from "../sim/openers";
import { isMulti, sidesOf } from "../sim/sides";
import type { Command, Faction, PerSide, World } from "../sim/types";
import { ENEMY, PLAYER, type Controller } from "../core/controller";
import { applyOpenersCanonical, composeTick } from "../core/local-side";
import { aiSeed, aiStrategy, opEnemyAi } from "./meta";
import type { MatchOptions } from "../sim/maps";
import { gameMode } from "../core/mode";
import { MatchRecorder } from "./recorder";

/** "Rush", "Rush and Boom", "Rush, Boom and Skyforce". */
const listNames = (xs: readonly string[]): string =>
  xs.length <= 1
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

const commanderName = (s: AiState): string =>
  `ai:${s.strategy.name}:${s.difficulty}`;

/** What the commanders need to know about how the match is fed. */
export interface CommandersSetup {
  world: World;
  ctrl: Controller;
  /** The options of a match set up here; null for a fed match (a replay or a duel). */
  opts: MatchOptions | null;
  /** A feed plays the match (a replay or a duel): no commanders are made and the openers were dealt. */
  fed: boolean;
  /** A sound duel: this phone's orders come from the feed, not the Controller. */
  interactive: boolean;
}

/**
 * Who plays each side: the AI commanders, the player's Controller or a feed,
 * and the quick-start openers they begin with. Steps each tick's orders in
 * canonical side order, and records a match set up here.
 */
export class Commanders {
  /** The enemy commander, playing ENEMY (null in Last Stand and survival ops: the waves have none). */
  private readonly enemy: AiState | null = null;
  /** Spectating a duel map: blue's commander. */
  private readonly blue: AiState | null = null;
  /**
   * Every side a commander plays, keyed by side: a duel's ENEMY (and blue's
   * when spectating); on a four-player map every side but the player's (all
   * four, spectating).
   */
  private readonly sides = new Map<Faction, AiState>();
  private readonly openers: Partial<Record<Faction, OpenerId>> = {};
  private readonly multi: boolean;
  /** A match set up here, as it is played (Copy replay JSON). */
  readonly recorder: MatchRecorder | null = null;
  /** The clock waits for the player's opener pick. */
  private waiting = false;

  constructor(private readonly setup: CommandersSetup) {
    const { world, opts, fed } = setup;
    // spectating pits two Normal commanders against each other
    // mutators / the Daily Op decide which personalities can play (meta.ts)
    const diff = gameMode.spectator ? "normal" : gameMode.difficulty;
    this.multi = isMulti(world);
    if (this.multi) {
      // a four-player map: a commander for every side the player doesn't play (all four, watching)
      if (!fed)
        sidesOf(world).forEach((f, i) => {
          if (f !== PLAYER || gameMode.spectator)
            this.sides.set(
              f,
              createAiState(aiStrategy(diff), diff, aiSeed(1 + i)),
            );
        });
    } else {
      this.enemy =
        world.survival || fed
          ? null
          : (opEnemyAi() ?? createAiState(aiStrategy(diff), diff, aiSeed(1)));
      if (this.enemy) this.sides.set(ENEMY, this.enemy);
      if (gameMode.spectator && !fed) {
        this.blue = createAiState(aiStrategy("normal"), "normal", aiSeed(2));
        this.sides.set("blue", this.blue);
      }
    }
    if (opts) this.recorder = this.record(opts);
    this.dealStartingOpeners();
  }

  /** Cards are up and the clock waits for the player's pick. */
  get waitingForPick(): boolean {
    return this.waiting;
  }

  /** How many AIs, or "the waves", for the opener picker's heading. */
  get rivals(): string {
    if (this.multi) return `${this.sides.size} AIs`;
    return this.enemy ? `${this.enemy.strategy.label} AI` : "the waves";
  }

  /** The strategy names of the player's rivals, for the HUD ("Rush, Boom and Skyforce"). */
  get enemyLabel(): string {
    if (this.multi)
      return listNames([...this.sides.values()].map((a) => a.strategy.label));
    return this.enemy?.strategy.label ?? "Last Stand";
  }

  /** The spectator HUD's line for each side: the commanders' strategies with their openers (null: the player plays). */
  strategyLabels(): PerSide<string> | null {
    const named = (f: Faction, ai: AiState) =>
      `${ai.strategy.label}${this.openers[f] ? ` · ${OPENERS[this.openers[f]!].name}` : ""}`;
    if (this.multi && gameMode.spectator)
      return Object.fromEntries(
        [...this.sides].map(([f, ai]) => [f, named(f, ai)]),
      ) as PerSide<string>;
    if (this.blue)
      return {
        blue: named("blue", this.blue),
        red: this.enemy ? named("red", this.enemy) : "the waves",
      } as PerSide<string>;
    return null;
  }

  /** This tick's orders from every side. */
  tick(): Command[] {
    return this.multi ? this.multiTick() : this.duelTick();
  }

  /** The player picked an opener: every commander takes its own, and the clock starts. Returns what was dealt to the player. */
  dealPick(
    id: OpenerId,
  ): NonNullable<ReturnType<typeof applyOpenersCanonical>[Faction]> {
    const picks: Partial<Record<Faction, OpenerId>> = {
      [PLAYER]: id,
      ...this.commanderOpeners(),
    };
    // (the rules alone decide what's allowed, so the AI's pick is the same before or after ours lands)
    const dealt = applyOpenersCanonical(this.setup.world, picks)[PLAYER]!;
    this.recorder?.setOpeners(picks);
    this.waiting = false;
    return dealt;
  }

  private record(opts: MatchOptions): MatchRecorder {
    const { world } = this.setup;
    if (this.multi)
      return new MatchRecorder(
        world.mapId,
        opts,
        Object.fromEntries(
          sidesOf(world).map((f) => [
            f,
            {
              player: this.sides.has(f)
                ? commanderName(this.sides.get(f)!)
                : "player",
            },
          ]),
        ),
      );
    const enemy = this.enemy
      ? commanderName(this.enemy)
      : world.survival
        ? `waves:${world.survival.difficulty}`
        : opts.op
          ? `op:${opts.op}`
          : "none";
    return new MatchRecorder(world.mapId, opts, {
      [PLAYER]: { player: this.blue ? commanderName(this.blue) : "player" },
      [ENEMY]: { player: enemy },
    });
  }

  /**
   * Quick-start openers: spectated AIs take theirs at once; the player picks
   * first (skirmish and the Daily Op only: Last Stand and Ops set up their
   * own starts, and a fed match was dealt its own).
   */
  private dealStartingOpeners(): void {
    const { world, fed } = this.setup;
    if (world.survival || world.ops || fed) return;
    if (this.multi && gameMode.spectator) {
      // four commanders: each picks its own, in canonical side order (they take ids from the shared counter)
      Object.assign(this.openers, this.commanderOpeners());
      applyOpenersCanonical(world, this.openers);
      this.recorder?.setOpeners(this.openers);
    } else if (this.blue && this.enemy) {
      // (match rules may ban a pick, e.g. no Fab Plants under Air War: take an allowed one)
      Object.assign(this.openers, this.commanderOpeners());
      for (const f of ["blue", "red"] as const) {
        const o = this.openers[f];
        if (o) applyOpener(world, f, o);
      }
      this.recorder?.setOpeners(this.openers);
    } else
      this.waiting = OPENER_IDS.some((id) => !openerBlocked(world, PLAYER, id));
  }

  /** What each commander's personality picks, where the match rules allow it. */
  private commanderOpeners(): Partial<Record<Faction, OpenerId>> {
    const { world } = this.setup;
    const picks: Partial<Record<Faction, OpenerId>> = {};
    for (const [f, ai] of this.sides) {
      const pick = allowedOpener(
        world,
        f,
        pickAiOpener(ai.strategy.name, world.seed, f),
      );
      if (pick) picks[f] = pick;
    }
    return picks;
  }

  /** A duel's (or Last Stand's, or an op's) tick: the player's orders and the enemy commander's, blue's first. */
  private duelTick(): Command[] {
    const { world, ctrl, interactive } = this.setup;
    const mine = this.blue
      ? tickAi(world, "blue", this.blue)
      : interactive
        ? []
        : ctrl.drainCommands();
    const theirs = this.enemy ? tickAi(world, ENEMY, this.enemy) : []; // (Last Stand: the waves have no commander)
    return composeTick(PLAYER, mine, theirs);
  }

  /** A four-player map's tick: each side's orders, in canonical side order, from its commander or (ours) the player. */
  private multiTick(): Command[] {
    const { world, ctrl, interactive } = this.setup;
    const cmds: Command[] = [];
    for (const f of sidesOf(world)) {
      const ai = this.sides.get(f);
      if (ai) cmds.push(...tickAi(world, f, ai));
      else if (f === PLAYER && !interactive) cmds.push(...ctrl.drainCommands());
    }
    return cmds;
  }
}
