import { mountAccountChip } from "@rising/account";
import "./ui/sheets";
import { fullscreen, resetAudioSession } from "./ui/fullscreen";
import { appUpdate } from "./ui/update";
import { guardPage } from "./boot/page-guards";
import { watchLinked } from "./boot/match";
import { joinAccount } from "./boot/account";
import { showMenu } from "./menu/menu";

guardPage();
mountAccountChip();
// iOS's audio session back to "auto" before any audio context exists, on every boot: a sound duel's page that
// went without letting it go (its rig sets play-and-record) left it so for this one, as Safari keeps the type
// in the tab while this page reads "auto" (ui/fullscreen.ts resetAudioSession). A context made under it can
// take a low rate (src/link/rig/rig.ts "The rate"); the rig sets play-and-record again only after making its own.
resetAudioSession();
// a rematch or Menu reload dropped full screen: ask again on the first tap
fullscreen.restoreOnGesture();
// a new build: the menu offers to reload into it (ui/update.ts)
appUpdate.watch();

// The battle viewer for agent battles (AGENT-BATTLES.md "Watching") by a record's link, in every build:
// /?replay=<record> (watchLinked). &follow, a live battle on the dev server, is dev-only: production builds
// drop it (import.meta.env.DEV is false there).
const params = new URLSearchParams(location.search);
const replayLink = params.get("replay")?.trim();
if (replayLink)
  void watchLinked(replayLink, import.meta.env.DEV && params.has("follow"));
else {
  // /?map=<id> (the random map panel's 🔗 link): preselect that map once; the saved pick carries it after
  const linkedMap = params.get("map")?.trim().toLowerCase();
  if (params.has("map")) {
    params.delete("map");
    const q = params.toString();
    history.replaceState(
      null,
      "",
      `${location.pathname}${q ? `?${q}` : ""}${location.hash}`,
    );
  }
  void joinAccount().then(() => showMenu(linkedMap));
}
