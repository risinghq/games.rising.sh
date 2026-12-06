/** The menu's 🎲 Random card and the panel under it: biome, seed, reroll, link, view mode and recent picks. */
import "../ui/random-panel.css";
import { isKnownMapId, mapById } from "../sim/maps";
import {
  BIOMES,
  RANDOM_MAP_SIZE,
  isRandomMapId,
  parseRandomMapId,
  randomMapId,
  rollRandomMapId,
  seedCode,
} from "../sim/mapgen";
import type { Biome } from "../sim/types";
import { sfx } from "../core/audio";
import { mapThumbUrl } from "../game/assets";
import { gameMode, saveSettings } from "../core/mode";
import { openMapPreview } from "../ui/map-preview";
import {
  RECENT_MAX,
  idFromSeedText,
  loadRandomPrefs,
  mapLink,
  saveRandomPrefs,
} from "./random-prefs";

const BIOME_ICON: Record<Biome, string> = {
  temperate: "🌳",
  desert: "🏜️",
  arctic: "❄️",
  volcanic: "🌋",
  tropical: "🌴",
};
/** A transparent pixel: the Uncharted card keeps its image box (the fog sits on it) with nothing of the map in it. */
const BLANK_IMG =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!,
  );

/** What the panel needs from the menu around it. */
interface RandomPanelHost {
  /** The panel changed the pick: bring the whole menu in step. */
  changed(): void;
  /** Start a match on the map the pick set. */
  play(): void;
}

export class RandomPanel {
  private readonly prefs = loadRandomPrefs();
  private id: string;
  private shownKey = "";
  private copiedTimer = 0;

  constructor(
    private readonly menu: HTMLElement,
    private readonly host: RandomPanelHost,
  ) {
    /** The map behind the 🎲 card: the pick if it's generated, else the last one seen, else a fresh roll. */
    this.id =
      isRandomMapId(gameMode.mapId) && isKnownMapId(gameMode.mapId)
        ? gameMode.mapId
        : (this.prefs.recent[0]?.id ??
          rollRandomMapId(this.prefs.biome ?? undefined));
    if (this.id === gameMode.mapId) this.remember(this.id);
  }

  /** The 🎲 card, to sit after the built-in map cards. */
  cardHtml(): string {
    return `
        <button class="mapcard rndcard" data-id="${this.id}" id="rndcard">
          <img src="" alt="" draggable="false" />
          <span class="mfog" aria-hidden="true"><b>?</b></span>
          <span class="mzoom" aria-hidden="true"><i>🔍</i></span>
          <span class="mn"></span>
          <span class="mb"></span>
          <span class="mbest" hidden></span>
          <span class="mstars" hidden></span>
          <span class="mrnd">🎲 Random</span>
        </button>`;
  }

  panelHtml(): string {
    return `
      <div class="rndpanel" id="rndpanel" hidden>
        <div class="seg rndbiome" id="rndbiome">
          <button data-b="" title="Rerolls pick any biome">🎲 Any</button>
          ${BIOMES.map((b) => `<button data-b="${b}" title="${cap(b)}">${BIOME_ICON[b]}<span> ${cap(b)}</span></button>`).join("")}
        </div>
        <div class="rndrow">
          <label class="rndseed" title="Seed: type or paste a code to grow that map">#<input id="rndseed" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" /></label>
          <button class="cta alt" id="rndroll">🎲 Reroll</button>
          <button class="cta alt" id="rndcopy">🔗 Copy link</button>
        </div>
        <p class="rndhint"><b>Before you play</b> <span id="rndhint"></span></p>
        <div class="rndrow">
          <div class="seg rndview" id="rndview" role="radiogroup" aria-label="Before you play">
            <button data-u="0" role="radio" title="See the whole map before the match">👁️ Preview</button>
            <button data-u="1" role="radio" title="The map stays black until you scout it">🌫️ Uncharted</button>
          </div>
          <button class="cta alt" id="rndfull">🔍 View<span class="wide"> full</span> map</button>
        </div>
        <div class="rndrecent" id="rndrecent"></div>
      </div>`;
  }

  /** Remember a generated map in the recent chips. */
  remember(id: string): void {
    this.prefs.recent = [
      { id, name: mapById(id).name },
      ...this.prefs.recent.filter((r) => r.id !== id),
    ].slice(0, RECENT_MAX);
    saveRandomPrefs(this.prefs);
  }

  /** The 🎲 card was tapped as a map pick (not the second tap, which previews). */
  chose(id: string): void {
    if (isRandomMapId(id)) this.remember(id);
  }

  /** A second tap on the picked card opens the full-map preview, unless the map is Uncharted. */
  tapped(card: HTMLElement): boolean {
    if (!card.classList.contains("on") || gameMode.uncharted) return false;
    this.preview();
    return true;
  }

