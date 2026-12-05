/** Leaving the menu for a match: one match per page, whatever started it. */
import { sfx } from "../core/audio";
import type { MatchFeed } from "../game/GameScene";
import { gameMode } from "../core/mode";
import { fullscreen } from "../ui/fullscreen";
import { startGame } from "../boot/match";

export interface LauncherHost {
  menu: HTMLElement;
  /** Is this map offered in the mode picked (Last Stand isn't played on the island map)? */
  offered(id: string): boolean;
  /** The map the menu shows and Play starts. */
  shownMap(): string;
  /** Drop what the menu subscribed to. */
  release(): void;
}

export class Launcher {
  /** A match began from this menu: it is gone or going, and its late callbacks leave the page alone. */
  starting = false;

  constructor(private readonly host: LauncherHost) {}

  /**
   * One match per page: a second tap while the full-screen request is
   * pending (Android takes a moment) must not boot a second game.
   */
  begin = async (
    spectator: boolean,
    setup?: () => void,
    feed?: MatchFeed,
  ): Promise<void> => {
    if (this.starting) return;
    this.starting = true;
    // a Last Stand on a map it isn't offered on plays the shown one (not saved: the pick stays)
    if (!setup && !this.host.offered(gameMode.mapId))
      gameMode.mapId = this.host.shownMap();
    setup?.(); // (the Daily Op / an op points the match at its map and rules)
    gameMode.spectator = spectator;
    sfx.unlock();
    // (a duel: its tap asked for full screen already, and no click goes out over the link)
    if (feed?.local === undefined) {
      sfx.play("click");
      await fullscreen.enter(); // (Android/desktop; iOS Safari's dvh layout covers it)
    }
    this.leaveMenu();
    void startGame(feed);
  };

  /** Close the menu for a match that starts without `begin` (a Rematch from the end screen). */
  leaveMenu(): void {
    this.host.release();
    this.host.menu.remove();
  }
}
