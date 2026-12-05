import { PI } from "../core/shared.js";
import { LAMPS, SITES } from "../reg_b/region-types-paths.js";
import { UI } from "../ui/compose.js";
import { G, HOOK, q, qSet } from "../state.js";
import { wait } from "../dialog/waits.js";
import { SPELLS } from "../magic/magic-types-config.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryFire } from "../story/types-and-helpers.js";
import { N, fireLit } from "../story/types-and-helpers.js";
import type {
  StoryBreakable,
  StoryEnemy,
} from "../world/shared-types-helpers.js";
import { putAt } from "../world/shared-types-helpers.js";
import { dropHats } from "../world/collectibles.js";
import { sceneLit } from "./act_one/arrival.js";
import { sceneAda, sceneWispLearned } from "./act_two/index.js";
import { stoneKindled } from "./act_two/kindling_stones.js";
import { sceneRescue } from "./act_three.js";

// ---- the story's reactions to fire, spells and places ---------------------------------------------------------------------------
HOOK.fire.push((ev: string, value: unknown, learned?: string | null) => {
  const m = q("main");
  if (ev === "draw") {
    if (m === 2) sceneLit();
    if (learned === "wisp" && m === 11) sceneWispLearned();
    if (learned && SPELLS[learned]) AUDIO.chime?.(5);
    if (learned === "reveal")
      UI.toast(
        "Reveal (3)",
        "Press 3 to throw candle-light around you. Hidden things show; false things fade.",
        "info",
        6,
      );
    if (learned === "flare")
      UI.toast(
        "Flare (2)",
        "Press 2 for a burst of white heat around you: it scatters gloam and burns brambles.",
        "info",
        6,
      );
    if (learned === "mend")
      UI.toast(
        "Mend (1)",
        "Press 1 to warm the whole party. Warmth is your health; the gloam steal it.",
        "info",
        6,
      );
  }
  if (ev === "kindle") {
    const f = value as StoryFire;
    if (f.puzzle !== undefined) stoneKindled(f);
    if (f.id === "ada" && m === 8) sceneAda();
    if (f.id === "oven" && q("oven") === 0) qSet("oven", 1);
    if (f.id === "oven" && q("oven") < 0) {
      qSet("oven", 0, { quiet: true });
      qSet("oven", 1);
    }
    if (f.id === "grate_basil") {
      const b = N("basil");
      if (q("basil") < 0) qSet("basil", 0, { quiet: true });
      if (q("basil") === 0) {
        qSet("basil", 1);
        if (b) {
          b.lines = [];
          UI.bubble(
            b,
            "WHAT? Is it the dragon? …Oh. Harvest Eve. Splendid.",
            4,
          );
        }
      }
    }
    if (f.id === "shrine" && q("shrine") <= 0) {
      if (q("shrine") < 0) qSet("shrine", 0, { quiet: true });
      qSet("shrine", 1);
    }
    if (f.id === "troll_fire" && q("troll") <= 1) {
      if (q("troll") < 0) qSet("troll", 0, { quiet: true });
      qSet("troll", 2);
      UI.bubble(N("troll")!, "…hrrmmf… warm…", 3);
    }
    if (f.beacon) {
      const n = ["heath", "meadow", "gloamridge", "westridge"].filter((b) =>
        fireLit("bc_" + b),
      ).length;
      UI.toast(
        "Beacon lit",
        `${f.label} burns. You can travel here from the map (M). ${n}/4 beacons lit.`,
        "flame",
        4,
      );
      if (q("watch") === 2 && n === 4) qSet("watch", 3);
    }
    if (f.wayfire)
      UI.toast(
        "Wayfire lit",
        `${f.label}: you can travel here from the map (M).`,
        "flame",
        4,
      );
    if (f.id.startsWith("hollow")) AUDIO.whoosh?.("ghost");
  }
  if (ev === "break") {
    const b = value as StoryBreakable;
    if (b.id === "collapse" && q("tunnel") <= 0) {
      if (q("tunnel") < 0) qSet("tunnel", 0, { quiet: true });
      qSet("tunnel", 1);
    }
  }
  if (ev === "boss") {
    const e = value as StoryEnemy;
    dropHats(e.x, e.y, e.z);
    wait(1.8).then(() => sceneRescue());
  }
  if (ev === "lamp") {
    const n = LAMPS.filter((l) => l.lit).length;
    UI.toast(
      "Wisp-lamp",
      `${n}/${LAMPS.length} lamps burn along the Gloamwood path. The gloam keep clear of them.`,
      "flame",
      3,
    );
    UI.updateTracker();
  }
  if (ev === "stones")
    UI.toast(
      "Wisp-stones",
      "Old stepping stones rise out of the water.",
      "flame",
      3,
    );
});
HOOK.quest.push((id: string, stage: number) => {
  if (id === "main" && stage >= 6) G.flags.campOpen = true;
  if (id === "main" && stage === 6) {
    const rook = N("rook");
    if (rook)
      putAt(rook, SITES.watch.x + 2.4, SITES.watch.z + 4.3, PI, {
        act: "spear",
      });
  }
  if (id === "main" && stage === 7) G.flags.stonesOpen = true;
  if (id === "main") {
    UI.updateTracker();
  }
});
