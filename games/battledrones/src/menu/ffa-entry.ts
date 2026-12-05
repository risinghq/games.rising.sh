/**
 * The menu's way into the four-player online battle (FFA.md): its lobby and everything under it in one lazily
 * loaded chunk, fetched when a four-player map's online button, an invite link or the host's rematch needs it.
 */
import { isKnownMapId } from "../sim/maps";
import { DIFFICULTY, type Difficulty } from "../sim/ai/commander";
import type { MutatorId } from "../sim/rules";
import { sfx } from "../core/audio";
import { aiStrategy } from "../core/meta";
import { activeMutators, duelSetup, gameMode } from "../core/mode";
import { openSheet } from "../ui/career";
import { fullscreen } from "../ui/fullscreen";
import type * as FfaLobby from "../ffa/lobby";
import type { FfaFeed } from "../ffa/feed";
import type { Launcher } from "./launcher";
import { DUEL_UPDATE } from "./rematch";

let ffaLoad: Promise<typeof FfaLobby> | null = null;
const loadFfa = (): Promise<typeof FfaLobby> =>
  (ffaLoad ??= import("../ffa/lobby"));

/** A host's lobby to reopen: the stored plan of the battle a rematch continues. */
interface FfaPlan {
  code: string;
  map: string;
  mutators: MutatorId[];
  difficulty: Difficulty;
}

export interface FfaEntryHost {
  menu: HTMLElement;
  launcher: Launcher;
  shownMap(): string;
  playMenuMusic(): void;
}

export class FfaEntry {
  constructor(private readonly host: FfaEntryHost) {}

  /** The host's lobby for the shown map (a rematch: the stored plan and code). */
  openHost(plan: FfaPlan | null = null): void {
    sfx.play("click", 0.5);
    const difficulty = plan?.difficulty ?? gameMode.difficulty;
    loadFfa().then(
      (f) =>
        f.showHostLobby({
          host: this.host.menu,
          map: plan?.map ?? this.host.shownMap(),
          mutators: plan?.mutators ?? activeMutators(),
          difficulty,
          strategy: () => aiStrategy(difficulty),
          ...(plan ? { code: plan.code } : {}),
          start: this.start,
          onClose: this.closed,
        }),
      this.failed,
    );
  }

  /** An invite link: join the host's lobby in the seat it names. */
  join(code: string, seat: number): void {
    loadFfa().then(
      (f) =>
        f.showJoin({
          host: this.host.menu,
          code,
          seat,
          start: this.start,
          onClose: this.closed,
        }),
      this.failed,
    );
  }

  /** The host's rematch: its new lobby, with the same code. */
  rematch(): void {
    loadFfa().then((f) => {
      const plan = f.takeRematch();
      if (plan && isKnownMapId(plan.map) && plan.difficulty in DIFFICULTY)
        this.openHost({
          code: plan.code,
          map: plan.map,
          mutators: plan.mutators as MutatorId[],
          difficulty: plan.difficulty as Difficulty,
        });
    }, this.failed);
  }

  /** The four-player battle's match: the launcher's begin, with the host's map, rules and this page's side (never saved). */
  private readonly start = (feed: FfaFeed): void => {
    const s = feed.match.setup;
    // (the host's Start is a tap: full screen now; a friend's page starts on the host's word, so on its next tap)
    if (feed.host) void fullscreen.enter();
    else fullscreen.enterOnGesture();
    void this.host.launcher.begin(
      false,
      () =>
        duelSetup({ mapId: s.map, mutators: s.mutators, local: feed.local }),
      feed,
    );
  };

  private readonly failed = (e: unknown): void => {
    console.warn("four-player battle:", e);
    openSheet(
      this.host.menu,
      "ffaupdate",
      `<h2>🌐 Four-player battle</h2><p class="sh-sub">${DUEL_UPDATE}</p>
       <div class="sh-actions"><button class="cta alt sheet-close">Close</button></div>`,
    );
  };

  private readonly closed = (): void => {
    if (!this.host.launcher.starting) this.host.playMenuMusic();
  };
}