  /**
   * The 🎲 card and the random-map panel follow the picked id. Uncharted, the card
   * wears fog over a "?" and goes by "Uncharted": only the biome and the code
   * (to share or replay the seed) give anything away, and the thumbnail is
   * never painted.
   */
  sync(): void {
    const menu = this.menu;
    const card = menu.querySelector<HTMLElement>("#rndcard")!;
    const def = mapById(this.id);
    const code = def.random?.code ?? seedCode(def.seed);
    const blind = gameMode.uncharted;
    const key = `${this.id}:${blind}`;
    if (this.shownKey !== key) {
      this.shownKey = key;
      card.dataset.id = this.id;
      card.dataset.biome = def.biome;
      card.classList.toggle("uncharted", blind);
      card.querySelector("img")!.src = blind ? BLANK_IMG : mapThumbUrl(this.id);
      card.querySelector(".mn")!.textContent = blind ? "Uncharted" : def.name;
      card.querySelector(".mb")!.textContent =
        `${RANDOM_MAP_SIZE}×${RANDOM_MAP_SIZE} · ${def.biome} · #${code}`;
      card.title = blind
        ? `Uncharted (${def.biome}, seed ${code})`
        : `${def.name} (${def.biome}, seed ${code}) · tap again to view the whole map`;
    }
    menu.querySelectorAll<HTMLElement>("#rndview button").forEach((el) => {
      const on = (el.dataset.u === "1") === blind;
      el.classList.toggle("on", on);
      el.setAttribute("aria-checked", String(on));
    });
    menu.querySelector<HTMLElement>("#rndfull")!.hidden = blind;
    menu.querySelector("#rndhint")!.textContent = blind
      ? "Go in blind: scout to reveal the map."
      : "Study the whole map first.";
    const box = menu.querySelector<HTMLInputElement>("#rndseed")!;
    if (document.activeElement !== box) box.value = code;
    menu
      .querySelectorAll<HTMLElement>("#rndbiome button")
      .forEach((el) =>
        el.classList.toggle("on", (el.dataset.b || null) === this.prefs.biome),
      );
    menu.querySelector("#rndrecent")!.innerHTML = this.prefs.recent
      .map((r) => {
        const p = parseRandomMapId(r.id)!;
        const on = r.id === this.id ? " on" : "";
        // (uncharted: code and biome only, no names)
        const name = blind ? "" : `${esc(r.name)} `;
        const title = blind
          ? `Uncharted · ${p.biome}`
          : `${esc(r.name)} · ${p.biome}`;
        return `<button class="rndchip${on}" data-id="${r.id}" title="${title}">${BIOME_ICON[p.biome]} ${name}<b>#${seedCode(p.seed)}</b></button>`;
      })
      .join("");
  }

  /** Wire the panel's controls. */
  bind(): void {
    const menu = this.menu;
    menu
      .querySelectorAll<HTMLElement>("#rndbiome button")
      .forEach((el) =>
        el.addEventListener("click", () =>
          this.chooseBiome((el.dataset.b || null) as Biome | null),
        ),
      );
    const seedBox = menu.querySelector<HTMLInputElement>("#rndseed")!;
    seedBox.addEventListener("change", () => {
      const biome =
        this.prefs.biome ?? parseRandomMapId(this.id)?.biome ?? "temperate";
      if (seedBox.value.trim()) this.pick(idFromSeedText(seedBox.value, biome));
      else this.sync(); // (emptied: show the code back)
    });
    seedBox.addEventListener(
      "keydown",
      (e) => e.key === "Enter" && seedBox.blur(),
    );
    menu
      .querySelector("#rndroll")!
      .addEventListener("click", () => this.reroll());
    menu
      .querySelector<HTMLButtonElement>("#rndcopy")!
      .addEventListener("click", (e) =>
        this.copyLink(e.currentTarget as HTMLButtonElement),
      );
    menu
      .querySelectorAll<HTMLElement>("#rndview button")
      .forEach((el) =>
        el.addEventListener("click", () =>
          this.chooseView(el.dataset.u === "1"),
        ),
      );
    menu
      .querySelector("#rndfull")!
      .addEventListener("click", () => this.preview());
    menu.querySelector("#rndrecent")!.addEventListener("click", (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>("[data-id]")
        ?.dataset.id;
      if (id && isKnownMapId(id)) this.pick(id);
    });
  }

  /** Make `id` the map to play and show it. */
  private pick(id: string): void {
    this.id = gameMode.mapId = id;
    this.remember(id);
    saveSettings();
    sfx.play("click", 0.5);
    this.host.changed();
  }

  private reroll(): void {
    this.pick(rollRandomMapId(this.prefs.biome ?? undefined));
  }

  private chooseBiome(biome: Biome | null): void {
    this.prefs.biome = biome;
    saveRandomPrefs(this.prefs);
    // a biome keeps the seed (same code, new world); "Any" just frees the rerolls
    const p = parseRandomMapId(this.id);
    if (biome && p && p.biome !== biome) this.pick(randomMapId(biome, p.seed));
    else this.sync();
  }

  /** Before you play: see the whole map (Preview), or go in blind (Uncharted). */
  private chooseView(blind: boolean): void {
    if (blind === gameMode.uncharted) return;
    gameMode.uncharted = blind;
    saveSettings();
    sfx.play("click", 0.5);
    this.host.changed();
  }

  private copyLink(button: HTMLButtonElement): void {
    sfx.play("click", 0.5);
    void navigator.clipboard
      ?.writeText(mapLink(this.id))
      .then(() => {
        button.textContent = "✓ Copied!";
        clearTimeout(this.copiedTimer);
        this.copiedTimer = window.setTimeout(
          () => (button.textContent = "🔗 Copy link"),
          1600,
        );
      })
      .catch(() => {
        /* no clipboard (insecure context, denied): fail quietly */
      });
  }

  /** The full-map preview of the 🎲 card's map: Play starts it as Play does, Reroll keeps the menu in step. */
  private preview(): void {
    if (gameMode.uncharted) return;
    sfx.play("click", 0.5);
    openMapPreview(mapById(this.id), {
      host: this.menu,
      playLabel:
        gameMode.mode === "survival" ? "▶ Start Last Stand" : "▶ Play this map",
      onPlay: () => {
        gameMode.mapId = this.id;
        saveSettings(); // (a Rematch reloads the saved pick)
        this.host.play();
      },
      onReroll: () => {
        this.reroll();
        return mapById(this.id);
      },
    });
  }
}
