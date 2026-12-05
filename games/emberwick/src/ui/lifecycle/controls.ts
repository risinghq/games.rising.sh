import { PI, qsaAll } from "../../core/shared.js";
import { MOUTH } from "../../core/terrain/layout.js";
import { TIME } from "../../systems/lighting/time_keys.js";
import { CUT, HOOKS } from "../../systems/cutaway.js";
import { CAM } from "../../systems/camera.js";
import { dash } from "../../systems/input/actions.js";
import { teleportParty } from "../../systems/companions.js";
import { interact } from "../../systems/interaction.js";
import { $ } from "../shared.js";
import { UI } from "../compose.js";
import { G, SAVE_KEY, loadFieldCheckpoint } from "../../state.js";
import { DLG, dlgAdvance } from "../../dialog/dialogue.js";
import { AUDIO } from "../../audio/audio.js";
import { EDITOR } from "../../editor/api.js";

const VOLUME_STORAGE_PREFIX = "emberwick.vol.";

// Built on demand: MOUTH is defined by a later module than this one's top level.
function travelDestinations(): [
  label: string,
  x: number,
  z: number,
  facing: number,
][] {
  return [
    ["Square", 0, 10.4, PI],
    ["Tower", -30, -24.5, PI],
    ["Forge", 25.5, 2.4, PI],
    ["Cave mouth", MOUTH.x + 0.6, MOUTH.z + 6.5, PI],
    ["Long Field", 2, 105, -PI / 2],
    ["Farm", 30, 106, PI],
    ["Fen", -112, 85, PI],
    ["Stones", -112, -50, PI],
    ["Barrow", -128, -38, -PI / 2],
    ["Gloamwood", 72, -20, PI],
    ["Hollow", 118, -76, PI],
  ];
}

function onClick(id: string, handler: (event: MouseEvent) => void): void {
  $(id).addEventListener("click", handler);
}

// Runs the handler, then drops focus so the next key press reaches the game.
function onClickThenBlur(
  id: string,
  handler: (button: HTMLElement) => void,
): void {
  onClick(id, (event) => {
    const button = event.currentTarget as HTMLElement;
    handler(button);
    button.blur();
  });
}

function isTitleScreenReady(): boolean {
  return CAM.intro && !($("go") as HTMLButtonElement).disabled;
}

async function copyTextToClipboard(
  textarea: HTMLTextAreaElement,
): Promise<boolean> {
  textarea.select();
  try {
    await navigator.clipboard.writeText(textarea.value);
    return true;
  } catch (clipboardError) {
    try {
      return document.execCommand("copy");
    } catch (fallbackError) {
      return false;
    }
  }
}

function bindTimeAndViewControls(): void {
  qsaAll("[data-time]").forEach((element: Element) => {
    const button = element as HTMLElement;
    button.addEventListener("click", () => {
      TIME.h = parseFloat(button.dataset.time!);
      button.blur();
    });
  });
  onClickThenBlur("pauseBtn", (button) => {
    TIME.paused = !TIME.paused;
    button.setAttribute("aria-pressed", String(TIME.paused));
  });
  onClickThenBlur("tCut", () => UI.toggleCutaway());
  onClickThenBlur("tOcc", (button) => {
    CUT.occ = !CUT.occ;
    button.setAttribute("aria-pressed", String(CUT.occ));
  });
  onClickThenBlur("tCol", (button) => {
    button.setAttribute("aria-pressed", String(UI.toggleColliders()));
  });
  onClick("rotL", () => (CAM.yawT -= PI / 4));
  onClick("rotR", () => (CAM.yawT += PI / 4));
}

function bindPlayControls(): void {
  onClick("dialog", (event) => {
    if ((event.target as HTMLElement).closest("li")) return;
    dlgAdvance();
  });
  onClick("prompt", () => interact());
  onClick("tAct", () => {
    if (DLG.active) dlgAdvance();
    else interact();
  });
  onClick("tDash", () => dash());
  onClick("helpToggle", (event) => {
    const help = $("help");
    help.classList.toggle("open");
    (event.currentTarget as HTMLElement).setAttribute(
      "aria-expanded",
      String(help.classList.contains("open")),
    );
  });
}

function bindPanelButtons(): void {
  onClickThenBlur("jBtn", () => UI.openJournal());
  onClickThenBlur("mBtn", () => UI.openMap());
  onClick("mapBtn", () => UI.openMap());
  onClickThenBlur("menuBtn", () => UI.openMenu());
  onClick("tracker", () => UI.openJournal());
  onClick("bigmap", (event) => UI.mapClick(event));
  $("bigmap").addEventListener("mousemove", (event: MouseEvent) =>
    UI.mapHover(event),
  );
}

