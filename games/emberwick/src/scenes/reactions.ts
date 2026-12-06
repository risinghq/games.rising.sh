import { PI } from "../core/shared.js";
import { LAMPS, SITES } from "../regions/region-types-paths.js";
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
import { sceneLit } from "./act-one/arrival.js";
import { sceneAda, sceneWispLearned } from "./act-two/index.js";
import { stoneKindled } from "./act-two/kindling-stones.js";
import { sceneRescue } from "./act-three.js";

// ---- the story's reactions to fire, spells and places ---------------------------------------------------------------------------
type Reaction = (
  value: unknown,
  learned: string | null | undefined,
  main: number,
) => void;

const SPELL_TIPS = new Map<string, [title: string, text: string]>([
  [
    "reveal",
    [
      "Reveal (3)",
      "Press 3 to throw candle-light around you. Hidden things show; false things fade.",
    ],
  ],
  [
    "flare",
    [
      "Flare (2)",
      "Press 2 for a burst of white heat around you: it scatters gloam and burns brambles.",
    ],
  ],
  [
    "mend",
    [
      "Mend (1)",
      "Press 1 to warm the whole party. Warmth is your health; the gloam steal it.",
    ],
  ],
]);

function draw(
  _value: unknown,
  learned: string | null | undefined,
  main: number,
): void {
  if (main === 2) sceneLit();
  if (learned === "wisp" && main === 11) sceneWispLearned();
  if (learned && SPELLS[learned]) AUDIO.chime?.(5);
  const tip = learned ? SPELL_TIPS.get(learned) : undefined;
  if (tip) UI.toast(tip[0], tip[1], "info", 6);
}

// Moves quest `id` to `stage` while it is at or below `upTo`, starting it quietly first.
function advance(id: string, upTo: number, stage: number): boolean {
  if (q(id) > upTo) return false;
  if (q(id) < 0) qSet(id, 0, { quiet: true });
  qSet(id, stage);
  return true;
}

function wakeBasil(): void {
  const b = N("basil");
  if (q("basil") < 0) qSet("basil", 0, { quiet: true });
  if (q("basil") !== 0) return;
  qSet("basil", 1);
  if (!b) return;
  b.lines = [];
  UI.bubble(b, "WHAT? Is it the dragon? …Oh. Harvest Eve. Splendid.", 4);
}

const FIRE_QUESTS = new Map<string, () => void>([
  ["oven", () => advance("oven", 0, 1)],
  ["grate_basil", wakeBasil],
  ["shrine", () => advance("shrine", 0, 1)],
  [
    "troll_fire",
    () => {
      if (advance("troll", 1, 2)) UI.bubble(N("troll")!, "…hrrmmf… warm…", 3);
    },
  ],
]);

function beaconLit(f: StoryFire): void {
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

function kindle(value: unknown, _learned: unknown, main: number): void {
  const f = value as StoryFire;
  if (f.puzzle !== undefined) stoneKindled(f);
  if (f.id === "ada" && main === 8) sceneAda();
  FIRE_QUESTS.get(f.id)?.();
  if (f.beacon) beaconLit(f);
  if (f.wayfire)
    UI.toast(
      "Wayfire lit",
      `${f.label}: you can travel here from the map (M).`,
      "flame",
      4,
    );
  if (f.id.startsWith("hollow")) AUDIO.whoosh?.("ghost");
}

function lamp(): void {
  const n = LAMPS.filter((l) => l.lit).length;
  UI.toast(
    "Wisp-lamp",
    `${n}/${LAMPS.length} lamps burn along the Gloamwood path. The gloam keep clear of them.`,
    "flame",
    3,
  );
  UI.updateTracker();
}

const REACTIONS = new Map<string, Reaction>([
  ["draw", draw],
  ["kindle", kindle],
  [
    "break",
    (value) => {
      if ((value as StoryBreakable).id === "collapse") advance("tunnel", 0, 1);
    },
  ],
  [
    "boss",
    (value) => {
      const e = value as StoryEnemy;
      dropHats(e.x, e.y, e.z);
      wait(1.8).then(() => sceneRescue());
    },
  ],
  ["lamp", lamp],
  [
    "stones",
    () =>
      UI.toast(
        "Wisp-stones",
        "Old stepping stones rise out of the water.",
        "flame",
        3,
      ),
  ],
]);

HOOK.fire.push((ev: string, value: unknown, learned?: string | null) => {
  REACTIONS.get(ev)?.(value, learned, q("main"));
});

function mainStage(stage: number): void {
  if (stage >= 6) G.flags.campOpen = true;
  if (stage === 6) {
    const rook = N("rook");
    if (rook)
      putAt(rook, SITES.watch.x + 2.4, SITES.watch.z + 4.3, PI, {
        act: "spear",
      });
  }
  if (stage === 7) G.flags.stonesOpen = true;
  UI.updateTracker();
}

HOOK.quest.push((id: string, stage: number) => {
  if (id === "main") mainStage(stage);
});
