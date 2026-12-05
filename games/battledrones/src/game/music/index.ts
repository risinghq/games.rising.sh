import { onAnnounce } from "../../core/announce";
import { sfx } from "../../core/audio";
import { Music } from "./music";

/** The game's soundtrack, wired to the shared audio engine and settings. */
export const music = new Music();

sfx.onReady((e) =>
  music.attach({ ctx: e.ctx, out: e.musicIn, noise: e.noise }),
);
onAnnounce((a) => music.announced(a));