function bindEditorEntryPoints(): void {
  // blur runs before open here, unlike onClickThenBlur
  onClick("eBtn", (event) => {
    (event.currentTarget as HTMLElement).blur();
    EDITOR.open();
  });
  onClick("mEdit", () => {
    UI.closeModals();
    EDITOR.open();
  });
  onClick("goEdit", () => {
    if (!isTitleScreenReady()) return;
    AUDIO.init();
    EDITOR.open({ fromTitle: true });
  });
}

// A save you can carry: browser storage can be lost, so the game copies out as a code and pastes back in.
function bindSaveCodeControls(): void {
  onClick("mBackup", () => UI.openSaveCode());
  onClick("goRestore", () => {
    if (isTitleScreenReady()) UI.openSaveCode();
  });
  onClick("scCopy", async (event) => {
    const copyButton = event.currentTarget as HTMLElement;
    const copied = await copyTextToClipboard($("scOut") as HTMLTextAreaElement);
    copyButton.textContent = copied
      ? "Copied — keep it somewhere safe"
      : "Select the code and copy it";
  });
  onClick("scRestore", () => {
    const save = UI.parseSaveCode(($("scIn") as HTMLInputElement).value);
    if (!save) {
      $("scMsg").textContent = "That doesn’t look like an Emberwick save code.";
      return;
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (storageError) {
      $("scMsg").textContent =
        "This browser won’t let the game keep a save here.";
      return;
    }
    G.started = false; // so nothing overwrites it on the way out
    location.reload();
  });
}

function bindModalAndMenuControls(): void {
  for (const modal of qsaAll(".modal")) {
    modal.addEventListener("click", (event: MouseEvent) => {
      if (
        event.target === modal ||
        (event.target as HTMLElement).closest("[data-close]")
      ) {
        UI.closeModals();
      }
    });
  }
  onClick("mResume", () => UI.closeModals());
  onClick("mJournal", () => UI.openJournal());
  onClick("mMap", () => UI.openMap());
  onClick("mMute", (event) => {
    const muted = AUDIO.toggleMute();
    const muteButton = event.currentTarget as HTMLElement;
    muteButton.setAttribute("aria-pressed", String(muted));
    muteButton.textContent = muted ? "Sound off" : "Mute all";
  });
  onClick("mQuit", () => UI.toTitle());
}

// Restores each saved volume, then keeps storage in step with the slider.
function bindVolumeSliders(): void {
  for (const [sliderId, channel] of [
    ["vMusic", "music"],
    ["vSfx", "sfx"],
    ["vAmb", "amb"],
  ] as const) {
    const slider = $(sliderId) as HTMLInputElement;
    const storageKey = VOLUME_STORAGE_PREFIX + channel;
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored !== null) {
        slider.value = stored;
        AUDIO.volume[channel] = +stored;
      }
    } catch (storageError) {}
    slider.addEventListener("input", () => {
      AUDIO.setVolume(channel, +slider.value);
      try {
        localStorage.setItem(storageKey, slider.value);
      } catch (storageError) {}
    });
  }
}

function bindEndingControls(): void {
  onClick("endWander", () => {
    $("ending").hidden = true;
    UI.fade(0, 1.5);
  });
  onClick("endTitleBtn", () => UI.toTitle());
  onClick("endAgain", () => loadFieldCheckpoint());
}

function addTravelButtons(): void {
  for (const [label, x, z, facing] of travelDestinations()) {
    const button = document.createElement("button");
    button.className = "btn";
    button.textContent = label;
    button.addEventListener("click", () => {
      teleportParty(x, z, facing);
      button.blur();
    });
    $("travel").appendChild(button);
  }
}

function announceBuildingEntry(): void {
  HOOKS.enter.push((building, floor) => {
    if (!building) return;
    UI.showBanner(
      building.name,
      `${building.sub} · ${building.floorNames[floor] || "Floor " + (floor + 1)}`,
    );
    UI.partyBanter(building);
  });
  HOOKS.floor.push((building, floor) =>
    UI.showBanner(
      building!.name,
      `${building!.floorNames[floor] || "Floor " + (floor + 1)}`,
      true,
    ),
  );
}

export const controlsUI = {
  init() {
    bindTimeAndViewControls();
    bindPlayControls();
    bindPanelButtons();
    bindEditorEntryPoints();
    bindSaveCodeControls();
    bindModalAndMenuControls();
    bindVolumeSliders();
    bindEndingControls();
    addTravelButtons();
    announceBuildingEntry();
  },
};
